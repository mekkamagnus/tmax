/**
 * @file agent-reports.ts
 * @description #811 piece 3 — the reports the agents deliver through their hooks (SPEC-811-the-agent-hooks.md).
 * One service per process (the seam of confirmation-service.ts): the daemon's `agent-report` handler writes
 * through it; the T-Lisp primitive `agent-reports` and the engine of piece 1b read through it. It holds the
 * socket path of its daemon (a terminal names it in its environment: TMAX_AGENT_SOCKET, TMAX_AGENT_TERMINAL)
 * and the newest report of every terminal, persisted to `${HOME}/.config/tmax/agent-reports.json` so a session
 * is found again after a restart of the daemon. The daemon keeps agent, session id, event and received-at —
 * nothing else of the payload (a transcript path is not kept).
 *
 * Provides: agentReportsService (+ the pure helpers the handler and the rows read: eventOfPayload,
 * stateOfEvent, sessionOfPayload).
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** One report as the daemon keeps it: the newest one of a terminal. */
export interface AgentReport {
  /** The agent that reported (the hook script's argument: claude, codex, …). */
  agent: string;
  /** The terminal of tmax the agent runs in (named by the terminal's environment). */
  terminal: string;
  /** The session id the agent reported (kept from the newest binding when an event carries none). */
  session: string | null;
  /** The lifecycle event, normalized: `session-start`, `stop`, `turn-complete`, or the kebab-cased raw name. */
  event: string;
  /** The state the event maps (`done` for a turn end; nil otherwise). */
  state: string | null;
  /** When the daemon received it (ms). */
  "received-at": number;
}

/** What the daemon handler hands the service, and what comes back. */
export interface ReceiveInput { agent: string; terminal: string; payload: string }
export type ReceiveAnswer = { ok: true; report: AgentReport } | { ok: false; reason: string };

/** Lower-camel and Upper-Camel to kebab: `SessionStart` → `session-start`, `agent-turn-complete` unchanged. */
const kebabOf = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/_/g, "-").toLowerCase();

/** The events this piece knows, by their kebab name. An event that is not here is kept as it came (it maps no state). */
const KNOWN_EVENTS: ReadonlySet<string> = new Set(["session-start", "stop", "turn-complete"]);

/**
 * The lifecycle event a hook payload carries: Claude Code names `hook_event_name` (SessionStart, Stop —
 * SubagentStop arrives as its own event and is recorded, mapping nothing, as herdr does); Codex's notify names
 * `type` (`agent-turn-complete`). The event is normalized to kebab; a name that means the same maps onto one
 * event (`agent-turn-complete` → `turn-complete`).
 */
export const eventOfPayload = (payload: Record<string, unknown>): string => {
  const named = payload["hook_event_name"];
  const typed = payload["type"];
  const raw = typeof named === "string" && named !== "" ? named : typeof typed === "string" && typed !== "" ? typed : "";
  if (raw === "") return "unknown";
  const kebab = kebabOf(raw);
  return kebab === "agent-turn-complete" ? "turn-complete" : kebab;
};

/** The state an event maps: a turn end is `done`; every other event maps none. */
export const stateOfEvent = (event: string): string | null => (event === "stop" || event === "turn-complete" ? "done" : null);

/** The session id of a payload; a payload without one keeps what the terminal's earlier binding holds. */
export const sessionOfPayload = (payload: Record<string, unknown>): string | null => {
  const session = payload["session_id"];
  return typeof session === "string" && session !== "" ? session : null;
};

const isReport = (value: unknown): value is AgentReport => {
  if (!value || typeof value !== "object") return false;
  const report = value as Partial<AgentReport>;
  return typeof report.agent === "string" && typeof report.terminal === "string" && typeof report.event === "string"
    && typeof report["received-at"] === "number";
};

/** The file the store persists to (the convention of `last-workspace`: the HOME of the editor). */
const storePathOf = (): string => join(process.env.HOME ?? "", ".config", "tmax", "agent-reports.json");

class AgentReportsService {
  private namedSocket: string | undefined;
  private byTerminal = new Map<string, AgentReport>();

  /** The daemon names its socket here, at its construction, so a terminal created later carries it in its env. */
  setSocketPath(path: string): void { this.namedSocket = path; }
  socketPath(): string | undefined { return this.namedSocket; }

  /**
   * One report delivered. A payload that is not a JSON object, an agent or a terminal that is empty: refused,
   * nothing recorded. A refused report answers why; a hook never fails its agent on it.
   */
  receive(input: ReceiveInput, now: number = Date.now()): ReceiveAnswer {
    if (input.agent === "" || input.terminal === "") return { ok: false, reason: "no agent or no terminal" };
    let payload: Record<string, unknown> | undefined;
    try {
      const parsed: unknown = JSON.parse(input.payload);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) payload = parsed as Record<string, unknown>;
    } catch {
      payload = undefined;
    }
    if (!payload) return { ok: false, reason: "the payload is not a JSON object" };
    const event = eventOfPayload(payload);
    const existing = this.byTerminal.get(input.terminal);
    const session = sessionOfPayload(payload) ?? existing?.session ?? null;
    const report: AgentReport = { agent: input.agent, terminal: input.terminal, session, event, state: stateOfEvent(event), "received-at": now };
    this.byTerminal.set(input.terminal, report);
    this.save();
    return { ok: true, report };
  }

  /** The newest report of one terminal, or undefined. */
  reportOf(terminal: string): AgentReport | undefined { return this.byTerminal.get(terminal); }
  /** Every report kept, one by terminal. */
  reports(): AgentReport[] { return [...this.byTerminal.values()]; }

  /** Write the store (atomic: a temp file, then the rename). A store that cannot be written is said, once, and the reports stay in memory. */
  save(): void {
    const said = "agent-reports: the store could not be written";
    try {
      const path = storePathOf();
      mkdirSync(dirname(path), { recursive: true });
      const tmp = `${path}.tmp`;
      writeFileSync(tmp, JSON.stringify(this.reports(), null, 2) + "\n");
      renameSync(tmp, path);
    } catch (error) {
      console.error(`${said}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /** Read the store back (a daemon that starts again finds the sessions of before). A file that is not there yet is an empty store. */
  load(): void {
    try {
      const parsed: unknown = JSON.parse(readFileSync(storePathOf(), "utf8"));
      if (Array.isArray(parsed)) {
        for (const entry of parsed) if (isReport(entry)) this.byTerminal.set(entry.terminal, entry);
      }
    } catch {
      // no file yet: an empty store
    }
  }

  /** Forget the memory (the store on the disk stays). The lifecycle of a test; a daemon shutdown does not call it. */
  reset(): void { this.byTerminal.clear(); }
}

/** The one service of the process (a daemon runs one editor; the handler and the editor primitives share it). */
export const agentReportsService = new AgentReportsService();
