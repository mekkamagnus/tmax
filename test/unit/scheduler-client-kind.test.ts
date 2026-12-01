import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createServer, type Server, type Socket } from "net";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "fs";
import { createConnection } from "net";
import { tmpdir } from "os";
import { join } from "path";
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
 * says what it is (decision 17 of the scheduler design), and the requests a
 * command sends say what its flag said. The daemon keeps the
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

/**
 * Run the real `tmax` entry against a socket, with the private things of the run, under a cap. It leads a
 * process family of its own: when it does not end by the cap, the family is ended whole (a TUI child it
 * spawned is a grandchild of this test).
 */
const runTmax = async (args: string[], socketPath: string): Promise<{ code: number; stderr: string }> => {
  const child = Bun.spawn([BUN, "src/main.ts", ...args], {
    cwd: REPO,
    detached: true,
    stdout: "ignore",
    stderr: "pipe",
    env: { ...process.env, TMAX_SOCKET: socketPath },
  });
  const endedTheFamily = { value: false };
  const timer = setTimeout(() => {
    endedTheFamily.value = true;
    if (child.pid !== undefined) process.kill(-child.pid, "SIGTERM");
  }, 30_000);
  const [stderr, code] = await Promise.all([new Response(child.stderr).text(), child.exited]);
  clearTimeout(timer);
  if (endedTheFamily.value) throw new Error(`tmax ${args.join(" ")} did not end by itself: the test ended its process family`);
  return { code, stderr };
};

describe("T1: the clients say what they are (CC2 to CC6)", () => {
  test("CC6: the manual names the flag, for tmax and for tmaxclient", () => {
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

  test("CC2: the TUI client says human in connect-frame, at the start and at a reconnect", async () => {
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

  test("CC3: a TmaxClient says agent on each request, or what it was given; a caller's own field stays", async () => {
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

  test("CC4: --as reaches the request through tmax (--ping and -e) and through its TUI child", async () => {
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

  test("CC4: every request a command of tmax sends says what its flag said, on every connection it makes", async () => {
    /** The kind on each request of one kind of method, in their order. */
    const kindsOn = (record: Awaited<ReturnType<typeof recordingServer>>, method: string): unknown[] =>
      record.asked.filter((request) => request.method === method).map((request) => request.params.clientKind);
    const standIn = await recordingServer();
    try {
      // `tmax --workspace new:NAME`: the launcher asks whether a daemon is there (ping), makes the workspace
      // itself (workspace-new), and hands the command to the TUI child, which makes its frame (connect-frame).
      // The stand-in is no daemon: the TUI refuses it and ends by itself.
      await runTmax(["--as", "human", "--workspace", "new:sched-kind-ws"], standIn.socketPath);
      expect([kindsOn(standIn, "ping"), kindsOn(standIn, "workspace-new"), kindsOn(standIn, "connect-frame")]).toEqual([["human"], ["human"], ["human"]]);

      standIn.asked.length = 0;
      // With no flag, the launcher is a one-shot command, an agent; the window it opens is a human.
      await runTmax(["--workspace", "new:sched-kind-ws"], standIn.socketPath);
      expect([kindsOn(standIn, "ping"), kindsOn(standIn, "workspace-new"), kindsOn(standIn, "connect-frame")]).toEqual([["agent"], ["agent"], ["human"]]);

      // `tmax --test`: the three evaluations of the suite are the command's own.
      standIn.asked.length = 0;
      await runTmax(["--as", "human", "--test"], standIn.socketPath);
      expect(kindsOn(standIn, "ping")).toEqual(["human"]);
      expect(kindsOn(standIn, "eval")).toEqual(["human", "human", "human"]);

      standIn.asked.length = 0;
      await runTmax(["--test"], standIn.socketPath);
      expect(kindsOn(standIn, "eval")).toEqual(["agent", "agent", "agent"]);

      // `tmax --stop`: it asks the daemon who it is. The stand-in is no daemon, so nothing is signalled.
      standIn.asked.length = 0;
      await runTmax(["--as", "human", "--stop"], standIn.socketPath);
      expect(kindsOn(standIn, "server-identity")).toEqual(["human"]);

      standIn.asked.length = 0;
      await runTmax(["--stop"], standIn.socketPath);
      expect(kindsOn(standIn, "server-identity")).toEqual(["agent"]);

      // And the same command on the client CLI by itself.
      standIn.asked.length = 0;
      await runProgram("bin/tmaxclient", ["--as", "human", "--stop"], standIn.socketPath);
      expect(kindsOn(standIn, "server-identity")).toEqual(["human"]);
      standIn.asked.length = 0;
      await runProgram("bin/tmaxclient", ["--stop"], standIn.socketPath);
      expect(kindsOn(standIn, "server-identity")).toEqual(["agent"]);
    } finally {
      await standIn.close();
    }
  }, 240_000);

  test("CC5: the one reader of the flag: every --as is read, the last one wins, and a wrong one is named", async () => {
    // Read inside the test, so that this file loads on code that has no reader of the flag yet.
    const { AS_FLAG_ERROR, parseAsFlag } = await import("../../src/cli/kind-flag.ts");
    type Accepted = Extract<Awaited<ReturnType<typeof parseAsFlag>>, { ok: true }>;
    const read = (args: string[]) => parseAsFlag(args, ["-e"]);
    /** The answer of the reader for a command line it accepts. */
    const accepted = (kind: "human" | "agent" | undefined, consumed: number[], values: number[], endOfOptions: number | undefined = undefined): Accepted =>
      ({ ok: true, kind, consumed: new Set(consumed), values: new Set(values), endOfOptions });
    expect(read([])).toEqual(accepted(undefined, [], []));
    expect(read(["--as", "human"])).toEqual(accepted("human", [0, 1], [1]));
    // The last of two right ones wins, and both took their value.
    expect(read(["--as", "human", "--as", "agent"])).toEqual(accepted("agent", [0, 1, 2, 3], [1, 3]));
    expect(read(["--as", "agent", "--as", "human"])).toEqual(accepted("human", [0, 1, 2, 3], [1, 3]));
    // After `--` nothing is a flag: the reader says where the options end.
    expect(read(["--", "--as", "dog"])).toEqual(accepted(undefined, [], [], 0));
    expect(read(["--as", "human", "--", "--as", "dog"])).toEqual(accepted("human", [0, 1], [1], 2));
    // The value of a flag that takes one is that value, and not a flag: the reader says which arguments are values.
    expect(read(["-e", "--as", "human"])).toEqual(accepted(undefined, [], [1]));
    // But the value of a flag is not a flag: what follows it is read as an option again.
    expect(read(["-e", "-e", "--as", "dog"])).toEqual({ ok: false, message: AS_FLAG_ERROR });
    expect(read(["-e", "--", "--as", "dog"])).toEqual({ ok: false, message: AS_FLAG_ERROR });
    expect(read(["-e", "-e", "--as", "human"])).toEqual(accepted("human", [2, 3], [1, 3]));
    expect(read(["-e", "--", "--as", "human"])).toEqual(accepted("human", [2, 3], [1, 3]));
    // A `--` that is the value of a flag does not end the options.
    expect(read(["-e", "--", "file.txt"])).toEqual(accepted(undefined, [], [1]));
    // A wrong one, wherever it stands, is refused: none, a word that is no kind, another option in its place.
    for (const wrong of [
      ["--as"], ["--as", "dog"], ["--as", "--ping"], ["--as", "HUMAN"], ["--as", "-"],
      ["--as", "human", "--as", "dog"], ["--as", "human", "--as"], ["--as", "human", "--as", "agent", "--as", "x"],
    ]) {
      expect(read(wrong)).toEqual({ ok: false, message: AS_FLAG_ERROR });
    }
  });

  test("CC5: the TUI child reads the flag the same way, and a file that has the name of a kind is kept", async () => {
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

  test("CC5: a wrong --as stops the command with the code 1 before any request, on the three command lines", async () => {
    expect(__internals.parseArgs(["--as", "human", "-e", "(+ 1 2)"]).clientKind).toBe("human");
    expect(__internals.parseArgs(["--as", "agent", "file.txt"]).clientKind).toBe("agent");
    expect(__internals.parseArgs(["-e", "(+ 1 2)"]).clientKind).toBeUndefined();
    // The value of the flag is not a file; the last of two right ones wins.
    expect(__internals.parseArgs(["--as", "human", "file.txt"]).files).toEqual(["file.txt"]);
    expect(__internals.parseArgs(["--as", "human", "human", "file.txt"]).files).toEqual(["human", "file.txt"]);
    expect(__internals.parseArgs(["--as", "human", "--as", "agent", "file.txt"]).clientKind).toBe("agent");
    // After `--` the word is a file.
    expect(__internals.parseArgs(["--", "--as", "human"]).files).toEqual(["--as", "human"]);
    // `--as` as the VALUE of an option of the launcher: it is that value, and the word after it is not.
    expect(__internals.parseArgs(["-e", "--as", "notes.txt"])).toMatchObject({ evalExpr: "--as", files: ["notes.txt"], clientKind: undefined });
    expect(__internals.parseArgs(["-w", "--as", "notes.txt"])).toMatchObject({ workspace: "--as", files: ["notes.txt"], clientKind: undefined });
    expect(__internals.parseArgs(["--workspace", "--as", "notes.txt"])).toMatchObject({ workspace: "--as", files: ["notes.txt"], clientKind: undefined });
    expect(__internals.parseArgs(["--workspace-kill", "--as", "notes.txt"])).toMatchObject({ workspaceKill: "--as", files: ["notes.txt"], clientKind: undefined });
    expect(__internals.parseArgs(["--init-file", "--as", "notes.txt"])).toMatchObject({ initFile: "--as", files: ["notes.txt"], clientKind: undefined });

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

  test("CC5: on each command line, every option its usage text shows takes the next argument as a value or does not, and the reader of the flag reads it so", async () => {
    // A second reading, from another source. The reader of the flag is told which options take a value. The
    // usage text of each command line says the same thing its own way: an option, then one word that is not
    // an option. So, for every option a usage text shows: when it takes a value, a `--as` right after it is
    // that value and is not a flag; when it takes none, a `--as` right after it is a flag, and a wrong one
    // is refused. (An entry that names no option at all is not seen here.)
    const { AS_FLAG_ERROR } = await import("../../src/cli/kind-flag.ts");
    const usageOf = async (entry: string): Promise<string> => {
      const child = Bun.spawn([BUN, ...(entry === "tmax" ? ["src/main.ts"] : [entry]), "--help"], {
        cwd: REPO, stdout: "pipe", stderr: "ignore", env: { ...process.env, TMAX_SOCKET: standIn.socketPath },
      });
      const [text, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
      if (code !== 0) throw new Error(`${entry} --help ended with the code ${String(code)}`);
      return text;
    };
    const optionsOf = (usage: string): { option: string; value: boolean }[] => {
      const found = new Map<string, boolean>();
      for (const line of usage.split("\n")) {
        const match = /^ {2}(?:(-\w), )?(--[\w-]+|-\w)(?: ([^-\s]\S*))?(?: (--[\w-]+))?(?: {2,}|$)/.exec(line);
        if (!match) {
          // A line whose description follows after one space (`--capture-html Capture current frame ...`):
          // an option that takes no value. The word after the option runs on into a sentence.
          const bare = /^ {2}(?:(-\w), )?(--[\w-]+|-\w) \S+ \S/.exec(line);
          if (!bare) continue;
          for (const name of [bare[1], bare[2]]) if (name && name !== "--as") found.set(name, false);
          continue;
        }
        const [, short, option, value, beside] = match;
        if (option === "--as") continue;
        for (const name of [short, option]) if (name) found.set(name, value !== undefined);
        // A line that shows two options together (`--sweep --apply`): the second takes no value.
        if (beside) found.set(beside, false);
      }
      return [...found].map(([option, value]) => ({ option, value }));
    };
    /** Run a table of command lines, a few at a time. */
    const runTable = async (rows: { run: (args: string[]) => void; args: string[] }[]): Promise<void> => {
      for (let index = 0; index < rows.length; index += 6) {
        await Promise.all(rows.slice(index, index + 6).map((row) => row.run(row.args)));
      }
    };
    const standIn = await recordingServer();
    try {
      const commandLines = [
        // The launcher: a file after the options, so that a command that would open a window opens one and
        // ends by itself against the stand-in, and never the single-process editor.
        { entry: "tmax", run: (args: string[]) => runTmax(args, standIn.socketPath), tail: ["notes.txt"] },
        { entry: "bin/tmaxclient", run: (args: string[]) => runProgram("bin/tmaxclient", args, standIn.socketPath), tail: [] },
        { entry: "src/client/tui-client.ts", run: (args: string[]) => runProgram("src/client/tui-client.ts", args, standIn.socketPath), tail: [] },
      ];
      type Seen = { entry: string; option: string; stderr: string; code: number };
      const seenOf = async (value: boolean): Promise<Seen[]> => {
        const rows: { run: (args: string[]) => Promise<{ code: number; stderr: string }>; args: string[]; entry: string; option: string }[] = [];
        for (const { entry, run, tail } of commandLines) {
          for (const option of optionsOf(await usageOf(entry)).filter((option) => option.value === value)) {
            rows.push({ entry, option: option.option, run, args: value ? [option.option, "--as", ...tail] : [option.option, "--as", "dog"] });
          }
        }
        // More than a handful on each side: the reading of the usage texts found the options.
        expect(rows.length).toBeGreaterThan(value ? 20 : 40);
        const seen: Seen[] = [];
        await runTable(rows.map((row) => ({
          args: row.args,
          run: async (args) => {
            const result = await row.run(args);
            seen.push({ entry: row.entry, option: row.option, ...result });
          },
        })));
        return seen;
      };
      // An option that takes no value: `--as` after it is a flag, and a wrong one is refused before any request.
      const askedBefore = standIn.asked.length;
      for (const seen of await seenOf(false)) {
        expect([seen.entry, seen.option, seen.code, /--as requires 'human' or 'agent'/.test(seen.stderr)]).toEqual([seen.entry, seen.option, 1, true]);
      }
      expect(standIn.asked.length).toBe(askedBefore);
      // An option that takes a value: `--as` after it is that value, and the flag's error does not come.
      for (const seen of await seenOf(true)) {
        expect([seen.entry, seen.option, seen.code, seen.stderr.includes(AS_FLAG_ERROR)]).toEqual([seen.entry, seen.option, seen.code, false]);
      }
    } finally {
      await standIn.close();
    }
  }, 300_000);

  /** The twelve words that send `tmax` to a diagnostic command, and the five options of the launcher that take a value. */
  const DIAGNOSTICS = ["--messages", "--last-error", "--backtrace", "--diagnostics", "--status", "--ping", "--frames", "--clients", "--list-buffers", "--server-info", "--capture", "--capture-html"];
  const LAUNCHER_OPTIONS = ["-e", "-w", "--workspace", "--workspace-kill", "--init-file"];

  test("CC5: on a diagnostic route the client reads the command line of tmax with the options of both, so an --as that is a value stays a value", async () => {
    // The launcher hands a diagnostic route to the client command line as it is. There the flag is read with
    // the options of the two command lines: so an `--as` that is the value of an option of the launcher is
    // that value there too, and no declaration is made. The two options both command lines know are the
    // controls: they read them the same way already.
    const standIn = await recordingServer();
    try {
      const runLines = async (options: string[]): Promise<void> => {
        const rows = options.flatMap((option) => DIAGNOSTICS.map((diagnostic) => [option, "--as", "human", diagnostic]));
        expect(rows.length).toBe(options.length * DIAGNOSTICS.length);
        for (let index = 0; index < rows.length; index += 6) {
          await Promise.all(rows.slice(index, index + 6).map((args) => runTmax(args, standIn.socketPath)));
        }
      };
      // The three options only the launcher knows: before the piece the client read `--as human` as a flag
      // on each of these thirty-six lines, and said a human. Now each line sends its request, and none says a human.
      await runLines(["-e", "-w", "--init-file"]);
      expect(standIn.asked.length).toBeGreaterThanOrEqual(36);
      expect(standIn.asked.filter((request) => request.params.clientKind !== "agent")).toEqual([]);
      // The two options both command lines know are the controls: the client refuses a value that looks
      // like a flag for them, as it did before the piece, so no request is made; none says a human.
      standIn.asked.length = 0;
      await runLines(["--workspace", "--workspace-kill"]);
      expect(standIn.asked.filter((request) => request.params.clientKind !== "agent")).toEqual([]);

      // A declaration that stands as a flag is read, after the value: the last one wins, and a wrong one is refused.
      standIn.asked.length = 0;
      await runTmax(["--init-file", "--as", "human", "--as", "agent", "--ping"], standIn.socketPath);
      expect(standIn.asked.map((request) => [request.method, request.params.clientKind])).toEqual([["ping", "agent"]]);
      standIn.asked.length = 0;
      await runTmax(["--init-file", "--as", "human", "--as", "human", "--ping"], standIn.socketPath);
      expect(standIn.asked.map((request) => [request.method, request.params.clientKind])).toEqual([["ping", "human"]]);
      standIn.asked.length = 0;
      const wrong = await runTmax(["--init-file", "--as", "human", "--as", "dog", "--ping"], standIn.socketPath);
      expect([wrong.code, standIn.asked.length]).toEqual([1, 0]);
    } finally {
      await standIn.close();
    }
  }, 300_000);

  test("CC5: a diagnostic word does not choose the diagnostic route when it is the value of an option, or when it stands after --", async () => {
    // The route is chosen by the role of each argument, as the launcher reads the rest: a diagnostic word that
    // is the value of an option is that value, and a word after `--` is a file. The stand-in answers, so the
    // launcher goes on as it does with a daemon, and each command ends by itself.
    const standIn = await recordingServer();
    try {
      const methodsWith = (...methods: string[]) => standIn.asked.filter((request) => methods.includes(request.method)).map((request) => [request.method, request.params]);
      // (`-e` is not among these rows: the launcher would ask the daemon to evaluate the word, and the
      // client picks a diagnostic word out of its own command line by a rule it had before this piece.)

      // A workspace named by the word: the launcher does not run the diagnostic; it goes on to open a
      // window for that workspace, and the client refuses a name that looks like a flag, as it did before
      // this piece. (Before the fix these lines printed a status.)
      for (const option of ["-w", "--workspace"]) {
        standIn.asked.length = 0;
        const run = await runTmax([option, "--status", "notes.txt"], standIn.socketPath);
        expect([option, run.code, /--workspace requires a workspace name argument/.test(run.stderr), methodsWith("status").length]).toEqual([option, 1, true, 0]);
      }

      // A workspace to kill named by the word: the same refusal.
      standIn.asked.length = 0;
      const kill = await runTmax(["--workspace-kill", "--status"], standIn.socketPath);
      expect([kill.code, /--workspace-kill requires a workspace name argument/.test(kill.stderr), methodsWith("status", "workspace-kill").length]).toEqual([1, true, 0]);

      // An init file named by the word, and a file to open.
      standIn.asked.length = 0;
      await runTmax(["--init-file", "--status", "notes.txt"], standIn.socketPath);
      expect([methodsWith("connect-frame").length, methodsWith("status").length]).toEqual([1, 0]);

      // After `--` the word is a file: the launcher opens the files and a window, and no ping is sent as a
      // diagnostic. (A file comes before the `--`: the runtime takes a `--` to itself when it is the first
      // argument of a script.)
      standIn.asked.length = 0;
      await runTmax(["notes.txt", "--", "--ping"], standIn.socketPath);
      const opened = standIn.asked.filter((request) => request.method === "open").map((request) => request.params.filepath);
      expect([methodsWith("connect-frame").length, opened]).toEqual([1, ["notes.txt"]]);
    } finally {
      await standIn.close();
    }
  }, 240_000);

  test("CC5: help does not come before the flag: a wrong --as stops the command with the code 1, help included", async () => {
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

describe("T1: the daemon stores the mark on the frame (CC1)", () => {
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

  test("CC1: human when the connection says so", async () => {
    expect(await markOfConnect({ clientKind: "human" })).toBe("human");
  });

  test("CC1: agent when the connection declares nothing", async () => {
    expect(await markOfConnect({})).toBe("agent");
  });

  test("CC1: agent when the connection declares a value that is neither", async () => {
    expect(await markOfConnect({ clientKind: "dog" })).toBe("agent");
    expect(await markOfConnect({ clientKind: "HUMAN" })).toBe("agent");
    expect(await markOfConnect({ clientKind: 1 })).toBe("agent");
  });

  test("CC1: a frame made by code that declares nothing has the mark agent", () => {
    const id = server.createFrame("sched-plain");
    const frame = (server as unknown as { frames: Map<string, Frame> }).frames.get(id);
    expect(frame?.clientKind).toBe("agent");
  });
});

// ── the single-process editor: no daemon ───────────────────────────────────

/**
 * Start the real entry with the given arguments in a private folder where there are the given files, with no
 * daemon (nothing listens on the socket of the run): the launcher hands over to the single-process editor.
 * Ask the editor, over its own socket, what it has open; then end the editor. The editor leads a process
 * family of its own, so it is ended whole, whatever happens.
 */
const askTheEmbeddedEditor = async (args: string[], files: Record<string, string>): Promise<unknown> => {
  const folder = mkdtempSync(join(tmpdir(), "sched-embedded-"));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);
  const socketPath = testSocketPath("sched-embedded");
  const editor = Bun.spawn([BUN, join(REPO, "src/main.ts"), "--dev", ...args], {
    cwd: folder, stdin: "ignore", stdout: "ignore", stderr: "pipe", detached: true,
    env: { ...process.env, TMAX_SOCKET: socketPath },
  });
  const ended = new Promise<unknown>((resolve) => { editor.exited.then(resolve, resolve); });
  try {
    const question = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eval", params: { code: "(list (buffer-name) (buffer-filename) (buffer-text))" } }) + "\n";
    const ask = (): Promise<unknown> => new Promise((resolve) => {
      const connection = createConnection(socketPath, () => connection.write(question));
      let text = "";
      connection.on("data", (chunk) => {
        text += chunk.toString();
        const line = text.split("\n").find((candidate) => candidate.includes('"id":1,'));
        if (line === undefined) return;
        connection.destroy();
        resolve(JSON.parse(line).result);
      });
      connection.on("error", () => resolve(undefined));
      setTimeout(() => { connection.destroy(); resolve(undefined); }, 3_000);
    });
    const started = Date.now();
    while (Date.now() - started < 60_000) {
      if (existsSync(socketPath)) {
        // The socket is there a moment before the editor answers its first request.
        await new Promise((resolve) => setTimeout(resolve, 1_200));
        const answer = await ask();
        if (answer !== undefined) return answer;
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    throw new Error(`the single-process editor did not answer in 60 seconds (tmax ${args.join(" ")})`);
  } finally {
    if (editor.pid !== undefined) {
      try { process.kill(-editor.pid, "SIGTERM"); } catch { /* the family is gone already */ }
    }
    await ended;
    rmSync(folder, { recursive: true, force: true });
  }
};

describe("T1: the single-process editor opens the files the launcher read (CC5)", () => {
  test("CC5: with no daemon, what the flag took is not a file; the files are taken by their position", async () => {
    const files = { "notes.txt": "the note\n", "human": "the file whose name is a kind\n" };
    // The flag and its value are not files.
    expect(await askTheEmbeddedEditor(["--as", "human", "notes.txt"], files)).toEqual(["notes.txt", "notes.txt", "the note\n"]);
    expect(await askTheEmbeddedEditor(["--as", "agent", "notes.txt"], files)).toEqual(["notes.txt", "notes.txt", "the note\n"]);
    // The last of two declarations wins, and both took their value.
    expect(await askTheEmbeddedEditor(["--as", "human", "--as", "agent", "notes.txt"], files)).toEqual(["notes.txt", "notes.txt", "the note\n"]);
    // A declaration and no file: the scratch buffer.
    expect((await askTheEmbeddedEditor(["--as", "human"], files) as unknown[]).slice(0, 2)).toEqual(["*scratch*", null]);
    // A file that has the name of a kind is a file, by its position.
    expect(await askTheEmbeddedEditor(["--as", "human", "human"], files)).toEqual(["human", "human", "the file whose name is a kind\n"]);
    expect(await askTheEmbeddedEditor(["human", "notes.txt"], files)).toEqual(["human", "human", "the file whose name is a kind\n"]);
  }, 300_000);
});
