#!/usr/bin/env bun
/**
 * @file lead-watch.ts
 * @description THE WATCH AS A SCRIPT (RFC-060, S4). The checks the lead makes by hand, over and
 *              over, are made here: a hung test, a wait at the lock, a refusal of a model whose
 *              reset time has passed, a tab idle with nothing running. The script prints ONE
 *              LINE by finding, and nothing when there is none. It judges nothing: what is said
 *              is for the lead to read.
 *
 * Usage:
 *   bun scripts/lead-watch.ts --input <file>
 *   bun scripts/lead-watch.ts --live [--refusals <file>] [--panes <file>] [--lock-dir <folder>]
 *
 *   --input <file>   the model in a file (JSON): processes, the lock, refusals and panes at ONE moment.
 *   --live           the model made from the machine: the processes by ps, the lock by the folder
 *                    of piece 1 (scripts/heavy-run.ts); the refusals and the panes only from the
 *                    files given (--refusals, --panes: the tools of the lead write them).
 *
 * What is said, and when (the thresholds are constants at the top of this file):
 *   HUNG TEST                a process of a test whose tree uses 90 % of a core or more, 15 minutes
 *                            past its own limit: the limit read from the runner's command line
 *                            (--kind file: 4 minutes; --kind suite: 40; --limit: another); 40
 *                            minutes without a runner.
 *   WAIT AT THE LOCK         a waiter of the queue 30 minutes old or more: its label, since when,
 *                            behind whom.
 *   REFUSAL PAST ITS RESET   a refusal whose moment of reset has passed: the model may be asked again.
 *   TAB IDLE                 a pane idle 30 minutes or more with no process of it running.
 *   TAB MISNAMED             a pane whose label names another issue or RFC than its branch does
 *                            (work-473-manuals on docs-470-p2): the start of the name to give.
 *
 * The model (JSON):
 *   { "now": "<ISO moment of the input>",                      (the clock when absent)
 *     "processes": [{ "pid": 1, "ppid": 0, "cpu": 99.5, "started": "<as ps -o lstart says it, or ISO>", "command": "bun test …" }],
 *     "lock": { "holder": { "label": "…", "since": "<ISO>" } | null, "queue": [{ "label": "…", "since": "<ISO>" }] },
 *     "refusals": [{ "model": "glm-5.4", "at": "<ISO: when it refused>", "resets": "<ISO: when the limit resets>" }],
 *     "panes": [{ "tab": "work-533", "idleMs": 1860000, "running": false, "branch": "issue-533" }] }
 *   Every part is optional: a part that is not there is empty.
 *
 * The script writes nothing, sends no signal, starts no process of its own (ps is asked through
 * scripts/run-bounded.ts, and the home of the account through scripts/heavy-run.ts) and runs no
 * command of tmux or of herdr. The exit is 0 when the model was
 * read, with or without findings; 2 when it was not (a usage that does not stand, a file that
 * cannot be read, a HOME that is not the home of the account with no folder of the lock named:
 * the lock script refuses it, #627).
 *
 * The job of launchd is a template, scripts/lead-watch.plist.template: {{REPO}}, {{BUN}} and
 * {{LOG}} are its placeholders. NO job is loaded by this script: the lead installs it after the
 * landing, by the word of the user. The command of install and the one of unload are in the
 * usage text (`bun scripts/lead-watch.ts --help`). The lines go to {{LOG}}; the job runs every
 * minute (StartInterval).
 */

import { readdirSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { livenessOf, lockDirOf, readHolder, readQueue } from "./heavy-run.ts";
import type { LockRecord } from "./heavy-run.ts";
import { LIMIT_MS, formatDuration, psOf, readOptions } from "./run-bounded.ts";

// The thresholds of the watch (Q-6 of SPEC-533 piece 2: the rule of the lead of 01:00).

/** How long past its own limit a test runs before it is said hung. */
export const HUNG_PAST_LIMIT_MS = 15 * 60_000;

/** The share of one core (in percent) at which the tree of a test is said to be at a full core. */
export const FULL_CORE_PERCENT = 90;

/** How old a waiter of the lock is before its wait is said. */
export const WAIT_TOO_LONG_MS = 30 * 60_000;

/** How long a pane is idle, with nothing running, before it is said. */
export const IDLE_TOO_LONG_MS = 30 * 60_000;

/** A process of the machine, as the model holds it. */
export interface WatchProcess {
  pid: number;
  ppid: number;
  /** The share of one core, in percent. */
  cpu: number;
  /** When it started: as `ps -o lstart` says it, or an ISO moment. */
  started: string;
  command: string;
}

/** The lock of the machine: its holder and its queue, in order. */
export interface LockModel {
  holder: { label: string; since: string } | null;
  queue: { label: string; since: string }[];
}

/** A refusal of a model: when it refused, and when its limit resets. */
export interface Refusal {
  model: string;
  at: string;
  resets: string;
}

/** A pane (a tab): how long it has been idle, and whether a process of it runs. */
export interface Pane {
  tab: string;
  idleMs: number;
  running: boolean;
  /** The branch of the folder the tab works in; absent when the tool of the lead read none (no folder of git there). */
  branch?: string;
}

/** What a name says of an issue or of an RFC: its kind and its number without its zeros in front. */
export interface Piece {
  kind: "issue" | "rfc";
  number: string;
}

/** The issue or the RFC a tab is NAMED for: `work-<n>-<what>` or `work-rfc<n>-<what>`; nothing for any other label. */
export const pieceOfLabel = (label: string): Piece | undefined => {
  const m = /^work-(?:rfc)?0*(\d+)-/.exec(label);
  if (!m) return undefined;
  return { kind: label.startsWith("work-rfc") ? "rfc" : "issue", number: m[1]! };
};

/**
 * The issue or the RFC a BRANCH names: a number that stands between the separators of a branch
 * (`issue-506`, `issue-506-rebased-3`, `docs-470-p2`, `rfc-060-machine`): three or four digits for an
 * issue, at most three for an RFC.
 * A number glued to letters (`adw056-check-in-prompt`) or inside a longer word (`adw/2ea7fd08-6a9032d4`)
 * names nothing: the watch stays silent, it never guesses.
 */
export const pieceOfBranch = (branch: string): Piece | undefined => {
  // the words of the branch between its separators: `rfc-060-machine` is [rfc, 060, machine]
  const words = branch.split(/[._/-]+/);
  const at = words.findIndex((word) => /^\d+$/.test(word));
  if (at < 0) return undefined;
  const number = words[at]!.replace(/^0+/, "");
  const kind: Piece["kind"] = words[at - 1]?.toLowerCase() === "rfc" ? "rfc" : "issue";
  // an issue has three or four digits (a piece number, `docs-470-p2`, is not one); an RFC has at most three
  if (kind === "issue" ? number.length < 3 || number.length > 4 : number.length < 1 || number.length > 3) return undefined;
  return { kind, number };
};

/** The start of the label a tab takes for a piece: `work-470-` or `work-rfc060-`. */
export const labelStartOf = (piece: Piece): string => (piece.kind === "rfc" ? `work-rfc${piece.number.padStart(3, "0")}-` : `work-${piece.number}-`);

/** The model: everything the watch reads, at one moment. Every part is optional. */
export interface WatchModel {
  /** The moment of the input (ISO); the clock of the machine when absent. */
  now?: string;
  processes?: WatchProcess[];
  lock?: LockModel;
  refusals?: Refusal[];
  panes?: Pane[];
}

/** A moment as the model or ps gives it, in milliseconds; `undefined` when it cannot be read. */
export const momentOf = (text: string | undefined): number | undefined => {
  if (text === undefined) return undefined;
  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : undefined;
};

/** The time of day of a moment, in the zone of the machine. */
const clockOf = (ms: number): string => new Date(ms).toLocaleTimeString("en-GB", { hourCycle: "h23" });

/** A share in percent for a person: one figure at most after the point. */
const percentOf = (share: number): string => String(Math.round(share * 10) / 10);

/**
 * The PROGRAM of a command line: its first word (`name`) and the word after it (`script`), up to the
 * first `--`. What stands after a `--` is the command of ANOTHER command: the chain that a
 * `scripts/heavy-run.ts take` holds names the runner and the suite, and is not what the process is.
 */
const programOf = (command: string): { name: string; script: string } => {
  const words = command.trim().split(/\s+/);
  const end = words.indexOf("--");
  const head = end === -1 ? words : words.slice(0, end);
  return { name: basename(head[0] ?? ""), script: head[1] ?? "" };
};

/** Is a word the runner of the test commands (`run-bounded.ts`, wherever it is)? */
const isRunnerName = (script: string): boolean => /(^|\/)run-bounded\.ts$/.test(script);

/**
 * Is a process one of a test: the runner of the test commands, the wrapper of the suite, or a
 * `bun test` — by its PROGRAM, never by a name among the arguments of another command (F-1: the
 * `take` of a run was taken for the run, and its wait for the time of the run).
 */
export const isTestProcess = (command: string): boolean => {
  const { name, script } = programOf(command);
  return name === "bun" && (isRunnerName(script) || /(^|\/)run-unit-tests(\.ts)?$/.test(script) || script === "test");
};

/** Is a process the runner of the test commands. */
const isRunner = (process: WatchProcess): boolean => programOf(process.command).name === "bun" && isRunnerName(programOf(process.command).script);

/**
 * The limit the runner gives its command, read from its own options (those before the first `--`:
 * `--kind file` 4 minutes, `--kind suite` 40, `--limit` another); 40 minutes when they do not stand.
 */
export const limitOfRunner = (command: string): number => {
  const words = command.trim().split(/\s+/);
  const rest = words.slice(2);
  const end = rest.indexOf("--");
  const read = readOptions([...(end === -1 ? rest : rest.slice(0, end)), "--", "true"]);
  return read.error === undefined ? read.limitMs : LIMIT_MS.suite;
};

/** The tree of a process: itself and every descendant of it, the top first. */
const treeOfProcess = (top: WatchProcess, processes: WatchProcess[]): WatchProcess[] => {
  const family = new Set<number>([top.pid]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const one of processes) {
      if (family.has(one.ppid) && !family.has(one.pid)) {
        family.add(one.pid);
        grew = true;
      }
    }
  }
  return processes.filter((one) => family.has(one.pid));
};

/** `HUNG TEST`: one line by run of a test whose tree is at a full core, 15 minutes past its limit. */
const hungTestLines = (processes: WatchProcess[], now: number): string[] => {
  const byPid = new Map(processes.map((one) => [one.pid, one]));
  /** Is a process of a test above it? The top of a run is the one with none. */
  const testAbove = (one: WatchProcess): boolean => {
    for (let at = byPid.get(one.ppid), guard = 0; at !== undefined && guard < processes.length; guard++) {
      if (isTestProcess(at.command)) return true;
      at = byPid.get(at.ppid);
    }
    return false;
  };
  return processes
    .filter((one) => isTestProcess(one.command) && !testAbove(one))
    .flatMap((top) => {
      const started = momentOf(top.started);
      if (started === undefined) return [];
      const ran = now - started;
      const tree = treeOfProcess(top, processes);
      const share = tree.reduce((sum, one) => sum + one.cpu, 0);
      const runner = tree.find(isRunner);
      const limitMs = runner ? limitOfRunner(runner.command) : LIMIT_MS.suite;
      if (share < FULL_CORE_PERCENT || ran < limitMs + HUNG_PAST_LIMIT_MS) return [];
      const under = runner ? `under run-bounded (limit ${formatDuration(limitMs)})` : `with no runner (the limit is ${formatDuration(LIMIT_MS.suite)})`;
      return [
        `HUNG TEST  pid ${top.pid}: the run began ${clockOf(started)} (${formatDuration(ran)} ago) ${under}; ${formatDuration(ran - limitMs)} past its limit; its tree of ${tree.length} ${tree.length === 1 ? "process" : "processes"} uses ${percentOf(share)}% of a core — ${top.command}`,
      ];
    });
};

/**
 * `WAIT AT THE LOCK`: one line by waiter 30 minutes old or more. Only what is KNOWN young is
 * left out (F-14): a waiter whose moment is not known may be old — it is said, without an age —
 * and a holder counts whatever its moment says.
 */
const waitLines = (lock: LockModel, now: number): string[] =>
  lock.queue.flatMap((waiter, place) => {
    const since = momentOf(waiter.since);
    if (since !== undefined && now - since < WAIT_TOO_LONG_MS) return [];
    const holder = lock.holder !== null ? [`"${lock.holder.label}" (the holder)`] : [];
    const ahead = [...holder, ...lock.queue.slice(0, place).map((other) => `"${other.label}"`)];
    const behind = ahead.length === 0 ? "behind nobody: the lock is free" : `behind ${ahead[0]}${ahead.length > 1 ? `, then ${ahead.slice(1).join(", ")}` : ""}`;
    const waits = since === undefined ? "waits since an unknown time" : `waits since ${clockOf(since)} (${formatDuration(now - since)})`;
    return [`WAIT AT THE LOCK  "${waiter.label}" ${waits}: place ${place + 1} of ${lock.queue.length} in the queue, ${behind}`];
  });

/** `REFUSAL PAST ITS RESET`: one line by refusal whose moment of reset has passed at the moment of the input. */
const refusalLines = (refusals: Refusal[], now: number): string[] =>
  refusals.flatMap((refusal) => {
    const at = momentOf(refusal.at);
    const resets = momentOf(refusal.resets);
    if (at === undefined || resets === undefined || resets > now) return [];
    return [`REFUSAL PAST ITS RESET  ${refusal.model} refused at ${clockOf(at)} (${formatDuration(Math.max(0, now - at))} ago): its reset was ${clockOf(resets)} (${formatDuration(now - resets)} ago): the model may be asked again`];
  });

/** `TAB IDLE`: one line by pane idle 30 minutes or more with nothing running. */
const paneLines = (panes: Pane[]): string[] =>
  panes.filter((pane) => pane.idleMs >= IDLE_TOO_LONG_MS && !pane.running).map((pane) => `TAB IDLE  ${pane.tab}: idle ${formatDuration(pane.idleMs)}, nothing running`);

/**
 * `TAB MISNAMED`: one line by pane whose label names an issue or an RFC other than the one its branch
 * names. A tab is named for the piece it works on NOW (the rule of the user of 2026-12-17: "tabs should
 * be named according to what they are working on"); twice on 2026-12-19 a tab took another piece and
 * kept the name of the old one. The line says the start of the name to give.
 */
export const misnamedLines = (panes: Pane[]): string[] => {
  const lines: string[] = [];
  for (const pane of panes) {
    if (pane.branch === undefined) continue;
    const named = pieceOfLabel(pane.tab);
    const worked = pieceOfBranch(pane.branch);
    if (named === undefined || worked === undefined) continue;
    if (named.kind === worked.kind && named.number === worked.number) continue;
    lines.push(`TAB MISNAMED  ${pane.tab}: its branch is ${pane.branch}: rename it ${labelStartOf(worked)}<what>`);
  }
  return lines;
};

/** Every finding of a model, one line by finding, in the order of the table of the design; nothing when there is none. */
export const watchLines = (model: WatchModel): string[] => {
  const now = momentOf(model.now) ?? Date.now();
  return [
    ...hungTestLines(model.processes ?? [], now),
    ...waitLines(model.lock ?? { holder: null, queue: [] }, now),
    ...refusalLines(model.refusals ?? [], now),
    ...paneLines(model.panes ?? []),
    ...misnamedLines(model.panes ?? []),
  ];
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads a list of the model: each entry by the reader of its kind; a reason names the first entry that does not stand. */
const readList = <T>(value: unknown, name: string, read: (entry: unknown) => T | undefined): T[] | { reason: string } => {
  if (!Array.isArray(value)) return { reason: `${name} is not a list` };
  const out: T[] = [];
  for (const [i, entry] of value.entries()) {
    const one = read(entry);
    if (one === undefined) return { reason: `${name}[${i}] does not have the shape of the model` };
    out.push(one);
  }
  return out;
};

const isText = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** A JSON text parsed: its value, or a reason when it is not JSON. The reason is told from the value by its shape, never by being an object (a reason is one too). */
const parsedJson = (text: string, path: string): { value: unknown } | { reason: string } => {
  try {
    return { value: JSON.parse(text) };
  } catch (error) {
    return { reason: `${path} is not JSON: ${(error as Error).message}` };
  }
};

/** Reads the model of a JSON text; a reason names what does not stand. */
export const readModel = (text: string): WatchModel | { reason: string } => {
  const parsed = parsedJson(text, "the model");
  if ("reason" in parsed) return parsed;
  if (!isRecord(parsed.value)) return { reason: "the model is not a JSON object" };
  const model: WatchModel = {};
  if (parsed.value.now !== undefined) {
    if (!isText(parsed.value.now) || momentOf(parsed.value.now) === undefined) return { reason: "now is not a moment" };
    model.now = parsed.value.now;
  }
  if (parsed.value.processes !== undefined) {
    const read = readList(
      parsed.value.processes,
      "processes",
      (entry): WatchProcess | undefined =>
        isRecord(entry) && isNumber(entry.pid) && isNumber(entry.ppid) && isNumber(entry.cpu) && isText(entry.started) && isText(entry.command)
          ? { pid: entry.pid, ppid: entry.ppid, cpu: entry.cpu, started: entry.started, command: entry.command }
          : undefined,
    );
    if ("reason" in read) return read;
    model.processes = read;
  }
  if (parsed.value.lock !== undefined) {
    if (!isRecord(parsed.value.lock)) return { reason: "lock is not an object" };
    /** A holder or a waiter: a label and the moment it came. */
    const labelled = (entry: unknown): { label: string; since: string } | undefined =>
      isRecord(entry) && isText(entry.label) && isText(entry.since) ? { label: entry.label, since: entry.since } : undefined;
    let holder: LockModel["holder"] = null;
    if (parsed.value.lock.holder !== null && parsed.value.lock.holder !== undefined) {
      const one = labelled(parsed.value.lock.holder);
      if (one === undefined) return { reason: "lock.holder does not have the shape of the model" };
      holder = one;
    }
    const queue = readList(parsed.value.lock.queue ?? [], "lock.queue", labelled);
    if ("reason" in queue) return queue;
    model.lock = { holder, queue };
  }
  if (parsed.value.refusals !== undefined) {
    const read = readList(
      parsed.value.refusals,
      "refusals",
      (entry): Refusal | undefined => (isRecord(entry) && isText(entry.model) && isText(entry.at) && isText(entry.resets) ? { model: entry.model, at: entry.at, resets: entry.resets } : undefined),
    );
    if ("reason" in read) return read;
    model.refusals = read;
  }
  if (parsed.value.panes !== undefined) {
    const read = readList(
      parsed.value.panes,
      "panes",
      (entry): Pane | undefined =>
        isRecord(entry) && isText(entry.tab) && isNumber(entry.idleMs) && typeof entry.running === "boolean" && (entry.branch === undefined || isText(entry.branch))
          ? { tab: entry.tab, idleMs: entry.idleMs, running: entry.running, ...(entry.branch === undefined ? {} : { branch: entry.branch }) }
          : undefined,
    );
    if ("reason" in read) return read;
    model.panes = read;
  }
  return model;
};

/** What `ps` is asked for the processes of the machine. */
export const PS_COLUMNS = ["-axo", "pid=,ppid=,%cpu=,lstart=,args="] as const;

/** One line of `ps -axo pid=,ppid=,%cpu=,lstart=,args=`: three numbers, the start time, the command. */
const PS_LINE = /^\s*(\d+)\s+(\d+)\s+([\d.]+)\s+([A-Za-z]{3}\s+[A-Za-z]{3}\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s*(.*)$/;

/** The text of that `ps` as processes; a line of another shape is left out. */
export const parseWatchProcesses = (text: string): WatchProcess[] =>
  text.split("\n").flatMap((line) => {
    const m = PS_LINE.exec(line);
    return m ? [{ pid: Number(m[1]), ppid: Number(m[2]), cpu: Number(m[3]), started: m[4]!, command: m[5]! }] : [];
  });

/** What --live needs to make the model. */
export interface LiveDeps {
  /** How `ps` is asked (FOR THE ROWS: the real one when not given). */
  ask?: (args: string[]) => string | undefined;
  /** The folder of the lock of piece 1. */
  lockDir: string;
  /** The files of the refusals and of the panes (optional). */
  refusals?: string;
  panes?: string;
}

/** The text of a file; a reason when it is not there or cannot be read. */
const textOf = (path: string): string | { reason: string } => {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    return { reason: `${path} could not be read (${(error as NodeJS.ErrnoException).code ?? String(error)})` };
  }
};

/**
 * The model made from the machine: the processes by `ps` (ONE question), the lock by the folder
 * of piece 1 (read, nothing is written), the refusals and the panes from the files given. Reads
 * only: no signal, no file.
 *
 * A part that could not be read is a REASON, never an empty part (F-4): a `ps` that does not
 * answer, a folder of the lock that is there and cannot be read, a record that cannot be read. A
 * folder of the lock that is not there is a lock nobody ever took: free.
 *
 * A holder or a waiter whose pid is DEAD is not in the model (F-5): it waits no longer; its
 * folder stays until the next `take` removes it. A record still being written is left out too.
 */
export const liveModel = (deps: LiveDeps): WatchModel | { reason: string } => {
  const text = (deps.ask ?? psOf)([...PS_COLUMNS]);
  if (text === undefined) return { reason: "ps did not answer: the processes of the machine are not known" };
  // Reading the folder itself tells a lock nobody ever took (not there) from one that cannot be read.
  try {
    readdirSync(deps.lockDir);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? String(error);
    if (code === "ENOTDIR") return { reason: `the folder of the lock ${deps.lockDir} is not a folder` };
    if (code !== "ENOENT") return { reason: `the folder of the lock ${deps.lockDir} could not be read (${code})` };
  }
  let holder: ReturnType<typeof readHolder>;
  let queue: ReturnType<typeof readQueue>;
  try {
    holder = readHolder(deps.lockDir);
    queue = readQueue(deps.lockDir);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? (error as Error).message;
    return { reason: `a record of the lock in ${deps.lockDir} could not be read (${code})` };
  }
  /**
   * A record counts unless its process is KNOWN gone: dead, or the same pid with another start
   * time. What is not known is kept, as piece 1 keeps the lock on an unknown (F-14): a record
   * whose start time could not be read holds while its pid lives.
   */
  const lives = (record: LockRecord): boolean => livenessOf(record) !== "dead";
  const model: WatchModel = {
    now: new Date().toISOString(),
    processes: parseWatchProcesses(text),
    lock: {
      holder: holder.kind === "read" && lives(holder.record) ? { label: holder.record.label, since: holder.record.since } : null,
      queue: queue.flatMap((waiter) => (waiter.found.kind === "read" && lives(waiter.found.record) ? [{ label: waiter.found.record.label, since: waiter.found.record.since }] : [])),
    },
    refusals: [],
    panes: [],
  };
  for (const part of ["refusals", "panes"] as const) {
    const file = deps[part];
    if (file === undefined) continue;
    const content = textOf(file);
    if (typeof content !== "string") return content;
    const json = parsedJson(content, file);
    if ("reason" in json) return { reason: `${file}: ${json.reason}` };
    const read = readList(json.value, part, (entry) => {
      const one = readModel(JSON.stringify({ [part]: [entry] }));
      return "reason" in one ? undefined : one[part]![0];
    });
    if ("reason" in read) return { reason: `${file}: ${read.reason}` };
    if (part === "refusals") model.refusals = read as Refusal[];
    else model.panes = read as Pane[];
  }
  return model;
};

/** What the command line asks. */
export interface Command {
  /** The file of the model (--input). */
  input?: string;
  /** The model is made from the machine. */
  live: boolean;
  /** Another folder for the lock; the tests give one of their own. */
  lockDir?: string;
  refusals?: string;
  panes?: string;
}

/** The text of the usage. */
export const USAGE = `Usage:
  bun scripts/lead-watch.ts --input <file>
  bun scripts/lead-watch.ts --live [--refusals <file>] [--panes <file>] [--lock-dir <folder>]

  --input <file>        the model in a file (JSON): processes, the lock, refusals and panes at one
                        moment. Give --input <file> or --live: one of the two says where the model
                        comes from.
  --live                the model made from the machine: the processes by ps, the lock by the
                        folder of piece 1 (scripts/heavy-run.ts); the refusals and the panes only
                        from the files given.
  --refusals <file>     refusals of a model: [{ model, at, resets }] (ISO moments)
  --panes <file>        panes: [{ tab, idleMs, running, branch }] (branch is optional: the branch of
                        the folder the tab works in)
  A holder or a waiter whose pid is dead is not in the model of --live: it waits no longer (its
                        folder stays until the next take removes it).
  --lock-dir <folder>   another folder for the lock. A test gives one of its own: it never takes
                        the lock of the machine. TMAX_HEAVY_LOCK_DIR names one too. With no folder
                        named, under a HOME that is not the home of the account, the watch refuses
                        (exit 2): the lock is one by machine (#627).

What is said, one line by finding (nothing when there is none):
  HUNG TEST                a process of a test whose tree uses 90% of a core or more, 15 minutes
                           past its own limit (the runner's: --kind file 4m, --kind suite 40m,
                           --limit another; 40m without a runner)
  WAIT AT THE LOCK         a waiter of the queue 30m old or more: its label, since when, behind whom
  REFUSAL PAST ITS RESET   a refusal whose moment of reset has passed: the model may be asked again
  TAB IDLE                 a pane idle 30m or more with no process of it running
  TAB MISNAMED             a pane whose label names an issue or an RFC other than the one its branch
                           names (work-473-manuals on docs-470-p2): the start of the name to give

The script writes nothing, sends no signal and runs no command of tmux or of herdr. Its exit is 0
when the model was read (with or without findings) and 2 when it was not: a ps that does not
answer, a folder of the lock that cannot be read, a file that is not a model.

The job of launchd is a TEMPLATE, scripts/lead-watch.plist.template ({{REPO}}, {{BUN}} and {{LOG}}
are its placeholders). NO job is loaded by this script: the lead installs it after the landing, by
the word of the user. Once, from the root of the repository:
  sed -e "s|{{REPO}}|$(cd scripts/.. && pwd)|" -e "s|{{BUN}}|$(command -v bun)|" -e "s|{{LOG}}|$(cd scripts/../.. && pwd)/tmax-lead-captures/lead-watch.log|" scripts/lead-watch.plist.template > ~/Library/LaunchAgents/com.tmax.lead-watch.plist
  launchctl load -w ~/Library/LaunchAgents/com.tmax.lead-watch.plist
To stop it:
  launchctl unload -w ~/Library/LaunchAgents/com.tmax.lead-watch.plist
Under launchd the job runs every minute (StartInterval), and no job is loaded by this script.
One rule (rules/machine.md): a waiter sleeps in its body; the load of the machine is no signal.`;

/** Reads the command line. `reason` says what does not stand; `help` asks for the usage. */
export const readCommand = (argv: string[]): Command | { reason: string } | { help: true } => {
  const fail = (reason: string): { reason: string } => ({ reason });
  if (argv.includes("--help") || argv.includes("-h")) return { help: true };
  const out: Command = { live: false };
  const rest = [...argv];
  while (rest.length > 0) {
    const option = rest[0]!;
    const value = rest[1];
    if (option === "--live") {
      out.live = true;
      rest.shift();
      continue;
    }
    if (!["--input", "--lock-dir", "--refusals", "--panes"].includes(option)) return fail(`not an option of lead-watch: ${option}`);
    if (value === undefined || value.startsWith("-")) return fail(`${option} gives a value`);
    if (option === "--input") out.input = value;
    else if (option === "--lock-dir") out.lockDir = value;
    else if (option === "--refusals") out.refusals = value;
    else out.panes = value;
    rest.splice(0, 2);
  }
  if (out.input !== undefined && out.live) return fail("the model comes from ONE place: give --input <file> or --live, not both");
  if (out.input === undefined && !out.live) return fail("the model comes from ONE place: give --input <file> or --live");
  return out;
};

/** The model of a file; a reason when the file cannot be read or is not a model. */
const modelFromFile = (path: string): WatchModel | { reason: string } => {
  const text = textOf(path);
  if (typeof text !== "string") return text;
  const model = readModel(text);
  return "reason" in model ? { reason: `${path}: ${model.reason}` } : model;
};

/** The command line of the script. */
const main = (): never => {
  const parsed = readCommand(process.argv.slice(2));
  if ("help" in parsed) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }
  if ("reason" in parsed) {
    process.stderr.write(`lead-watch: ${parsed.reason}\n${USAGE}\n`);
    process.exit(2);
  }
  // The folder of the lock, as every verb of scripts/heavy-run.ts reads it: under a HOME that is not the home
  // of the account, with no folder named, it is REFUSED (#627). The watch then says why, and reads no other lock.
  const lock = lockDirOf(parsed.lockDir);
  const model =
    parsed.input !== undefined
      ? modelFromFile(parsed.input)
      : "reason" in lock
        ? lock
        : liveModel({ lockDir: lock.folder, refusals: parsed.refusals, panes: parsed.panes });
  if ("reason" in model) {
    process.stderr.write(`lead-watch: ${model.reason}\n`);
    process.exit(2);
  }
  const lines = watchLines(model);
  if (lines.length > 0) process.stdout.write(`${lines.join("\n")}\n`);
  process.exit(0);
};

if (import.meta.main) main();
