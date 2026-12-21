/**
 * @file agent-ops.ts
 * @description #811 — the facts primitive of the agents in the terminals of the editor: which coding agent
 * runs in a terminal (the name of a program of the family of its processes) and what it is doing (read from
 * the last rows of the screen the editor already keeps for that terminal). It answers a FACT and decides
 * nothing: what is done with the agents is T-Lisp (the list of #811).
 *
 * Provides: agent-of-terminal.
 * @see SPEC-811-agent-of-terminal
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createBoolean, createHashmap, createList, createNil, createString } from "../../tlisp/values.ts";
import type { TerminalInstance, TerminalManager } from "../../core/terminal-manager.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import type { AppError } from "../../error/types.ts";

/** What a read of the table of processes answers: its exit status and its two streams; `undefined` when it could not be run. */
export interface ProcessTableAnswer { status: number | null; stdout: string; stderr: string }

/** One line of the table of processes. */
export interface ProcessLine { pid: number; ppid: number; command: string }

/** What the module asks from outside: the rows of a test replace them. */
export interface AgentDeps {
  /** The table of the processes of the machine: pid, ppid and the command line of each. */
  ps: () => ProcessTableAnswer | undefined;
  /** An agent whose markers are not known is WORKING while it wrote within this many milliseconds, and IDLE when it is quiet. */
  quietMs: number;
}

const C_LOCALE = { LC_ALL: "C" } as const;

/** The table of the processes with the command line of each, as `ps` gives it (the same reader on macOS and on Linux). */
const readProcessTable = (): ProcessTableAnswer | undefined => {
  try {
    const out = Bun.spawnSync(["ps", "-axo", "pid=,ppid=,command="], { env: { ...process.env, ...C_LOCALE }, stdout: "pipe", stderr: "pipe" });
    return { status: out.exitCode, stdout: out.stdout.toString(), stderr: out.stderr.toString() };
  } catch {
    return undefined;
  }
};

export const agentDeps: AgentDeps = { ps: readProcessTable, quietMs: 3000 };

/** The names of the programs that are coding agents. A name is compared with the name of a program, never with a search of a line. */
export const AGENT_NAMES: readonly string[] = ["claude", "codebuddy"];

/** The programs that run another program: the agent is then the script or the program they run. */
const INTERPRETERS: readonly string[] = ["node", "bun", "sh", "bash", "env"];

const PS_LINE = /^\s*(\d+)\s+(\d+)\s+(.*)$/;

/** The lines of the table from the text of `ps`; a line of another shape is left out. */
export const parseProcessTable = (text: string): ProcessLine[] => {
  const lines: ProcessLine[] = [];
  for (const line of text.split("\n")) {
    const match = PS_LINE.exec(line);
    if (match) lines.push({ pid: Number(match[1]), ppid: Number(match[2]), command: match[3]!.trimEnd() });
  }
  return lines;
};

const baseName = (word: string): string => word.slice(word.lastIndexOf("/") + 1);

/**
 * The agent that a command line runs, by the NAME of its program: the name of the first word, or — when that
 * word is an interpreter — the name of the program or the script the interpreter runs (its options and its
 * assignments of environment skipped, the extension of a script dropped). `undefined` when no agent is named.
 */
export const agentNameOf = (command: string, names: readonly string[] = AGENT_NAMES): string | undefined => {
  const words = command.trim().split(/\s+/).filter((word) => word !== "");
  if (words.length === 0) return undefined;
  const first = baseName(words[0]!);
  if (names.includes(first)) return first;
  if (!INTERPRETERS.includes(first)) return undefined;
  for (const word of words.slice(1)) {
    if (word.startsWith("-") || /^\w+=/.test(word)) continue;
    const script = baseName(word).replace(/\.(?:m?js|cjs)$/, "");
    return names.includes(script) ? script : undefined;
  }
  return undefined;
};

/** The children of every process of the table, by the pid of its parent. */
export type ChildrenIndex = Map<number, ProcessLine[]>;

/** Index the children of every pid of the table ONCE by call: each terminal then walks its own family, and the whole table is not walked again for each. */
export const indexChildren = (lines: readonly ProcessLine[]): ChildrenIndex => {
  const index: ChildrenIndex = new Map();
  for (const line of lines) {
    const siblings = index.get(line.ppid);
    if (siblings) siblings.push(line);
    else index.set(line.ppid, [line]);
  }
  return index;
};

/** The command lines of every descendant of the process ROOT in the index, the nearest first (a process is read once, whatever the shape of the table). */
export const familyCommands = (root: number, index: ChildrenIndex): string[] => {
  const commands: string[] = [];
  const read = new Set<number>([root]);
  let frontier: number[] = [root];
  while (frontier.length > 0) {
    const next: number[] = [];
    for (const pid of frontier) {
      for (const line of index.get(pid) ?? []) {
        if (read.has(line.pid)) continue;
        read.add(line.pid);
        commands.push(line.command);
        next.push(line.pid);
      }
    }
    frontier = next;
  }
  return commands;
};

/** How the rows of the screen tell the state of one agent. An agent that is not here is read by its output alone. */
interface Markers { working: RegExp; done: RegExp; waiting: RegExp }

/** The markers, read on a real capture of Claude Code (RECORD-811, M-1). */
const MARKERS: Readonly<Record<string, Markers>> = {
  claude: {
    // the footer of a turn that goes on
    working: /esc to interrupt/,
    // the line that ends a turn: `✻ Brewed for 5s · done 3:06 PM`
    done: /· done \d{1,2}:\d\d/,
    // the footer of the prompt (`⏵⏵ auto mode on`, `⏵ accept edits on`, …) or the box of the input
    waiting: /mode on \(shift\+tab to cycle\)|^❯ /,
  },
};

/** What an agent leaves on the screen of its terminal after its program ended (its footer stays in the rows until they leave the screen):
 *  a terminal where no program of the family is an agent now is known by it. An agent without a trace here is known only by a call made while it ran. */
const TRACE: Readonly<Record<string, RegExp>> = {
  claude: /mode on \(shift\+tab to cycle\)|esc to interrupt/,
};

/** The agent that left its trace in the ROWS of a screen, if any. */
const traceOf = (rows: readonly string[]): string | undefined =>
  Object.keys(TRACE).find((agent) => rows.some((row) => TRACE[agent]!.test(row)));

/** How many rows at the end of a screen are read (the last ones that are not blank): the footer of Claude Code stands in the last three. */
export const ROWS_READ = 12;
/** How many rows at the end of the view are fetched to find them: what a terminal keeps above is not read. */
export const ROWS_FETCHED = 48;

/** The state of one agent of a terminal. */
export type AgentStatus = "working" | "waiting" | "done" | "idle" | "exited" | "unknown";

/** What the primitive answers of one terminal. */
export interface AgentFact { id: string; agent: string; status: AgentStatus; folder: string; alive: boolean }

/**
 * The agents of the terminals of the manager, in the order of its list. ONE read of the table of processes is
 * made, whatever the number of terminals, and the table is indexed once. A terminal is answered when a program of
 * its family is an agent now, or when it is KNOWN to have run one: seen by a call while it ran (kept on the
 * terminal), or known by the trace the agent left on its screen. After the program ended the status is `exited`.
 * When the table could not be read, a terminal that is alive answers `unknown` for the agent it is known to have
 * run; one that ended answers `exited`.
 */
export const agentsOf = (manager: TerminalManager, deps: AgentDeps = agentDeps): AgentFact[] => {
  const answer = deps.ps();
  const lines = answer !== undefined && answer.status === 0 ? parseProcessTable(answer.stdout) : undefined;
  const children = lines ? indexChildren(lines) : undefined;
  const now = Date.now();
  const facts: AgentFact[] = [];
  for (const id of manager.list()) {
    const instance = manager.get(id);
    if (!instance) continue;
    let running: string | undefined;
    if (children && instance.alive) {
      for (const command of familyCommands(instance.pty.pid, children)) {
        running = agentNameOf(command);
        if (running) break;
      }
    }
    let rows: string[] | undefined;
    if (running) instance.agentSeen = running;
    else if (instance.agentSeen === undefined && lines) {
      // no program of the family is an agent now and no call saw one: the trace an agent left on the screen
      rows = screenRows(manager, id);
      instance.agentSeen = traceOf(rows);
    }
    const agent = running ?? instance.agentSeen;
    if (!agent) continue;
    rows ??= screenRows(manager, id);
    const status: AgentStatus = running
      ? stateOf(running, instance, rows, now, deps)
      : lines || !instance.alive ? "exited" : "unknown";
    facts.push({ id, agent, status, folder: instance.cwd ?? "", alive: instance.alive });
  }
  return facts;
};

/** The last rows of the screen of a terminal that are not blank, as plain text: the last ROWS_FETCHED rows of its
 *  view are fetched (what it keeps above is not read) and the last ROWS_READ of them that are not blank are answered
 *  (a footer can stand above blank rows: the welcome screen of an agent ends with blank rows). */
const screenRows = (manager: TerminalManager, id: string): string[] => {
  const count = manager.viewLineCount(id);
  return manager.getViewLines(id, Math.max(0, count - ROWS_FETCHED), ROWS_FETCHED)
    .map((line) => line.text)
    .filter((text) => text.trim() !== "")
    .slice(-ROWS_READ);
};

/** The state of AGENT by the last ROWS of its screen; an agent without known markers by the time of its last output. */
const stateOf = (agent: string, instance: TerminalInstance, rows: readonly string[], now: number, deps: AgentDeps): AgentStatus => {
  const markers = MARKERS[agent];
  if (!markers) return instance.lastOutputAt !== undefined && now - instance.lastOutputAt < deps.quietMs ? "working" : "idle";
  if (rows.some((row) => markers.working.test(row))) return "working";
  if (rows.some((row) => markers.done.test(row))) return "done";
  if (rows.some((row) => markers.waiting.test(row))) return "waiting";
  return "idle";
};

const factValue = (fact: AgentFact): TLispValue =>
  createHashmap([
    ["id", createString(fact.id)],
    ["agent", createString(fact.agent)],
    ["status", createString(fact.status)],
    ["folder", createString(fact.folder)],
    ["alive", createBoolean(fact.alive)],
  ]);

/** Create the primitive of the agents for one editor (one TerminalManager). */
export function createAgentOps(terminalManager: TerminalManager): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();

  /**
   * agent-of-terminal — The agents of the terminals that run one now, or are known to have run one (seen by a
   * call while it ran, or by the trace it left on the screen): each a hashmap with id, agent, status (working,
   * waiting, done, idle, exited or unknown), folder and alive.
   * Usage: (agent-of-terminal) → the list; (agent-of-terminal id) → one, or nil.
   */
  api.set("agent-of-terminal", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length > 1) {
      // too many arguments: the error of the count (the primitive takes none or one)
      const count = validateArgsCount(args, 1, "agent-of-terminal");
      return Either.isLeft(count) ? Either.left(count.left) : Either.right(createNil());
    }
    let id: string | undefined;
    if (args.length === 1) {
      const checked = validateArgType(args[0], "string", 0, "agent-of-terminal");
      if (Either.isLeft(checked)) return Either.left(checked.left);
      id = args[0]!.value as string;
    }
    const facts = agentsOf(terminalManager);
    if (id === undefined) return Either.right(createList(facts.map(factValue)));
    const fact = facts.find((candidate) => candidate.id === id);
    return Either.right(fact ? factValue(fact) : createNil());
  });

  return api;
}
