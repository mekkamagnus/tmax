// fake-quota.ts — a stand-in for the endpoint of the quota of the GLM plan (docs/glm-usage.md, section 10.2), for the
// tests of the reading of the window of five hours before a launch. It answers with the SHAPE of the real answer: the
// percentage of the window of five hours (TOKENS_LIMIT, unit 3) and when it resets are read from a file of state at
// each request, so a test changes them between two requests; the status of the body (`code`) too. Of each request the
// stand-in keeps its path and its `authorization` header in a log (a test checks that the key went as a bearer). It
// calls no model and reaches nothing outside this machine: it listens on 127.0.0.1, on a port it chooses, and prints
// that port on its output when it listens.
//
//   bun fake-quota.ts <the file of state: { percent, code, resetAt }> <the log of the requests>
//
// It is a process of its own, not a server inside the process of the test: a test that waits on a command
// (spawnSync) cannot answer a request at the same time.
import { appendFileSync } from "node:fs";

const [statePath, logPath] = process.argv.slice(2);
if (!statePath || !logPath) {
  console.error("usage: bun fake-quota.ts <state.json> <log.txt>");
  process.exit(2);
}
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(req) {
    const state = (await Bun.file(statePath).json()) as { percent: number; code: number; resetAt: number };
    appendFileSync(logPath, `${JSON.stringify({ auth: req.headers.get("authorization"), path: new URL(req.url).pathname })}\n`);
    return Response.json({
      code: state.code,
      msg: state.code === 200 ? "Operation successful" : "token expired or incorrect",
      data: { level: "max", limits: [{ type: "TIME_LIMIT", unit: 5, number: 1, percentage: 1 }, { type: "TOKENS_LIMIT", unit: 3, number: 5, percentage: state.percent, nextResetTime: state.resetAt }] },
      success: state.code === 200,
    });
  },
});
console.log(server.port);
