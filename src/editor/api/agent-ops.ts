/**
 * @file agent-ops.ts
 * @description #811 — the facts of the terminals of the editor that tell an agent: WHICH programs the family of
 * processes of a terminal runs (the identity of an agent is the program a terminal RUNS), the last title a
 * program set on the terminal, and the time of its last output. TypeScript answers FACTS and names no agent
 * and reads no state: the manifests and the engine are T-Lisp (`editor/agents/state`).
 *
 * Provides: terminal-facts, agent-reports (the reports the agents deliver through their hooks, #811 piece 3 —
 * the service is agent-reports.ts), terminal-facts-last and terminal-facts-refresh (the table read in the
 * background, piece 5: the buffer of the agents keeps its rows without stopping the editor).
 * @see SPEC-811-agent-state-by-manifest.md (piece 1b; the first piece, SPEC-811-agent-of-terminal, named the
 * agents and read their state here: replaced)
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createBoolean, createHashmap, createList, createNil, createNumber, createString } from "../../tlisp/values.ts";
import type { TerminalManager } from "../../core/terminal-manager.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import type { AppError, EvalError } from "../../error/types.ts";
import { reportCallbackResult } from "../error-report.ts";
import { currentScope, runInScope, type EvaluationScope } from "../../tlisp/evaluation-scope.ts";
import { agentReportsService, type AgentReport } from "./agent-reports.ts";

/** What a read of the table of processes answers: its exit status and its two streams; `undefined` when it could not be run. */
export interface ProcessTableAnswer { status: number | null; stdout: string; stderr: string }

/** One line of the table of processes. */
export interface ProcessLine { pid: number; ppid: number; command: string }

/** What the module asks from outside: the rows of a test replace them. */
export interface AgentDeps {
  /** The table of the processes of the machine: pid, ppid and the command line of each. */
  ps: () => ProcessTableAnswer | undefined;
  /**
   * The same table read in a child process the editor does not wait for (piece 5 of the agents): it answers when
   * the table has answered, and `undefined` when the read could not be started.
   */
  psAsync?: () => Promise<ProcessTableAnswer | undefined>;
}

/** What a form asked by a primitive of this module needs from the editor: the scope of the chain that asked is the scope it runs in. */
export interface AgentHost {
  /** Evaluate a T-Lisp expression against the editor's interpreter (the run-after precedent). */
  evalTlisp?: (expr: string, filename?: string) => unknown;
  /** Where an error T-Lisp did not handle is reported. */
  reportCallbackError?: (error: EvalError) => void;
}

const C_LOCALE = { LC_ALL: "C" } as const;
const PS_COMMAND = ["ps", "-axo", "pid=,ppid=,command="] as const;

/** The table of the processes with the command line of each, as `ps` gives it (the same reader on macOS and on Linux). */
const readProcessTable = (): ProcessTableAnswer | undefined => {
  try {
    const out = Bun.spawnSync([...PS_COMMAND], { env: { ...process.env, ...C_LOCALE }, stdout: "pipe", stderr: "pipe" });
    return { status: out.exitCode, stdout: out.stdout.toString(), stderr: out.stderr.toString() };
  } catch {
    return undefined;
  }
};

/** The same read, in a child process: the two streams are read while the table is written (a pipe would hold the rest), then the exit is waited for. */
const readProcessTableInBackground = async (): Promise<ProcessTableAnswer | undefined> => {
  try {
    const child = Bun.spawn([...PS_COMMAND], { env: { ...process.env, ...C_LOCALE }, stdout: "pipe", stderr: "pipe" });
    const [stdout, stderr] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()]);
    return { status: await child.exited, stdout, stderr };
  } catch {
    return undefined;
  }
};

export const agentDeps: AgentDeps = { ps: readProcessTable, psAsync: readProcessTableInBackground };

/** The programs that run another program: the program of the command line is then the one they run. */
const INTERPRETERS: readonly string[] = ["node", "bun", "sh", "bash", "zsh", "env"];
/** The words an interpreter takes before the program it runs (`bun run x.js`): they name nothing. */
const SUBCOMMANDS: readonly string[] = ["run", "exec", "x"];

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

const baseName = (word: string): string => word.slice(word.lastIndexOf("/") + 1).replace(/^-/, "").replace(/^["']|["']$/g, "");

/**
 * The NAME of the program a command line runs: the name of its first word, or — when that word is an
 * interpreter — the name of the program or the script the interpreter runs (its options and its assignments of
 * environment skipped, the extension of a script — .js, .mjs, .cjs, .ts — dropped, the quotes around a word dropped).
 * The arguments of a program are never looked at. `undefined` when the line names none: an interpreter alone, an
 * empty line, a shell asked for nothing but its options (`/bin/zsh -l`), and an interpreter asked for a COMMAND
 * TEXT (`sh -c "…"`): nothing is read from that text, for a name read there would outlive the program (`sh -c "claude;
 * sleep 600"` still says claude once claude ended). The shell becomes a single command, or each command has a line
 * of its own in the table of processes.
 */
export const programNameOf = (command: string): string | undefined => {
  const words = command.trim().split(/\s+/).filter((word) => word !== "");
  const first = words[0] === undefined ? undefined : baseName(words[0]);
  if (first === undefined) return undefined;
  if (!INTERPRETERS.includes(first)) return first;
  for (const word of words.slice(1)) {
    // the option that takes a command text (-c, also joined to other letters: -lc): the interpreter names nothing
    if (/^-[a-zA-Z]*c$/.test(word)) return undefined;
    if (word.startsWith("-") || /^\w+=/.test(word) || SUBCOMMANDS.includes(word)) continue;
    return baseName(word).replace(/\.(?:[cm]?js|ts)$/, "");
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

/** What the primitive answers of one terminal. */
export interface TerminalFact {
  id: string;
  folder: string;
  alive: boolean;
  /** The last title a program set on the terminal (OSC 0 or 2). */
  title: string | undefined;
  /** #884: the last progress a program set on the terminal (the payload of an OSC 9;4), or undefined before the first. */
  progress: string | undefined;
  /** Milliseconds since the last output of the terminal; `undefined` when it wrote nothing. */
  outputAgo: number | undefined;
  /**
   * The names of the programs that run UNDER the shell of the terminal — its children and theirs that are alive
   * at the call, the nearest first, each named once. The shell itself is not among them (it is the process of the
   * pty), nor is a program that ended: after it ended, nothing names it. Empty when the table could not be read.
   */
  programs: string[];
}

/**
 * The facts of the terminals of the manager, in the order of its list. ONE read of the table of processes is
 * made, whatever the number of terminals, and the table is indexed once. A terminal that ended is answered too
 * (its family is empty). When the table could not be read the programs of every terminal are empty.
 */
export const terminalFacts = (manager: TerminalManager, deps: AgentDeps = agentDeps): TerminalFact[] => factsOfTable(manager, deps.ps());

/** Whether a read of the table ANSWERED: it ran and exited without an error (its text may be empty). */
const tableAnswered = (answer: ProcessTableAnswer | undefined): answer is ProcessTableAnswer => answer !== undefined && answer.status === 0;

/**
 * The facts of the terminals of the manager from a table of processes that was READ: in the order of the list of
 * the manager, and the table is indexed once. The title, the progress, the time of the last output and the life
 * of a terminal are read from the terminal NOW; its programs are those of the table. A terminal that ended is
 * answered too (its family is empty). A table that could not be read leaves the programs of every terminal empty.
 */
export const factsOfTable = (manager: TerminalManager, answer: ProcessTableAnswer | undefined): TerminalFact[] => {
  const lines = tableAnswered(answer) ? parseProcessTable(answer.stdout) : undefined;
  const children = lines ? indexChildren(lines) : undefined;
  const now = Date.now();
  const facts: TerminalFact[] = [];
  for (const id of manager.list()) {
    const instance = manager.get(id);
    if (!instance) continue;
    const programs: string[] = [];
    if (children && instance.alive) {
      for (const command of familyCommands(instance.pty.pid, children)) {
        const program = programNameOf(command);
        if (program !== undefined && !programs.includes(program)) programs.push(program);
      }
    }
    facts.push({
      id,
      folder: instance.cwd ?? "",
      alive: instance.alive,
      title: instance.title,
      progress: instance.progress,
      outputAgo: instance.lastOutputAt === undefined ? undefined : Math.max(0, now - instance.lastOutputAt),
      programs,
    });
  }
  return facts;
};

const factValue = (fact: TerminalFact): TLispValue =>
  createHashmap([
    ["id", createString(fact.id)],
    ["folder", createString(fact.folder)],
    ["alive", createBoolean(fact.alive)],
    ["title", fact.title === undefined ? createNil() : createString(fact.title)],
    ["progress", fact.progress === undefined ? createNil() : createString(fact.progress)],
    ["output-ago", fact.outputAgo === undefined ? createNil() : createNumber(fact.outputAgo)],
    ["programs", createList(fact.programs.map(createString))],
  ]);

/** One report of a terminal as the primitive `agent-reports` answers it (the spec's keys; `age` in ms). The state
 *  an event maps is not here: which event means what is the engine's (`editor/agents/state`). */
const reportValue = (report: AgentReport): TLispValue =>
  createHashmap([
    ["terminal", createString(report.terminal)],
    ["agent", createString(report.agent)],
    ["session", report.session === null ? createNil() : createString(report.session)],
    ["event", createString(report.event)],
    ["age", createNumber(Math.max(0, Date.now() - report["received-at"]))],
  ]);

/** Create the primitive of the terminals for one editor (one TerminalManager). */
export function createAgentOps(terminalManager: TerminalManager, host: AgentHost = {}): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();
  /** The table of processes read LAST by this editor, by either primitive; `undefined` before any read answered. */
  let last: ProcessTableAnswer | undefined;
  /** Whether a read in the background is on its way: one at a time. */
  let reading = false;
  /** How many synchronous reads answered: a read in the background keeps its table only when no synchronous read
   *  answered since it was asked (that one is the newer: finding 2 of round 2). */
  let synchronousReads = 0;

  /**
   * terminal-facts — The facts of the terminals of the editor, one hashmap by terminal.
   * Each hashmap has id, folder, alive, title (the last title a program set on the terminal, or nil), progress
   * (the payload of the last OSC 9;4 the program wrote, or nil; the rules of herdr read it), output-ago
   * (milliseconds, or nil) and programs (the names of the programs alive under the shell of the terminal, the
   * nearest first; the shell itself and a program that ended are not among them).
   * Usage: (terminal-facts) → the list; (terminal-facts id) → one, or nil.
   */
  api.set("terminal-facts", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length > 1) {
      // too many arguments: the error of the count (the primitive takes none or one)
      const count = validateArgsCount(args, 1, "terminal-facts");
      return Either.isLeft(count) ? Either.left(count.left) : Either.right(createNil());
    }
    let id: string | undefined;
    if (args.length === 1) {
      const checked = validateArgType(args[0], "string", 0, "terminal-facts");
      if (Either.isLeft(checked)) return Either.left(checked.left);
      id = args[0]!.value as string;
    }
    const answer = agentDeps.ps();
    if (tableAnswered(answer)) {
      last = answer;
      synchronousReads++;
    }
    const facts = factsOfTable(terminalManager, answer);
    if (id === undefined) return Either.right(createList(facts.map(factValue)));
    const fact = facts.find((candidate) => candidate.id === id);
    return Either.right(fact ? factValue(fact) : createNil());
  });

  /**
   * agent-reports — The reports the agents delivered through their hooks, one hashmap by
   * terminal: terminal, agent, session (or nil), event (its name as the agent wrote it) and age (the
   * milliseconds since the daemon received it). The newest report of each terminal is kept. What an event
   * means is the engine's (`agent-of-terminal` answers the state).
   * Usage: (agent-reports) → the list; (agent-reports id) → one, or nil.
   */
  api.set("agent-reports", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length > 1) {
      const count = validateArgsCount(args, 1, "agent-reports");
      return Either.isLeft(count) ? Either.left(count.left) : Either.right(createNil());
    }
    if (args.length === 1) {
      const checked = validateArgType(args[0], "string", 0, "agent-reports");
      if (Either.isLeft(checked)) return Either.left(checked.left);
      const report = agentReportsService.reportOf(args[0]!.value as string);
      return Either.right(report ? reportValue(report) : createNil());
    }
    return Either.right(createList(agentReportsService.reports().map(reportValue)));
  });

  /**
   * terminal-facts-last — The facts of the terminals of the editor built from the table of processes read LAST,
   * by terminal-facts or by terminal-facts-refresh: the same hashmaps, with the title, the progress, the time of
   * the last output and the life of each terminal as they are now. nil before any read answered.
   * Usage: (terminal-facts-last)
   */
  api.set("terminal-facts-last", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const count = validateArgsCount(args, 0, "terminal-facts-last");
    if (Either.isLeft(count)) return Either.left(count.left);
    return Either.right(last === undefined ? createNil() : createList(factsOfTable(terminalManager, last).map(factValue)));
  });

  /**
   * terminal-facts-refresh — Read the table of processes in a child process the editor does not wait for.
   * When the table has answered it is the table read last (terminal-facts-last answers from it) and FORM (a
   * string of T-Lisp) runs once, in the scope of the chain that asked. A read that fails leaves the table read
   * last as it was; FORM runs all the same. Answers t when a read started, and nil — starting nothing — when a
   * read is already on its way.
   * Usage: (terminal-facts-refresh FORM)
   */
  api.set("terminal-facts-refresh", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const count = validateArgsCount(args, 1, "terminal-facts-refresh");
    if (Either.isLeft(count)) return Either.left(count.left);
    const checked = validateArgType(args[0], "string", 0, "terminal-facts-refresh");
    if (Either.isLeft(checked)) return Either.left(checked.left);
    if (reading) return Either.right(createNil());
    reading = true;
    const askedAfter = synchronousReads;
    const scope: EvaluationScope = currentScope() ?? { origin: "callback" };
    const expr = args[0]!.value as string;
    const reader = agentDeps.psAsync ?? (async () => undefined);
    reader().then(
      (answer) => {
        reading = false;
        if (tableAnswered(answer) && askedAfter === synchronousReads) last = answer;
        reportCallbackResult(host.reportCallbackError, host.evalTlisp ? runInScope(scope, () => host.evalTlisp!(expr)) : undefined);
      },
      (error: unknown) => {
        // the read could not be made: the table read last stays, and the form runs all the same
        reading = false;
        reportCallbackResult(host.reportCallbackError, host.evalTlisp ? runInScope(scope, () => host.evalTlisp!(expr)) : undefined);
        if (host.reportCallbackError) host.reportCallbackError(error as EvalError);
      },
    );
    return Either.right(createBoolean(true));
  });

  return api;
}
