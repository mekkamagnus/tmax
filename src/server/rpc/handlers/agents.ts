/**
 * @file rpc/handlers/agents.ts
 * @description #811 piece 3 — the listener on the daemon by which the agents report themselves. A hook of an
 * agent (installed by `agent-hooks-install`, the module `editor/agents/hooks`) sends one `agent-report` request
 * through tmaxclient; the handler hands it to the reports service (agent-reports.ts), which keeps it, saves the
 * store and answers. Mechanism only — the state the report stands for is the engine's (`editor/agents/state`).
 */

import type { ServerContext } from "./context.ts";
import type { AgentReportParams, AgentReportResult } from "../types.ts";
import { agentReportsService } from "../../../editor/api/agent-reports.ts";

export function createAgentHandlers(_ctx: ServerContext): {
  "agent-report": (params: AgentReportParams) => Promise<AgentReportResult>;
} {
  void _ctx; // Mechanism only: the service is shared; no editor or frame state is needed.
  return {
    "agent-report": async (params: AgentReportParams): Promise<AgentReportResult> => {
      const answer = agentReportsService.receive({ agent: params.agent, terminal: params.terminal, payload: params.payload });
      if (!answer.ok) throw new Error(`agent-report refused: ${answer.reason}`);
      return { received: true, event: answer.report.event };
    },
  };
}
