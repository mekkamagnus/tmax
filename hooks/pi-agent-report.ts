/**
 * tmax-agent-report.ts (hooks/pi-agent-report.ts in the tree) — the extension of pi by which pi reports
 * itself to the editor tmax.
 * installed by tmax (agent-hooks-install, under ~/.pi/agent/extensions/); managed by tmax: a later
 * install overwrites this file. Add extensions of your own beside this file instead of editing it.
 *
 * pi has no hooks in its settings: its two lifecycle points are events an extension subscribes to. This one
 * subscribes to the start of a session (session_start) and to the end of a turn (agent_settled: pi will not
 * go on by itself) and reports each through the door the hook script uses (hooks/agent-report.sh): the client
 * of tmax, found by name on the PATH — tmaxclient, else the launcher tmax — with the report on its stdin. The
 * report has the keys the report of a hook has: the session id and the name of the event (SessionStart, Stop),
 * and the agent is `pi'. The daemon of tmax reads it as it reads the others.
 *
 * The terminal of tmax that runs pi names its daemon in the environment: TMAX_AGENT_SOCKET and
 * TMAX_AGENT_TERMINAL are set by the daemon on the terminal's pseudo-terminal. Outside a terminal of tmax both
 * are absent, and this extension starts nothing — it lives beside the extensions of other integrations, and
 * neither reads the other. A report never fails pi: whatever is missing or fails, the handler answers.
 *
 * The file is loaded by pi as it is: nothing is imported from the package of pi (the part of its API read here
 * is declared below), and no path is written into it.
 */
import { spawn, type ChildProcessByStdio } from "node:child_process";
import { accessSync, constants } from "node:fs";
import { delimiter, join } from "node:path";
import type { Writable } from "node:stream";

/** The agent, as the hook script names it: the report says pi. */
export const AGENT = "pi";

/** The client of tmax, by the names the hook script knows it under: the client alone, else the launcher. */
export const CLIENTS = ["tmaxclient", "tmax"] as const;

/** The lifecycle points of pi and the event of a hook each reports: the start of a session, the end of a turn. */
export const EVENTS = { session_start: "SessionStart", agent_settled: "Stop" } as const;

/** What a handler of pi reads of its context: the session pi runs. */
export interface SessionContext { sessionManager: { getSessionId(): string | undefined } }

/** The part of the API of pi this extension reads. */
export interface ExtensionAPI { on(event: keyof typeof EVENTS, handler: (event: unknown, ctx: SessionContext) => unknown): void }

/**
 * The client of NAMES that can be run in the directories of the PATH, as the hook script finds it
 * (`command -v tmaxclient || command -v tmax`): the first name wherever it is on the PATH comes before the second,
 * so the client alone is taken over a launcher that stands in a folder before it. undefined when the PATH is unset
 * or holds none of them. The program is not run.
 */
export const clientOnPath = (names: readonly string[], path: string | undefined): string | undefined => {
  if (!path) return undefined;
  for (const name of names) {
    for (const folder of path.split(delimiter)) {
      const candidate = join(folder, name);
      try {
        accessSync(candidate, constants.X_OK);
        return candidate;
      } catch {
        // not here: the next directory
      }
    }
  }
  return undefined;
};

/** Starts the client with its stdin as a pipe and its two streams left alone; undefined when the start itself threw. */
const startClient = (client: string, args: readonly string[]): ChildProcessByStdio<Writable, null, null> | undefined => {
  try {
    return spawn(client, [...args], { stdio: ["pipe", "ignore", "ignore"] });
  } catch {
    return undefined;
  }
};

/**
 * Deliver ONE report through the client of tmax, as the hook script does: the socket of the terminal named
 * before the verb (the hook writes only where its own terminal names the daemon), the agent and the terminal
 * after it, the report on the stdin of the client. Nothing is started without the socket and the terminal.
 * Answers when the client has ended, however it ended: a report never fails the agent that made it.
 */
export const deliver = (client: string, socket: string, terminal: string, payload: Readonly<Record<string, string | undefined>>): Promise<void> =>
  new Promise((resolve) => {
    if (!socket || !terminal) {
      resolve();
      return;
    }
    const child = startClient(client, ["--not-private", "-s", socket, "--agent-report", "--agent", AGENT, "--terminal", terminal]);
    if (child === undefined) {
      resolve();
      return;
    }
    let ended = false;
    const end = (): void => {
      if (ended) return;
      ended = true;
      resolve();
    };
    // a client that cannot be started, or is ended by a signal, is said by one of these two
    child.once("error", end);
    child.once("close", end);
    child.stdin.on("error", () => undefined);
    try {
      child.stdin.end(JSON.stringify(payload));
    } catch {
      end();
    }
  });

/** The extension: a factory that takes the API of pi and subscribes to the two points. */
export default function tmaxAgentReport(pi: ExtensionAPI): void {
  for (const point of Object.keys(EVENTS) as (keyof typeof EVENTS)[]) {
    pi.on(point, async (_event: unknown, ctx: SessionContext): Promise<void> => {
      // the guards of the hook script: outside a terminal of tmax, or with no client of tmax on the PATH,
      // nothing is started
      const socket = process.env.TMAX_AGENT_SOCKET;
      const client = socket ? clientOnPath(CLIENTS, process.env.PATH) : undefined;
      if (!socket || !client) return;
      // a session pi runs without an id reports without one
      let session: string | undefined;
      try {
        session = ctx.sessionManager.getSessionId();
      } catch {
        session = undefined;
      }
      // the handler awaits its client, as the hook of the other agents is synchronous: the report is in the
      // store before pi goes on
      await deliver(client, socket, process.env.TMAX_AGENT_TERMINAL ?? "", { session_id: session, hook_event_name: EVENTS[point] });
    });
  }
}
