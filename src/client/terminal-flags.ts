/**
 * @file terminal-flags.ts
 * @description SPEC-365 (#365, part A) — the terminal flags of tmaxclient:
 *
 *   --terminal-list [--json]
 *   --terminal-start [-C DIR] -- COMMAND [ARG...]     prints the id
 *   --terminal-send ID TEXT
 *   --terminal-key ID KEY          KEY as for --key: y, <Enter>, <C-c>, <Up>
 *   --terminal-read ID             prints the screen
 *   --terminal-wait ID PATTERN [--timeout MS]
 *   --terminal-focus ID
 *   --terminal-close ID
 *
 * The parsing is pure: it takes an argv and gives the other arguments back,
 * so the rest of the CLI never sees the values of a terminal flag (a text
 * that looks like a file name, an argument of the command that looks like a
 * flag of tmaxclient).
 */

import type { TerminalInfo, TerminalReadResult, TerminalSendResult, TerminalStartResult, TerminalWaitResult } from "../server/rpc/types.ts";

/** One terminal command, as the flags said it. */
export type TerminalOp =
  | { readonly op: "list" }
  | { readonly op: "start"; readonly cwd?: string; readonly command: readonly string[] }
  | { readonly op: "send"; readonly id: string; readonly text: string }
  | { readonly op: "key"; readonly id: string; readonly key: string }
  | { readonly op: "read"; readonly id: string }
  | { readonly op: "wait"; readonly id: string; readonly pattern: string; readonly timeoutMs?: number }
  | { readonly op: "focus"; readonly id: string }
  | { readonly op: "close"; readonly id: string };

/** The result of the parsing: the other arguments and the command, or an error. */
export type ParsedTerminalFlags =
  | { readonly rest: readonly string[]; readonly op: TerminalOp | undefined }
  | { readonly error: string };

/** How many values each flag takes, and what they are called in an error. */
const VALUES_OF: Readonly<Record<string, { readonly count: number; readonly what: string }>> = {
  "--terminal-list": { count: 0, what: "" },
  "--terminal-send": { count: 2, what: "a terminal id and a text" },
  "--terminal-key": { count: 2, what: "a terminal id and a key" },
  "--terminal-read": { count: 1, what: "a terminal id" },
  "--terminal-wait": { count: 2, what: "a terminal id and a text to wait for" },
  "--terminal-focus": { count: 1, what: "a terminal id" },
  "--terminal-close": { count: 1, what: "a terminal id" },
};

/** Every flag of the terminal family. */
export const TERMINAL_FLAGS: ReadonlySet<string> = new Set(["--terminal-start", ...Object.keys(VALUES_OF)]);

/** Is the argument a value of a flag (there, and not a flag itself)? */
const isValue = (arg: string | undefined): arg is string => arg !== undefined && !arg.startsWith("-");

/** The arguments of an argv, without the flag and its values. */
const without = (args: readonly string[], flag: string, count: number): string[] => {
  const at = args.indexOf(flag);
  return [...args.slice(0, at), ...args.slice(at + 1 + count)];
};

/**
 * Read the terminal flags of an argv.
 * @param argv - The arguments of the command, without the program
 * @returns The arguments that are not terminal flags, with the command; or an error
 */
export function parseTerminalFlags(argv: readonly string[]): ParsedTerminalFlags {
  // Everything after `--terminal-start` is the command and its arguments: a
  // terminal flag there is an argument (a terminal that runs tmaxclient).
  const startAt = argv.indexOf("--terminal-start");
  const before = startAt === -1 ? argv : argv.slice(0, startAt);
  const present = before.filter((arg) => TERMINAL_FLAGS.has(arg));
  if (startAt === -1 && present.length === 0) return { rest: argv, op: undefined };
  if (present.length > 1) return { error: "Error: one terminal flag at a time" };
  const flag = present[0] ?? "--terminal-start";

  // --terminal-start [-C DIR] [--] COMMAND ARG...: everything after the flag
  // is the command and its arguments. The other flags come before it.
  if (flag === "--terminal-start") {
    const tail = argv.slice(argv.indexOf(flag) + 1);
    const rest = argv.slice(0, argv.indexOf(flag));
    let cwd: string | undefined;
    if (tail[0] === "-C") {
      if (!isValue(tail[1])) return { error: "Error: -C requires a folder argument" };
      cwd = tail[1];
      tail.splice(0, 2);
    }
    if (tail[0] === "--") tail.splice(0, 1);
    // The command and everything after it is the command: a flag of its own
    // (after `--`) is an argument, not a flag of tmaxclient.
    const command = tail;
    if (command.length === 0 || command[0]!.startsWith("-")) {
      return { error: "Error: --terminal-start requires a command" };
    }
    return { rest, op: { op: "start", cwd, command } };
  }

  const { count, what } = VALUES_OF[flag]!;
  const at = argv.indexOf(flag);
  const values = argv.slice(at + 1, at + 1 + count);
  if (values.length < count || values.some((value) => !isValue(value))) {
    return { error: `Error: ${flag} requires ${what}` };
  }
  let rest = without(argv, flag, count);

  // --timeout MS belongs to --terminal-wait, wherever it stands.
  let timeoutMs: number | undefined;
  if (flag === "--terminal-wait" && rest.includes("--timeout")) {
    const time = rest[rest.indexOf("--timeout") + 1];
    if (!/^[0-9]+$/.test(time ?? "")) return { error: "Error: --timeout requires a number of milliseconds" };
    timeoutMs = Number(time);
    rest = without(rest, "--timeout", 1);
  }

  const [id, second] = values as [string, string?];
  const op: TerminalOp =
    flag === "--terminal-list" ? { op: "list" }
    : flag === "--terminal-send" ? { op: "send", id, text: second! }
    // As for --key: `<Enter>` and `Enter` are the same key.
    : flag === "--terminal-key" ? { op: "key", id, key: second!.replace(/^<|>$/g, "") }
    : flag === "--terminal-read" ? { op: "read", id }
    : flag === "--terminal-wait" ? { op: "wait", id, pattern: second!, timeoutMs }
    : flag === "--terminal-focus" ? { op: "focus", id }
    : { op: "close", id };
  return { rest, op };
}

/** A client that can send a request: the shape `TmaxClient` has. */
export interface RequestClient {
  sendRequest(method: string, params: unknown, timeoutMs?: number): Promise<any>;
}

/** What a terminal command prints with: one line of text, or JSON. */
type Print = (value: unknown, text: string) => void;

/** One line for a terminal of the list. */
const listLine = (info: TerminalInfo): string => {
  const owner = info.owner === "frame" ? `the keyboard of frame ${info.frameId}` : "a call";
  return `${info.shown ? "*" : " "} ${info.id} ${info.alive ? "running" : "ended"} ${[info.command, ...info.args].join(" ")} in ${info.cwd}; started by ${owner}`;
};

/** One line for the end of a wait. */
const waitLine = (result: TerminalWaitResult, pattern: string): string =>
  result.met
    ? `${result.id}: "${pattern}" is at row ${result.row}, column ${result.column} (${result.waitedMs} ms)`
    : `${result.id}: "${pattern}" is not on the screen: ${result.reason} after ${result.waitedMs} ms`;

/**
 * Run one terminal command and print its result. A failed call throws, as
 * every call of this client does; a wait that ends without a match is said
 * and ends the process with the code 1.
 * @param client - The client, connected
 * @param op - The command
 * @param options - The frame that shows the terminal (`--frame`), and `--json`
 */
export async function runTerminalOp(
  client: RequestClient,
  op: TerminalOp,
  options: { frameId?: string; json: boolean },
): Promise<void> {
  const frame = options.frameId ? { frameId: options.frameId } : {};
  const print: Print = (value, text) => console.log(options.json ? JSON.stringify(value) : text);
  const text = (lines: string[]): string => lines.join("\n");

  switch (op.op) {
    case "list": {
      const result: { terminals: TerminalInfo[] } = await client.sendRequest("terminal-list", { ...frame });
      print(result, result.terminals.length === 0 ? "No terminals" : text(result.terminals.map(listLine)));
      return;
    }
    case "start": {
      const result: TerminalStartResult = await client.sendRequest("terminal-start", {
        command: op.command[0],
        args: op.command.slice(1),
        cwd: op.cwd,
        ...frame,
      });
      // The id alone, so that a program reads it: ID=$(tmaxclient --terminal-start -- claude)
      print(options.json ? result : undefined, result.terminal.id);
      return;
    }
    case "send":
    case "key": {
      const result: TerminalSendResult = await client.sendRequest(
        op.op === "key" ? "terminal-send-key" : "terminal-send",
        op.op === "key" ? { id: op.id, key: op.key, ...frame } : { id: op.id, text: op.text, ...frame },
      );
      print(result, `${op.op === "key" ? "sent the key" : "sent the text"} to ${result.id}`);
      return;
    }
    case "read": {
      const result: TerminalReadResult = await client.sendRequest("terminal-read", { id: op.id, ...frame });
      print(result, text(result.lines));
      return;
    }
    case "wait": {
      const result: TerminalWaitResult = await client.sendRequest("terminal-wait", {
        id: op.id,
        pattern: op.pattern,
        timeoutMs: op.timeoutMs,
        ...frame,
      });
      console.log(options.json ? JSON.stringify(result) : waitLine(result, op.pattern));
      if (!result.met) process.exit(1);
      return;
    }
    case "focus": {
      const result: TerminalSendResult = await client.sendRequest("terminal-focus", { id: op.id, ...frame });
      print(result, `the frame shows ${result.id}`);
      return;
    }
    case "close": {
      const result: TerminalSendResult = await client.sendRequest("terminal-close", { id: op.id, ...frame });
      print(result, `closed ${result.id}`);
      return;
    }
  }
}
