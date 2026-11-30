import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createServer, type Server, type Socket } from "net";
import { readFileSync } from "fs";
import { connectWithTimeout, forceShutdown, testSocketPath } from "../fixtures/server-test-helpers.ts";
import { createStartedEditor } from "../helpers/editor-fixture.ts";
import type { Frame } from "../../src/core/contracts/workspace.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import { TmaxClient } from "../../src/client/rpc-client.ts";
import { parseTuiArgs } from "../../src/client/tui-client.ts";
import { tuiChildArgs } from "../../src/client/cli.ts";
import { __internals } from "../../src/cli/launcher.ts";

/**
 * SPEC-DBG-SCHEDULER-S1-MARK (piece B of scheduler step 1): every connection
 * says what it is (decision 17 of the scheduler design). The daemon keeps the
 * mark on the frame; the TUI client says human; a one-shot command says agent;
 * and `--as human` or `--as agent` overrides it.
 */

const REPO = `${import.meta.dir}/../..`;
const BUN = process.execPath;
const SERVER_TIMEOUT = 60_000;

// ── a server that only records what it is asked ───────────────────────────

type Asked = { method: string; params: Record<string, unknown> };

/** A stand-in for the daemon: it records every request and answers each with a result. */
const recordingServer = async (): Promise<{ socketPath: string; asked: Asked[]; kindOn: (method: string) => unknown; close: () => Promise<void> }> => {
  const socketPath = testSocketPath("sched-owner-record");
  const asked: Asked[] = [];
  const sockets = new Set<Socket>();
  const server: Server = createServer((socket) => {
    sockets.add(socket);
    let buffer = "";
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      let end = buffer.indexOf("\n");
      while (end >= 0) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        end = buffer.indexOf("\n");
        let request: { id: number; method: string; params: Record<string, unknown> };
        try {
          request = JSON.parse(line);
        } catch {
          continue;
        }
        asked.push({ method: request.method, params: request.params });
        socket.write(`${JSON.stringify({ jsonrpc: "2.0", id: request.id, result: request.method === "ping" ? true : 42 })}\n`);
      }
    });
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise<void>((resolve) => server.listen(socketPath, resolve));
  return {
    socketPath,
    asked,
    kindOn: (method) => asked.find((request) => request.method === method)?.params.clientKind,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
};

/** Run the real `tmax` entry against a socket, with the private things of the run, under a cap. */
const runTmax = async (args: string[], socketPath: string): Promise<{ code: number; stderr: string }> => {
  const child = Bun.spawn([BUN, "src/main.ts", ...args], {
    cwd: REPO,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, TMAX_SOCKET: socketPath },
  });
  const timer = setTimeout(() => child.kill(), 30_000);
  const [stderr, code] = await Promise.all([new Response(child.stderr).text(), child.exited]);
  clearTimeout(timer);
  return { code, stderr };
};

describe("T1: the clients say what they are (CC8, CC9, CC11)", () => {
  test("CC11: the manual names the flag, for tmax and for tmaxclient", () => {
    const manual = readFileSync(`${import.meta.dir}/../../docs/tmax/tmax.texinfo`, "utf8");
    // Under the commands of tmax, and under those of tmaxclient.
    expect(manual).toContain("@item tmax --as human\n@itemx tmax --as agent");
    expect(manual).toContain("@item tmaxclient --as human\n@itemx tmaxclient --as agent");
    // The two usage texts that the commands print name it the same way.
    const launcher = readFileSync(`${import.meta.dir}/../../src/cli/launcher.ts`, "utf8");
    const client = readFileSync(`${import.meta.dir}/../../src/client/cli.ts`, "utf8");
    expect(launcher).toContain("--as human|agent");
    expect(client).toContain("--as human|agent");
  });

  test("CC8: the TUI client says human in connect-frame, at the start and at a reconnect", async () => {
    const record = async (clientKind?: "human" | "agent"): Promise<{ method: string; params: Record<string, unknown> }[]> => {
      const remote = new RemoteEditor("/nowhere/s.sock", undefined, clientKind);
      const calls: { method: string; params: Record<string, unknown> }[] = [];
      const stub = remote as unknown as { connect: () => Promise<void>; sendRequest: (method: string, params: Record<string, unknown>) => Promise<unknown> };
      stub.connect = async () => undefined;
      stub.sendRequest = async (method, params) => {
        calls.push({ method, params });
        throw new Error("no daemon behind this test");
      };
      await remote.start().catch(() => undefined);
      await remote.reconnect().catch(() => undefined);
      return calls.filter((call) => call.method === "connect-frame");
    };
    const declared = await record();
    expect(declared).toHaveLength(2);
    for (const call of declared) expect(call.params.clientKind).toBe("human");
    // The flag can override it.
    for (const call of await record("agent")) expect(call.params.clientKind).toBe("agent");
  });

  test("CC8: a TmaxClient says agent on each request, or what it was given; a caller's own field stays", async () => {
    const standIn = await recordingServer();
    try {
      const agent = new TmaxClient(standIn.socketPath);
      await agent.connect();
      await agent.sendRequest("eval", { code: "(+ 1 2)" });
      await agent.sendRequest("ping", {});
      agent.close();
      const human = new TmaxClient(standIn.socketPath, "human");
      await human.connect();
      await human.sendRequest("eval", { code: "1" });
      await human.sendRequest("eval", { code: "2", clientKind: "agent" });
      human.close();
      expect(standIn.asked.map((request) => [request.method, request.params.clientKind])).toEqual([
        ["eval", "agent"], ["ping", "agent"], ["eval", "human"], ["eval", "agent"],
      ]);
    } finally {
      await standIn.close();
    }
  });

  test("CC9: --as reaches the request through tmax (--ping and -e) and through its TUI child", async () => {
    const standIn = await recordingServer();
    try {
      const ping = await runTmax(["--as", "human", "--ping"], standIn.socketPath);
      expect(ping.code).toBe(0);
      expect(standIn.kindOn("ping")).toBe("human");

      const agent = await runTmax(["--ping"], standIn.socketPath);
      expect(agent.code).toBe(0);
      // No flag: a one-shot command says agent.
      expect(standIn.asked.filter((request) => request.method === "ping").at(-1)?.params.clientKind).toBe("agent");

      const evaluation = await runTmax(["--as", "agent", "-e", "(+ 1 2)"], standIn.socketPath);
      expect(evaluation.code).toBe(0);
      expect(standIn.kindOn("eval")).toBe("agent");

      const evaluationHuman = await runTmax(["--as", "human", "-e", "(+ 1 2)"], standIn.socketPath);
      expect(evaluationHuman.code).toBe(0);
      expect(standIn.asked.filter((request) => request.method === "eval").at(-1)?.params.clientKind).toBe("human");

      // What tmaxclient --tui hands to the TUI child: the flag only when it was given.
      expect(tuiChildArgs({ socketPath: "/s", workspaceTarget: "ws", clientKind: "agent" })).toEqual(["-s", "/s", "--workspace", "ws", "--as", "agent"]);
      expect(tuiChildArgs({ socketPath: "/s", workspaceTarget: undefined, clientKind: "human" })).toEqual(["-s", "/s", "--as", "human"]);
      expect(tuiChildArgs({ socketPath: "/s", workspaceTarget: "ws", clientKind: undefined })).toEqual(["-s", "/s", "--workspace", "ws"]);
      // And what the TUI child reads from it.
      expect(parseTuiArgs(["-s", "/s", "--as", "agent"])).toEqual({ socketPath: "/s", workspaceId: undefined, clientKind: "agent" });
      expect(parseTuiArgs(["--workspace", "ws"])).toEqual({ socketPath: undefined, workspaceId: "ws", clientKind: "human" });
    } finally {
      await standIn.close();
    }
  }, 120_000);

  test("CC9: the one reader of the flag: every --as is read, the last one wins, and a wrong one is named", async () => {
    // Read inside the test, so that this file loads on code that has no reader of the flag yet.
    const { AS_FLAG_ERROR, parseAsFlag } = await import("../../src/cli/kind-flag.ts");
    const read = (args: string[]) => parseAsFlag(args, ["-e"]);
    expect(read([])).toEqual({ ok: true, kind: undefined, consumed: new Set() });
    expect(read(["--as", "human"])).toEqual({ ok: true, kind: "human", consumed: new Set([0, 1]) });
    // The last of two right ones wins, and both took their value.
    expect(read(["--as", "human", "--as", "agent"])).toEqual({ ok: true, kind: "agent", consumed: new Set([0, 1, 2, 3]) });
    expect(read(["--as", "agent", "--as", "human"])).toEqual({ ok: true, kind: "human", consumed: new Set([0, 1, 2, 3]) });
    // After `--` nothing is a flag.
    expect(read(["--", "--as", "dog"])).toEqual({ ok: true, kind: undefined, consumed: new Set() });
    // The value of a flag that takes one is that value, and not a flag.
    expect(read(["-e", "--as", "human"])).toEqual({ ok: true, kind: undefined, consumed: new Set() });
    // But the value of a flag is not a flag: what follows it is read as an option again.
    expect(read(["-e", "-e", "--as", "dog"])).toEqual({ ok: false, message: AS_FLAG_ERROR });
    expect(read(["-e", "--", "--as", "dog"])).toEqual({ ok: false, message: AS_FLAG_ERROR });
    expect(read(["-e", "-e", "--as", "human"])).toEqual({ ok: true, kind: "human", consumed: new Set([2, 3]) });
    expect(read(["-e", "--", "--as", "human"])).toEqual({ ok: true, kind: "human", consumed: new Set([2, 3]) });
    // A `--` that is the value of a flag does not end the options.
    expect(read(["-e", "--", "file.txt"])).toEqual({ ok: true, kind: undefined, consumed: new Set() });
    // A wrong one, wherever it stands, is refused: none, a word that is no kind, another option in its place.
    for (const wrong of [
      ["--as"], ["--as", "dog"], ["--as", "--ping"], ["--as", "HUMAN"], ["--as", "-"],
      ["--as", "human", "--as", "dog"], ["--as", "human", "--as"], ["--as", "human", "--as", "agent", "--as", "x"],
    ]) {
      expect(read(wrong)).toEqual({ ok: false, message: AS_FLAG_ERROR });
    }
  });

  test("CC9: the TUI child reads the flag the same way, and a file that has the name of a kind is kept", async () => {
    const { filenamesOf } = await import("../../src/client/cli.ts");
    const { AS_FLAG_ERROR } = await import("../../src/cli/kind-flag.ts");
    expect(parseTuiArgs(["--as", "human", "--as", "agent"])).toEqual({ socketPath: undefined, workspaceId: undefined, clientKind: "agent" });
    // `-s` takes the next argument: there `--as` is a socket path, and not a flag.
    expect(parseTuiArgs(["-s", "--as"])).toEqual({ socketPath: "--as", workspaceId: undefined, clientKind: "human" });
    for (const wrong of [["--as", "dog"], ["--as"], ["--as", "human", "--as"]]) {
      expect(parseTuiArgs(wrong)).toEqual({ socketPath: undefined, workspaceId: undefined, clientKind: "human", error: AS_FLAG_ERROR });
    }
    // The value of the flag is taken by its position, so a file with the same name stays a file.
    const withKind = filenamesOf(["--as", "human", "human", "notes.txt"], { values: [], consumed: new Set([0, 1]) });
    expect(withKind).toEqual(["human", "notes.txt"]);
    expect(filenamesOf(["--eval", "x", "x", "notes.txt"], { values: ["x"], consumed: new Set() })).toEqual(["notes.txt"]);
  });

  /** Run one entry of this repository against a socket: the client CLI, or the TUI child. */
  const runProgram = async (entry: string, args: string[], socketPath: string): Promise<{ code: number; stderr: string }> => {
    const child = Bun.spawn([BUN, entry, ...args], {
      cwd: REPO,
      stdout: "ignore",
      stderr: "pipe",
      env: { ...process.env, TMAX_SOCKET: socketPath },
    });
    const timer = setTimeout(() => child.kill(), 30_000);
    const [stderr, code] = await Promise.all([new Response(child.stderr).text(), child.exited]);
    clearTimeout(timer);
    return { code, stderr };
  };

  test("CC9: a wrong --as stops the command with the code 1 before any request, on the three command lines", async () => {
    expect(__internals.parseArgs(["--as", "human", "-e", "(+ 1 2)"]).clientKind).toBe("human");
    expect(__internals.parseArgs(["--as", "agent", "file.txt"]).clientKind).toBe("agent");
    expect(__internals.parseArgs(["-e", "(+ 1 2)"]).clientKind).toBeUndefined();
    // The value of the flag is not a file; the last of two right ones wins.
    expect(__internals.parseArgs(["--as", "human", "file.txt"]).files).toEqual(["file.txt"]);
    expect(__internals.parseArgs(["--as", "human", "human", "file.txt"]).files).toEqual(["human", "file.txt"]);
    expect(__internals.parseArgs(["--as", "human", "--as", "agent", "file.txt"]).clientKind).toBe("agent");
    // After `--` the word is a file.
    expect(__internals.parseArgs(["--", "--as", "human"]).files).toEqual(["--as", "human"]);

    const standIn = await recordingServer();
    try {
      // Through the launcher: a wrong one alone, and a second wrong one after a right one.
      for (const args of [
        ["--as", "dog", "--ping"], ["--as", "dog", "-e", "(+ 1 2)"], ["--as"],
        ["--as", "human", "--as", "dog", "--ping"], ["--as", "human", "--as", "dog", "-e", "(+ 1 2)"],
        ["--as", "--as", "human", "--ping"], ["--as", "--ping"],
      ]) {
        const run = await runTmax(args, standIn.socketPath);
        expect([args.join(" "), run.code, /--as requires 'human' or 'agent'/.test(run.stderr), standIn.asked.length]).toEqual([args.join(" "), 1, true, 0]);
      }
      // The client CLI by itself, and the TUI child by itself.
      for (const [entry, args] of [
        ["bin/tmaxclient", ["--as", "human", "--as", "dog", "--ping"]],
        ["bin/tmaxclient", ["--as", "--ping"]],
        ["src/client/tui-client.ts", ["--as", "dog"]],
        ["src/client/tui-client.ts", ["--as", "human", "--as"]],
      ] as const) {
        const run = await runProgram(entry, [...args], standIn.socketPath);
        expect([entry, run.code, /--as requires 'human' or 'agent'/.test(run.stderr)]).toEqual([entry, 1, true]);
      }
      expect(standIn.asked).toHaveLength(0);
      // The last of two right ones is what reaches the wire.
      expect((await runTmax(["--as", "agent", "--as", "human", "--ping"], standIn.socketPath)).code).toBe(0);
      expect(standIn.kindOn("ping")).toBe("human");
    } finally {
      await standIn.close();
    }
  }, 180_000);

  test("CC9: help does not come before the flag: a wrong --as stops the command with the code 1, help included", async () => {
    const standIn = await recordingServer();
    try {
      // The client CLI by itself, the TUI child by itself, and the launcher: in both orders.
      for (const [entry, args] of [
        ["bin/tmaxclient", ["--help", "--as", "dog"]],
        ["bin/tmaxclient", ["--as", "dog", "--help"]],
        ["bin/tmaxclient", ["-h", "--as", "dog"]],
        ["src/client/tui-client.ts", ["--help", "--as", "dog"]],
        ["src/client/tui-client.ts", ["--as", "dog", "-h"]],
      ] as const) {
        const run = await runProgram(entry, [...args], standIn.socketPath);
        expect([entry, args.join(" "), run.code, /--as requires 'human' or 'agent'/.test(run.stderr)]).toEqual([entry, args.join(" "), 1, true]);
      }
      for (const args of [["--help", "--as", "dog"], ["--as", "dog", "--help"]]) {
        const run = await runTmax(args, standIn.socketPath);
        expect([args.join(" "), run.code]).toEqual([args.join(" "), 1]);
      }
      // Help by itself still exits with the code 0.
      expect((await runProgram("bin/tmaxclient", ["--help"], standIn.socketPath)).code).toBe(0);
      expect((await runProgram("src/client/tui-client.ts", ["--help"], standIn.socketPath)).code).toBe(0);
      expect((await runTmax(["--help"], standIn.socketPath)).code).toBe(0);
      expect(standIn.asked).toHaveLength(0);
    } finally {
      await standIn.close();
    }
  }, 240_000);
});

// ── a daemon in-process, on a private socket ──────────────────────────────

/** One connection: send requests in a row and answer each whole message. */
const session = async (
  socketPath: string,
  requests: { method: string; params: Record<string, unknown> }[],
): Promise<Record<string, unknown>[]> => {
  const connection = await connectWithTimeout(socketPath);
  try {
    const answers: Record<string, unknown>[] = [];
    let text = "";
    for (const [index, request] of requests.entries()) {
      const id = index + 1;
      const answer = new Promise<Record<string, unknown>>((resolve) => {
        const onData = (chunk: Buffer): void => {
          text += chunk.toString();
          const line = text.split("\n").find((candidate) => candidate.includes(`"id":${id},`));
          if (line) {
            connection.off("data", onData);
            resolve(JSON.parse(line) as Record<string, unknown>);
          }
        };
        connection.on("data", onData);
      });
      connection.write(`${JSON.stringify({ jsonrpc: "2.0", id, method: request.method, params: request.params })}\n`);
      answers.push(await answer);
    }
    return answers;
  } finally {
    connection.destroy();
  }
};

type FrameRow = { id: string; clientKind: string };

describe("T1: the daemon stores the mark on the frame (CC7)", () => {
  let server: TmaxServer;
  let socketPath: string;

  beforeAll(async () => {
    const editor = await createStartedEditor("");
    socketPath = testSocketPath("sched-owner-mark");
    server = new TmaxServer(socketPath, true, editor, undefined, true);
    await server.start();
  }, SERVER_TIMEOUT);

  afterAll(async () => {
    await forceShutdown(server);
  }, SERVER_TIMEOUT);

  const markOfConnect = async (declared: Record<string, unknown>): Promise<string> => {
    const [handshake, frames] = await session(socketPath, [
      { method: "connect-frame", params: { clientType: "tui", ...declared } },
      { method: "frames", params: {} },
    ]);
    if (handshake === undefined || frames === undefined) throw new Error("the daemon answered once, not twice");
    const frameId = (handshake.result as { frameId: string }).frameId;
    const row = ((frames.result as FrameRow[]) ?? []).find((candidate) => candidate.id === frameId);
    return row?.clientKind ?? `no row for ${frameId}`;
  };

  test("CC7: human when the connection says so", async () => {
    expect(await markOfConnect({ clientKind: "human" })).toBe("human");
  });

  test("CC7: agent when the connection declares nothing", async () => {
    expect(await markOfConnect({})).toBe("agent");
  });

  test("CC7: agent when the connection declares a value that is neither", async () => {
    expect(await markOfConnect({ clientKind: "dog" })).toBe("agent");
    expect(await markOfConnect({ clientKind: "HUMAN" })).toBe("agent");
    expect(await markOfConnect({ clientKind: 1 })).toBe("agent");
  });

  test("CC7: a frame made by code that declares nothing has the mark agent", () => {
    const id = server.createFrame("sched-plain");
    const frame = (server as unknown as { frames: Map<string, Frame> }).frames.get(id);
    expect(frame?.clientKind).toBe("agent");
  });
});
