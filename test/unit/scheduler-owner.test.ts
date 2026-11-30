import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createStartedEditor } from "../helpers/editor-fixture.ts";
import { connectWithTimeout, forceShutdown, testSocketPath } from "../fixtures/server-test-helpers.ts";
import { entryOfCleanup, entryOfHandshake, entryOfRequest, REQUEST_CLASS } from "../../src/editor/runtime/scheduler.ts";
import type { EntryParams } from "../../src/editor/runtime/scheduler.ts";
import { isRpcMethod, SYNC_POLICY } from "../../src/server/rpc/router.ts";
import { currentScope, runInScope } from "../../src/tlisp/evaluation-scope.ts";
import type { EvaluationOrigin } from "../../src/tlisp/evaluation-scope.ts";
import type { ServerContext } from "../../src/server/rpc/handlers/context.ts";
import { TmaxServer } from "../../src/server/server.ts";
import type { Frame } from "../../src/core/contracts/workspace.ts";
import type { FrameTarget } from "../../src/server/rpc/types.ts";

/**
 * SPEC-DBG-SCHEDULER-S1-OWNER: T1 of the scheduler design, part 7.
 * The table of the 25 methods, and of the two entries that are not methods:
 * each has one owner, one class and one entry identity. Step 1 also stores the
 * mark of a human or an agent on the frame (decision 17).
 */

const SERVER_TIMEOUT = 60_000;

// ── the tables, written here by hand from the design (part 3.4) ───────────

const EDITOR_METHODS = ["keypress", "eval", "command", "query", "insert", "open", "save-file"];
const WORKSPACE_METHODS = [
  "workspace-list", "workspace-new", "workspace-switch", "workspace-save",
  "workspace-kill", "workspace-rename", "workspace-load", "workspace-move-window",
];
const PUBLISHED_METHODS = ["render-state", "capture", "status", "frames", "clients", "client-event"];
const NO_EDITOR_METHODS = ["ping", "server-identity", "shutdown", "confirmation/mediate"];
const ALL_METHODS = [...EDITOR_METHODS, ...WORKSPACE_METHODS, ...PUBLISHED_METHODS, ...NO_EDITOR_METHODS];

/** The 27 entries: the 25 methods and the two that are not methods. */
type Expected = { owner: string; cls: string; origin: string; method: string; queuedBy: string };

const entry = (method: string, params: Record<string, unknown> | undefined, facts: Partial<Facts> = {}) =>
  entryOfRequest(method, params, { frames: new Map<string, Frame>(FRAMES), activeFrameId: "B", activeWorkspaceId: "ws-b", ...facts });

/** Two frames in two workspaces, each with the mark its connection declared. */
const FRAMES: [string, Frame][] = [
  ["A", { id: "A", workspaceId: "ws-a", clientKind: "human" } as unknown as Frame],
  ["B", { id: "B", workspaceId: "ws-b", clientKind: "agent" } as unknown as Frame],
];
type Facts = { frames: Map<string, Frame>; activeFrameId: string | null; activeWorkspaceId: string; connectionFrameId?: string | null };

/** The entry as five short strings, so that a wrong one reads at once. A request that got no entry fails the test. */
const shape = (value: ReturnType<typeof entryOfRequest>): Expected => {
  if (value === undefined) throw new Error("the request got no entry");
  return {
  owner: value.owner.kind === "frame" ? `frame ${value.owner.frameId} in ${value.owner.workspaceId}` : `workspace ${value.owner.workspaceId}`,
  cls: value.entryClass,
  origin: value.identity.origin,
  method: value.identity.method,
  queuedBy: value.queuedBy,
  };
};

// ── CC1, CC2: the table of the 25 methods ─────────────────────────────────

describe("T1: the table of the 25 methods", () => {
  const sorted = (names: string[]): string[] => [...names].sort();

  test("CC1: the table covers exactly the methods the router knows: no method without a class, no name the router does not know", () => {
    expect(Object.keys(REQUEST_CLASS)).toHaveLength(25);
    expect(sorted(Object.keys(REQUEST_CLASS))).toEqual(sorted(ALL_METHODS));
    expect(sorted(Object.keys(SYNC_POLICY))).toEqual(sorted(ALL_METHODS));
    for (const method of ALL_METHODS) expect(isRpcMethod(method)).toBe(true);
  });

  test("CC1: a method the router does not know gets no entry, and a name from the prototype of an object is not a method", () => {
    const facts = { frames: new Map<string, Frame>(), activeFrameId: null, activeWorkspaceId: "ws" };
    expect(entryOfRequest("no-such-method", {}, facts)).toBeUndefined();
    expect(entryOfRequest("toString", {}, facts)).toBeUndefined();
    expect(entryOfRequest("constructor", {}, facts)).toBeUndefined();
    expect(entryOfRequest("__proto__", {}, facts)).toBeUndefined();
    expect(entryOfRequest("", {}, facts)).toBeUndefined();
    // A method of the table is placed even when the daemon has no frame.
    expect(shape(entryOfRequest("ping", {}, facts)).owner).toBe("workspace ws");
  });

  test("CC1: the four classes hold 7, 8, 6 and 4 methods, the ones the design names", () => {
    const ofClass = (cls: string): string[] => sorted(ALL_METHODS.filter((method) => REQUEST_CLASS[method] === cls));
    expect(ofClass("editor")).toEqual(sorted(EDITOR_METHODS));
    expect(ofClass("workspace")).toEqual(sorted(WORKSPACE_METHODS));
    expect(ofClass("published")).toEqual(sorted(PUBLISHED_METHODS));
    expect(ofClass("none")).toEqual(sorted(NO_EDITOR_METHODS));
    expect(new Set(Object.values(REQUEST_CLASS))).toEqual(new Set(["editor", "workspace", "published", "none"]));
  });

  test("CC2: keypress is a command, eval is an eval, and the other 23 are rpc with the name of the method", () => {
    expect(shape(entry("keypress", { key: "x" })).origin).toBe("command");
    expect(shape(entry("eval", { code: "(+ 1 2)" })).origin).toBe("eval");
    for (const method of ALL_METHODS.filter((name) => name !== "keypress" && name !== "eval")) {
      const identity = shape(entry(method, {}));
      expect([identity.origin, identity.method]).toEqual(["rpc", method]);
    }
    // The method `command` keeps the name of the method, not of its sub-command.
    expect(shape(entry("command", { command: "kill-buffer" })).method).toBe("command");
  });
});

// ── CC3: the owner ────────────────────────────────────────────────────────

describe("T1: the owner of a request", () => {
  test("CC3: a request that names a frame the daemon knows is owned by that frame and its workspace", () => {
    expect(shape(entry("eval", { code: "1", frameId: "A" }))).toEqual(
      { owner: "frame A in ws-a", cls: "editor", origin: "eval", method: "eval", queuedBy: "agent" },
    );
    expect(shape(entry("render-state", { frameId: "A" })).owner).toBe("frame A in ws-a");
    expect(shape(entry("ping", {})).owner).toBe("frame B in ws-b");
  });

  test("CC3: a request that names no frame goes to the frame that is active", () => {
    expect(shape(entry("eval", { code: "1" })).owner).toBe("frame B in ws-b");
    expect(shape(entry("capture", undefined)).owner).toBe("frame B in ws-b");
  });

  test("CC3: a request that names another workspace than the one of its frame is owned by that workspace, with no frame", () => {
    expect(shape(entry("eval", { code: "1", frameId: "A", workspaceId: "ws-b" }))).toEqual(
      { owner: "workspace ws-b", cls: "editor", origin: "eval", method: "eval", queuedBy: "agent" },
    );
    // The frame that is active, when the request names no frame.
    expect(shape(entry("keypress", { key: "x", workspaceId: "ws-a" })).owner).toBe("workspace ws-a");
    // The same workspace as the frame is no override.
    expect(shape(entry("keypress", { key: "x", frameId: "A", workspaceId: "ws-a" })).owner).toBe("frame A in ws-a");
    // An empty name is no name.
    expect(shape(entry("keypress", { key: "x", frameId: "A", workspaceId: "" })).owner).toBe("frame A in ws-a");
  });

  test("CC3: a request for which no frame is found is owned by the workspace it names, or the active one", () => {
    const none = { activeFrameId: null };
    expect(shape(entry("eval", { code: "1" }, none)).owner).toBe("workspace ws-b");
    expect(shape(entry("eval", { code: "1", workspaceId: "ws-a" }, none)).owner).toBe("workspace ws-a");
  });

  test("CC3: a frame that is named and not known is no frame: the owner is the active workspace", () => {
    const gone = shape(entryOfRequest("eval", { code: "1", frameId: "gone" }, {
      frames: new Map<string, Frame>(FRAMES), activeFrameId: "B", activeWorkspaceId: "ws-b",
    }));
    expect(gone.owner).toBe("workspace ws-b");
  });

  test("who queued it: what the request says, else the frame of its connection, else an agent", () => {
    // The frame of the connection says human.
    expect(shape(entry("keypress", { key: "x" }, { connectionFrameId: "A" })).queuedBy).toBe("human");
    expect(shape(entry("keypress", { key: "x" }, { connectionFrameId: "B" })).queuedBy).toBe("agent");
    // A connection without a frame declares nothing.
    expect(shape(entry("eval", { code: "1" }, { connectionFrameId: null })).queuedBy).toBe("agent");
    expect(shape(entry("eval", { code: "1" })).queuedBy).toBe("agent");
    // The request itself says it, over the frame of its connection.
    expect(shape(entry("keypress", { key: "x", clientKind: "human" }, { connectionFrameId: "B" })).queuedBy).toBe("human");
    expect(shape(entry("keypress", { key: "x", clientKind: "agent" }, { connectionFrameId: "A" })).queuedBy).toBe("agent");
    // A value that is neither declares nothing.
    expect(shape(entry("keypress", { key: "x", clientKind: "dog" }, { connectionFrameId: "A" })).queuedBy).toBe("human");
    expect(shape(entry("keypress", { key: "x", clientKind: "HUMAN" })).queuedBy).toBe("agent");
    expect(shape(entry("keypress", { key: "x", clientKind: null })).queuedBy).toBe("agent");
  });
});

// ── CC4: the frame the handlers resolve today ─────────────────────────────

describe("T1: the frame of the function is the frame the handlers resolve today", () => {
  let server: TmaxServer;

  beforeAll(async () => {
    const editor = await createStartedEditor("");
    server = new TmaxServer(testSocketPath("sched-owner-parity"), true, editor, undefined, true);
  }, SERVER_TIMEOUT);

  afterAll(async () => {
    await forceShutdown(server);
  }, SERVER_TIMEOUT);

  test("CC4: for a named frame, the active frame, a frame that is not known, no frame and no parameters", () => {
    const a = server.createFrame("sched-a");
    const b = server.createFrame("sched-b");
    // The frame made last is the active one.
    // The handlers take the typed parameters (their type says no `undefined`; the code reads one).
    const resolve = (server as unknown as { serverContext: () => ServerContext }).serverContext().resolveFrameOptional as (
      params: FrameTarget | undefined,
    ) => Frame | undefined;
    const frames = (server as unknown as { frames: Map<string, Frame> }).frames;
    const active = (server as unknown as { activeFrameId: string | null }).activeFrameId;
    const facts = { frames, activeFrameId: active, activeWorkspaceId: "default" };
    expect(active).toBe(b);

    // The handlers take the typed parameters; the function takes them as they came.
    const cases: FrameTarget[] = [{ frameId: a }, { frameId: b }, { frameId: "not-known" }, {}];
    for (const params of [...cases, undefined]) {
      const ofHandlers = resolve(params)?.id;
      const ofFunction = entryOfRequest("eval", params as EntryParams | undefined, facts)?.owner;
      if (ofFunction === undefined) throw new Error("eval got no entry");
      expect(ofFunction.kind === "frame" ? ofFunction.frameId : undefined).toBe(ofHandlers);
    }
    // What each case resolves to, so that the loop above is not empty of meaning.
    expect(resolve({ frameId: a })?.id).toBe(a);
    expect(resolve({})?.id).toBe(b);
    expect(resolve({ frameId: "not-known" })).toBeUndefined();
    expect(resolve(undefined)?.id).toBe(b);
  });
});

// ── CC5: the two entries that are not methods ─────────────────────────────

describe("T1: the handshake and the cleanup", () => {
  test("CC5: the handshake is a job of the workspace it asks for, with no frame", () => {
    expect(entryOfHandshake("ws-a", { clientType: "tui", clientKind: "human" })).toEqual({
      owner: { kind: "workspace", workspaceId: "ws-a" },
      entryClass: "workspace",
      identity: { origin: "rpc", method: "connect-frame" },
      queuedBy: "human",
    });
    // A connection that declares nothing counts as an agent.
    expect(entryOfHandshake("ws-a", {}).queuedBy).toBe("agent");
    expect(entryOfHandshake("ws-a", undefined).queuedBy).toBe("agent");
    expect(entryOfHandshake("ws-a", { clientKind: "robot" }).queuedBy).toBe("agent");
  });

  test("CC5: the cleanup of a connection is a job of the frame that goes away", () => {
    expect(entryOfCleanup({ id: "A", workspaceId: "ws-a", clientKind: "human" } as unknown as Frame, "ws-b")).toEqual({
      owner: { kind: "frame", frameId: "A", workspaceId: "ws-a", clientKind: "human" },
      entryClass: "workspace",
      identity: { origin: "rpc", method: "disconnect" },
      queuedBy: "human",
    });
    // A frame without a workspace is in the one that is active; an agent stays an agent.
    expect(entryOfCleanup({ id: "B", clientKind: "agent" } as unknown as Frame, "ws-b")).toEqual({
      owner: { kind: "frame", frameId: "B", workspaceId: "ws-b", clientKind: "agent" },
      entryClass: "workspace",
      identity: { origin: "rpc", method: "disconnect" },
      queuedBy: "agent",
    });
  });

  test("CC5: neither is a method the router knows, so there are 27 entries and 25 methods", () => {
    expect(isRpcMethod("connect-frame")).toBe(false);
    expect(isRpcMethod("disconnect")).toBe(false);
    expect(REQUEST_CLASS["connect-frame"]).toBeUndefined();
    expect(REQUEST_CLASS["disconnect"]).toBeUndefined();
    expect(Object.keys(REQUEST_CLASS)).toHaveLength(25);
  });
});

// ── CC6: the scope ────────────────────────────────────────────────────────

describe("T1: the evaluation scope", () => {
  test("CC6: the scope carries the origin rpc and the name of the method, also after an await", async () => {
    const scope = { origin: "rpc" as const, method: "open", owner: "A" };
    const seen: unknown[] = [];
    await runInScope(scope, async () => {
      seen.push(currentScope());
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 5));
      seen.push(currentScope());
    });
    expect(seen).toEqual([scope, scope]);
    expect(currentScope()).toBeUndefined();
    // The three origins the scope had are still ones it takes, and `rpc` is the fourth.
    const origins: EvaluationOrigin[] = ["command", "eval", "callback", "rpc"];
    for (const origin of origins) {
      const seenOrigin = runInScope({ origin }, () => currentScope()?.origin);
      expect(seenOrigin).toBe(origin);
    }
    // A scope without a method, as the key press and the eval request make one today.
    expect(runInScope({ origin: "command", owner: "A" }, () => currentScope())).toEqual({ origin: "command", owner: "A" });
  });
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
