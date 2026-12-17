import { describe, expect, test, beforeEach, afterAll } from "bun:test";
import { createServer, type Socket } from "net";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { NOT_PRIVATE_FLAG, PRIVATE_WAY } from "../../src/cli/daemon-call-guard.ts";
import { DefaultSocketStandIn } from "../helpers/default-socket-standin.ts";

// #220 (RFC-027 §D5 L2) — the GENERIC MCP-stdio→daemon confirmation bridge.
// Hermetic: a fake daemon Unix socket plays the daemon's side of
// confirmation/mediate (including the DEFERRED response — the whole point
// of the bridge); the shim is spawned as a real subprocess.

const EOL = "\n";
let dir = "";
const procs: Array<{ kill: () => void; stdin: { write: (s: string) => void; end: () => void } }> = [];
type ProcHandle = { kill: () => void; stdin: { write: (s: string) => void; end: () => void } };
const servers: Array<{ close: () => void }> = [];

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mcp-shim-"));
});

afterAll(() => {
  for (const p of procs) { try { p.kill(); } catch { /* already gone */ } }
  for (const s of servers) { try { s.close(); } catch { /* already closed */ } }
  rmSync(dir, { recursive: true, force: true });
});

interface FakeDaemon {
  socketPath: string;
  /** Requests received so far (parsed). */
  requests: Array<{ id: number; method: string; params: Record<string, unknown> }>;
  /** Answer the latest mediate request. */
  respond: (body: { result?: unknown; error?: unknown }) => void;
  /** Kill peer AND listener — a genuinely dead daemon (ECONNREFUSED). */
  close: () => void;
}

/** A fake daemon. It listens on `at` when a row names the socket (the stand-in of the default socket); else on a private socket of its own. */
function fakeDaemon(script: (daemon: FakeDaemon, req: { id: number; method: string; params: Record<string, unknown> }, sock: Socket) => void, at?: string): Promise<FakeDaemon> {
  return new Promise((resolve) => {
    const socketPath = at ?? join(dir, `daemon-${Math.floor(performance.now() * 1000)}.sock`);
    const daemon: FakeDaemon = {
      socketPath,
      requests: [],
      respond: () => { /* replaced below once a peer exists */ },
      // Default (no peer yet): still kill the LISTENER — a "dead daemon"
      // must refuse connections, not park them forever (test-harness bug
      // the dead-socket case caught).
      close: () => { server.close(); },
    };
    let buffer = "";
    const server = createServer((sock) => {
      daemon.respond = (body) => {
        sock.write(JSON.stringify({ jsonrpc: "2.0", id: daemon.requests[daemon.requests.length - 1]!.id, ...body }) + EOL);
      };
      const killPeer = () => sock.destroy();
      const prevClose = daemon.close;
      daemon.close = () => { prevClose(); killPeer(); };
      sock.on("data", (chunk) => {
        buffer += chunk.toString("utf8");
        let eol: number;
        while ((eol = buffer.indexOf(EOL)) !== -1) {
          const line = buffer.slice(0, eol);
          buffer = buffer.slice(eol + 1);
          if (!line.trim()) continue;
          const req = JSON.parse(line) as { id: number; method: string; params: Record<string, unknown> };
          daemon.requests.push(req);
          script(daemon, req, sock);
        }
      });
    });
    servers.push(server);
    server.listen(socketPath, () => resolve(daemon));
  });
}

/** Poll until fn() returns truthy or the deadline passes (then return the
 * last value — the caller's expect reports it). */
async function waitFor<T>(fn: () => T, ms: number): Promise<T> {
  const deadline = Date.now() + ms;
  let last = fn();
  while (!last && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 100));
    last = fn();
  }
  return last;
}

interface ShimProc {
  send: (obj: unknown) => void;
  /** Resolves with the next stdout JSON-RPC response. */
  next: () => Promise<{ id: number | string; result?: Record<string, unknown>; error?: { message: string } }>;
  kill: () => void;
}

/** A private HOME for a bridge of this file, under the row's private folder. */
const ownHomeOf = (row: string): string => {
  const home = join(row, "shim-home");
  mkdirSync(home, { recursive: true });
  return home;
};

/** How a row starts the bridge: with the flag unless it says not to (the daemon writes `--not-private` in the config it gives its CLI: #505), and with a PRIVATE environment (a private HOME and TMPDIR of the row, and the socket the row names) unless the row gives one. */
interface ShimOptions {
  readonly flag?: boolean;
  readonly env?: Record<string, string>;
}

function spawnShim(source: string, token: string, socketPath: string | undefined, options: ShimOptions = {}): ShimProc {
  const args = ["bin/tmax-mcp-confirmation.ts", ...(options.flag === false ? [] : [NOT_PRIVATE_FLAG]), source, token, ...(socketPath === undefined ? [] : [socketPath])];
  const proc = Bun.spawn(["bun", ...args], {
    stdin: "pipe",
    stdout: "pipe",
    stderr: "ignore",
    // Round 5, F-86: no child of this file inherits the environment of the account. A row that
    // gives no environment gives the bridge a private HOME and TMPDIR, and the socket it names.
    env: options.env ?? { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: ownHomeOf(dir), TMPDIR: dir, ...(socketPath === undefined ? {} : { TMAX_SOCKET: socketPath }) },
  });
  procs.push({ kill: () => proc.kill(), stdin: proc.stdin as unknown as ProcHandle["stdin"] });
  let outBuffer = "";
  const waiters: Array<(msg: { id: number | string; result?: Record<string, unknown>; error?: { message: string } }) => void> = [];
  const pump = async (): Promise<void> => {
    const reader = proc.stdout.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      outBuffer += decoder.decode(value);
      let eol: number;
      while ((eol = outBuffer.indexOf(EOL)) !== -1) {
        const line = outBuffer.slice(0, eol);
        outBuffer = outBuffer.slice(eol + 1);
        if (!line.trim()) continue;
        const msg = JSON.parse(line) as { id: number | string; result?: Record<string, unknown>; error?: { message: string } };
        waiters.shift()?.(msg);
      }
    }
  };
  void pump();
  return {
    send: (obj) => proc.stdin.write(JSON.stringify(obj) + EOL),
    next: () => new Promise((resolve) => waiters.push(resolve)),
    kill: () => proc.kill(),
  };
}

describe("#220 MCP bridge — MCP handshake surface", () => {
  test("initialize + tools/list: one generic permission tool", async () => {
    const daemon = await fakeDaemon(() => { /* no mediate expected */ });
    const shim = spawnShim("fikra", "tok-abc", daemon.socketPath);
    shim.send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } });
    const init = await shim.next();
    expect((init.result as { serverInfo?: { name?: string } }).serverInfo?.name).toBe("tmax-confirmation");
    shim.send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    const list = await shim.next();
    const tools = (list.result as { tools?: Array<{ name: string; inputSchema: object }> }).tools!;
    expect(tools).toHaveLength(1);
    expect(tools[0]!.name).toBe("permission");
    expect(tools[0]!.inputSchema).toBeTruthy();
    shim.kill();
  });

  test("unknown method → JSON-RPC error; notifications ignored", async () => {
    const daemon = await fakeDaemon(() => { /* unused */ });
    const shim = spawnShim("fikra", "tok-abc", daemon.socketPath);
    shim.send({ jsonrpc: "2.0", method: "notifications/initialized" }); // no id → ignored
    shim.send({ jsonrpc: "2.0", id: 7, method: "prompts/list" });
    const err = await shim.next();
    expect(err.error?.message).toContain("Method not found");
    shim.kill();
  });
});

describe("#220 MCP bridge — the deferred mediate round trip", () => {
  test("tools/call → daemon confirmation/mediate (argv token, verbatim detail); deferred allow → tool result", async () => {
    const daemon = await fakeDaemon(() => { /* parked: the test answers */ });
    const shim = spawnShim("fikra", "one-time-token", daemon.socketPath);
    shim.send({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    await shim.next();
    shim.send({
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name: "permission", arguments: { tool_name: "write-file", input: { path: "src/x.ts", content: "x" } } },
    });
    // The daemon sees the mediate with the shim's argv source+token and the
    // verbatim action payload. POLL (SPEC-217 load lesson): under a full
    // parallel suite the shim subprocess can take seconds to boot+connect —
    // a fixed sleep races.
    const mediate = await waitFor(
      () => daemon.requests.find((req) => req.method === "confirmation/mediate"), 8000);
    expect(mediate).toBeTruthy();
    expect(mediate!.params.source).toBe("fikra");
    expect(mediate!.params.token).toBe("one-time-token");
    expect(mediate!.params.kind).toBe("write-file");
    expect(String(mediate!.params.detail)).toContain("src/x.ts");
    // Nothing answered yet — no tool result.
    // Answer allow → the shim's tool result carries the decision.
    daemon.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    const result = await shim.next();
    const content = (result.result as { content?: Array<{ type: string; text: string }> }).content!;
    // Round-38: claude 2.1.329's --permission-prompt-tool contract — the
    // tool result must BE {behavior:'allow'} / {behavior:'deny',message}.
    expect(JSON.parse(content[0]!.text)).toEqual({ behavior: "allow", updatedInput: { path: "src/x.ts", content: "x" } });
    expect((result.result as { isError?: boolean }).isError).toBeUndefined();
    shim.kill();
  });

  test("reject decision maps to an isError tool result; daemon error rejects too", async () => {
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") {
        // First mediate (reject path) — answer immediately.
        d.respond({ result: { decision: "reject", scope: "s" } });
      }
    });
    const shim = spawnShim("fikra", "t2", daemon.socketPath);
    shim.send({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    await shim.next();
    shim.send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "permission", arguments: { tool_name: "bash", input: { cmd: "rm -rf /" } } } });
    const rejected = await shim.next();
    expect(JSON.parse((rejected.result as { content?: Array<{ text: string }> }).content![0]!.text)).toEqual({ behavior: "deny", message: expect.stringContaining("rejected") });
    shim.kill();
  });

  test("dead daemon socket → isError tool result, never a hang", async () => {
    const daemon = await fakeDaemon(() => { /* never answers; we kill it */ });
    const shim = spawnShim("fikra", "t3", daemon.socketPath);
    daemon.close(); // the daemon side of the socket dies mid-mediate
    shim.send({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    await shim.next();
    shim.send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "permission", arguments: { tool_name: "bash", input: {} } } });
    const result = await shim.next();
    expect((result.result as { isError?: boolean }).isError).toBe(true);
    expect((result.result as { content?: Array<{ text: string }> }).content![0]!.text).toContain("bridge error");
    shim.kill();
  });
});

// #505 — the bridge is one of the four commands that come under the guard of the daemon calls
// (#502): refused without the three private settings, admitted by them or by `--not-private`.
// And it dials THE DAEMON'S SOCKET (the user, 2026-12-17: "The daemon's socket"): the third
// argument of its command line, else the `TMAX_SOCKET` the daemon hands its children, else the
// default socket. Nothing real is used: the default socket is the stand-in of a uid that has no
// account, and every child gets a private HOME and TMPDIR built here.
describe("#505: the confirmation bridge under the guard", () => {
  /** A private HOME and TMPDIR for a bridge of this row (so that nothing reads a startup file of the account). */
  const privateFolders = (): { home: string; tmp: string } => {
    const home = join(dir, "bridge-home");
    mkdirSync(home, { recursive: true });
    return { home, tmp: dir };
  };
  /** Asks the bridge for a permission and returns the promise of the tool result. The waiter of
   *  the result is registered BEFORE the question is sent: the fake daemon answers at once, and
   *  the helper gives a message to the waiter that is there when it arrives. */
  const askPermission = (shim: ShimProc): Promise<{ id: number | string; result?: Record<string, unknown>; error?: { message: string } }> => {
    shim.send({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
    void shim.next();
    const answer = shim.next();
    shim.send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "permission", arguments: { tool_name: "write-file", input: { path: "src/x.ts" } } } });
    return answer;
  };

  test("C-4: a bridge with no flag and no TMAX_SOCKET (its HOME and TMPDIR are private folders of the row) is refused before it dials anything: exit 1, each setting named by its own line, and a listener on the default socket sees no connection", async () => {
    const standIn = DefaultSocketStandIn.reserve();
    const folders = privateFolders();
    // A listener ON the stand-in socket (the default socket): a bridge that dialed it would be
    // connected here, and the folder-witness could not tell. It records and answers nothing.
    let connections = 0;
    const listener = createServer((peer) => { connections += 1; peer.destroy(); });
    await new Promise<void>((resolve) => listener.listen(standIn.socket, () => resolve()));
    try {
      // Round 7 (F-124): the request is written to a stdin that stays open.
      const ended = await bridgeEnds(["fikra", "a-token"], { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, ...standIn.env() });
      expect(ended).toMatchObject(REFUSED);
      const said = ended.stderr;
      expect(said).toContain("tmax-mcp-confirmation: refused");
      // The recovery is the BRIDGE's (round 3, F-35): it names this program and its consent, not
      // the private way of a launcher call.
      expect(said).toContain("fikra-claude-write-mcp-config");
      expect(said).not.toContain(PRIVATE_WAY);
      expect(said).toContain(NOT_PRIVATE_FLAG);
      // Each setting is named by its own line, in the order of the guard (a substring of one
      // cannot stand for the others). The environment names no HOME problem here (the HOME of
      // the row is a private folder of the row): TMAX_SOCKET alone is named.
      const named = [...said.matchAll(/^ {2}(TMAX_SOCKET|HOME|TMPDIR) /gm)].map((m) => m[1]);
      expect(named).toEqual(["TMAX_SOCKET"]);
      // A listener was on the default socket: nothing dialed it.
      expect(connections).toBe(0);
    } finally {
      listener.close();
      standIn.release();
    }
  }, 30_000);

  test("C-4: with the three private settings and no third argument, the bridge dials the TMAX_SOCKET of the daemon that wrote its config", async () => {
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    const folders = privateFolders();
    // The stand-in of the default socket is in the environment: on a tree where the bridge
    // dials the default socket, it must never be the socket of the user.
    const standIn = DefaultSocketStandIn.reserve();
    let shim: ShimProc | undefined;
    try {
      // No flag: the call is admitted by its settings alone, and names its daemon by TMAX_SOCKET only.
      shim = spawnShim("fikra", "tok-505", undefined, { flag: false, env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, TMAX_SOCKET: daemon.socketPath, ...standIn.env() } });
      const answer = askPermission(shim);
      const mediate = await waitFor(() => daemon.requests.find((req) => req.method === "confirmation/mediate"), 8000);
      expect(mediate).toBeTruthy();
      expect(mediate!.params.token).toBe("tok-505");
      const result = await answer;
      expect(JSON.parse((result.result as { content: Array<{ text: string }> }).content[0]!.text)).toEqual(expect.objectContaining({ behavior: "allow" }));
    } finally {
      shim?.kill();
      standIn.release();
    }
  }, 30_000);

  test("C-4: the data of the bridge is opaque: a source, a token or a third argument is never read as an option of a client", async () => {
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    const folders = privateFolders();
    const standIn = DefaultSocketStandIn.reserve();
    let shim: ShimProc | undefined;
    try {
      // The SOURCE looks like an option, a verb, or a short spelling: it is data. The daemon of
      // TMAX_SOCKET receives it verbatim (the stand-in of the default socket is in the
      // environment: what is dialed is TMAX_SOCKET, never the default socket).
      for (const source of ["--socket", "-s", "--apply", `--socket ${standIn.socket}`]) {
        shim = spawnShim(source, "tok-505", undefined, { flag: false, env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, TMAX_SOCKET: daemon.socketPath, ...standIn.env() } });
        const answer = askPermission(shim);
        const mediate = await waitFor(() => daemon.requests.find((req) => req.method === "confirmation/mediate" && String((req.params as { token?: string }).token) === "tok-505"), 8000);
        expect(mediate).toBeTruthy();
        expect(mediate!.params.source).toBe(source);
        const result = await answer;
        expect(result.error).toBeUndefined();
        shim.kill();
        shim = undefined;
        daemon.requests.length = 0;
      }
    } finally {
      shim?.kill();
      standIn.release();
    }
  }, 40_000);

  test("C-4: a third argument names the daemon and wins over TMAX_SOCKET", async () => {
    const named = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    const other = await fakeDaemon(() => { /* must not be reached */ });
    const folders = privateFolders();
    const standIn = DefaultSocketStandIn.reserve();
    let shim: ShimProc | undefined;
    try {
      // The third argument WINS over TMAX_SOCKET: the daemon named by the argument is asked, the
      // daemon named by the environment is not (both are real listeners; a bridge that preferred
      // the environment would reach `other` and `named` would see nothing).
      shim = spawnShim("fikra", "tok-505", named.socketPath, { flag: true, env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, TMAX_SOCKET: other.socketPath, ...standIn.env() } });
      const answer = askPermission(shim);
      const mediate = await waitFor(() => named.requests.find((req) => req.method === "confirmation/mediate"), 8000);
      expect(mediate).toBeTruthy();
      expect(mediate!.params.token).toBe("tok-505");
      expect(other.requests).toEqual([]);
      const result = await answer;
      expect(result.error).toBeUndefined();
    } finally {
      shim?.kill();
      standIn.release();
    }
  }, 30_000);

  /** Runs the bridge to its end and reads its exit, its stdout and its stderr. Its stdin is a pipe
   *  that STAYS OPEN, after ONE permission request was written (round 7, F-113, F-124): the
   *  refusal must come BEFORE the end of the input. A bridge that judged only at the end of its
   *  input, or only when a message came and then answered it, would stay here and answer — the
   *  row fails by its watch, not by a refusal. */
  const bridgeEnds = (args: readonly string[], env: Record<string, string>): Promise<{ code: number | null; stdout: string; stderr: string }> => {
    const proc = Bun.spawn(["bun", "bin/tmax-mcp-confirmation.ts", ...args], { stdin: "pipe", stdout: "pipe", stderr: "pipe", env });
    procs.push({ kill: () => proc.kill(), stdin: proc.stdin as unknown as ProcHandle["stdin"] });
    const stdout = new Response(proc.stdout).text();
    const stderr = new Response(proc.stderr).text();
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "permission", arguments: { tool_name: "write-file", input: { path: "src/x.ts" } } } }) + EOL);
    const watch = new Promise<never>((_resolve, reject) => {
      const timer = setTimeout(() => {
        proc.kill();
        reject(new Error("the bridge did not refuse before the end of its stdin: it stayed for the next message, or answered"));
      }, 15_000);
      timer.unref?.();
    });
    return Promise.race([proc.exited, watch]).then(async (code) => ({ code, stdout: await stdout, stderr: await stderr }));
  };
  /** What every real refusal of this file holds: exit 1, and NO result on stdout (the request written to stdin got no answer). */
  const REFUSED = { code: 1, stdout: "" } as const;
  /** A listener that counts its connections and answers nothing. */
  const countingListener = async (socket: string): Promise<{ connections: () => number; close: () => void }> => {
    let connections = 0;
    const listener = createServer((peer) => { connections += 1; peer.destroy(); });
    await new Promise<void>((resolve) => listener.listen(socket, () => resolve()));
    servers.push(listener);
    return { connections: () => connections, close: () => listener.close() };
  };

  test("C-4: an unflagged bridge with PRIVATE settings is refused when its third argument names the DEFAULT socket, and nothing dials it: the judged socket is the one it would dial", async () => {
    // Round 3, F-34 and the grader's finding 6: a bridge that judged only the environment socket
    // but dialed the third argument would pass every other row. Here the environment names a
    // private socket, the third argument names the default one, and a listener sits on the
    // default one: the refusal names TMAX_SOCKET, and the listener sees no connection.
    const folders = privateFolders();
    const standIn = DefaultSocketStandIn.reserve();
    const watcher = await countingListener(standIn.socket);
    try {
      const ended = await bridgeEnds(["fikra", "tok-505", standIn.socket], { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, TMAX_SOCKET: join(dir, "private.sock"), ...standIn.env() });
      expect(ended).toMatchObject(REFUSED);
      expect(ended.stderr).toContain("tmax-mcp-confirmation: refused");
      const named = [...ended.stderr.matchAll(/^ {2}(TMAX_SOCKET|HOME|TMPDIR) /gm)].map((m) => m[1]);
      expect(named).toEqual(["TMAX_SOCKET"]);
      expect(watcher.connections()).toBe(0);
    } finally {
      watcher.close();
      standIn.release();
    }
  }, 30_000);

  test("C-4: ONE pair against the DEFAULT socket — explicit (a third argument) and implicit (no third argument, no TMAX_SOCKET): without the leading --not-private the bridge is refused and the daemon sees nothing; with it the request reaches the daemon", async () => {
    // Round 3, F-48 and F-49: both sides of each pair are the same call; the flag is the only
    // difference. A fake daemon listens on the stand-in of the default socket.
    const folders = privateFolders();
    const standIn = DefaultSocketStandIn.reserve();
    const env = { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, ...standIn.env() };
    try {
      for (const explicit of [true, false]) {
        const daemon = await fakeDaemon((d, req) => {
          if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
        }, standIn.socket);
        const third = explicit ? [standIn.socket] : [];
        // The control: the call WITHOUT the consent.
        const control = await bridgeEnds(["fikra", "tok-505", ...third], env);
        expect(control).toMatchObject(REFUSED);
        expect(control.stderr).toContain("tmax-mcp-confirmation: refused");
        const named = [...control.stderr.matchAll(/^ {2}(TMAX_SOCKET|HOME|TMPDIR) /gm)].map((m) => m[1]);
        expect(named).toEqual(["TMAX_SOCKET"]);
        expect(daemon.requests).toEqual([]);
        // The flagged side: the same call, the consent first.
        const shim = spawnShim("fikra", "tok-505", explicit ? standIn.socket : undefined, { flag: true, env });
        const answer = askPermission(shim);
        const mediate = await waitFor(() => daemon.requests.find((req) => req.method === "confirmation/mediate"), 8000);
        expect(mediate).toBeTruthy();
        expect(mediate!.params.token).toBe("tok-505");
        const result = await answer;
        expect(result.error).toBeUndefined();
        shim.kill();
        daemon.close();
      }
    } finally {
      standIn.release();
    }
  }, 40_000);
  test("C-4: the consent is the FIRST word only — a later word that equals the flag is DATA: it reaches the daemon as the token, verbatim", async () => {
    // Round 3, F-50: the grammar is [--not-private] <source> <token> [socket]. A token that
    // equals the flag is a token: no consent is read from it (with private settings the call is
    // admitted by its settings; the daemon receives the word as the token).
    const folders = privateFolders();
    const standIn = DefaultSocketStandIn.reserve();
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    let shim: ShimProc | undefined;
    try {
      shim = spawnShim("fikra", NOT_PRIVATE_FLAG, daemon.socketPath, { flag: false, env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, TMAX_SOCKET: join(dir, "other.sock"), ...standIn.env() } });
      const answer = askPermission(shim);
      const mediate = await waitFor(() => daemon.requests.find((req) => req.method === "confirmation/mediate"), 8000);
      expect(mediate).toBeTruthy();
      expect(mediate!.params.token).toBe(NOT_PRIVATE_FLAG);
      const result = await answer;
      expect(result.error).toBeUndefined();
    } finally {
      shim?.kill();
      standIn.release();
    }
  }, 30_000);

  test("C-4: an EMPTY third argument is no argument: the bridge dials TMAX_SOCKET (the one normalization #505 brings), and with private settings it is admitted", async () => {
    // Round 3, F-52: the spec records the exception. An empty word where a socket could stand
    // is taken for none.
    const folders = privateFolders();
    const standIn = DefaultSocketStandIn.reserve();
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    let shim: ShimProc | undefined;
    try {
      shim = spawnShim("fikra", "tok-505", "", { flag: false, env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, TMAX_SOCKET: daemon.socketPath, ...standIn.env() } });
      const answer = askPermission(shim);
      const mediate = await waitFor(() => daemon.requests.find((req) => req.method === "confirmation/mediate"), 8000);
      expect(mediate).toBeTruthy();
      const result = await answer;
      expect(result.error).toBeUndefined();
    } finally {
      shim?.kill();
      standIn.release();
    }
  }, 30_000);

  test("C-4: the consent is the WHOLE first word, or nothing — a later word that equals the flag, and a first word that only begins like it, are DATA: on an environment only the consent could admit, the bridge is refused and the daemon of the default socket sees no request", async () => {
    // Round 4, F-39 and F-44: the row tells `argv[0] === NOT_PRIVATE_FLAG` from a reader that
    // consents to the word anywhere, and from a prefix match. The environment is NOT admitted
    // by its settings (no TMAX_SOCKET: the call would go to the default socket), so nothing
    // but a consent could let the bridge dial. A listener plays the daemon of the default
    // socket and counts the requests that reach it.
    const folders = privateFolders();
    const standIn = DefaultSocketStandIn.reserve();
    const watcher = await countingListener(standIn.socket);
    const env = { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: folders.home, TMPDIR: folders.tmp, ...standIn.env() };
    try {
      for (const args of [
        ["fikra", NOT_PRIVATE_FLAG],            // the flag as the TOKEN: data
        ["fikra", "tok-505", NOT_PRIVATE_FLAG], // the flag as the SOCKET: data (the socket it names is relative: refused)
        [`${NOT_PRIVATE_FLAG}=yes`, "tok-505"], // a first word that only begins like the flag: the SOURCE
        ["--not-privat", "tok-505"],            // a shorter spelling: the SOURCE
      ]) {
        // The bridge is asked for a permission: a bridge that had taken any of these words for
        // its consent would dial the default socket, and the listener would count a request.
        const proc = Bun.spawn(["bun", "bin/tmax-mcp-confirmation.ts", ...args], { stdin: "pipe", stdout: "pipe", stderr: "pipe", env });
        procs.push({ kill: () => proc.kill(), stdin: proc.stdin as unknown as ProcHandle["stdin"] });
        const stderr = new Response(proc.stderr).text();
        proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }) + EOL);
        proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "permission", arguments: { tool_name: "write-file", input: {} } } }) + EOL);
        const end = await Promise.race([proc.exited.then((code) => code), waitFor(() => undefined, 3000).then(() => "still running" as const)]);
        try {
          expect(end).toBe(1);
          const said = await stderr;
          expect(said).toContain("tmax-mcp-confirmation: refused");
          expect([...said.matchAll(/^ {2}(TMAX_SOCKET) /gm)].length).toBe(1);
        } finally {
          proc.kill();
        }
        expect(watcher.connections()).toBe(0);
      }
    } finally {
      watcher.close();
      standIn.release();
    }
  }, 40_000);

  test("C-4: the shape the daemon's config produces for a PRIVATE daemon — the consent first, a source and a token, NO third argument, and the daemon's socket in TMAX_SOCKET: the request reaches that daemon, not the default one", async () => {
    // Round 5, F-55: the generated argument vector (what fikra-claude-write-mcp-config
    // writes: [--not-private, source, token]) with the environment such a daemon hands down.
    // A bridge that fell back to the default socket whenever the consent is present and the
    // third argument is absent would reach the stand-in's listener here.
    const standIn = DefaultSocketStandIn.reserve();
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    const watcher = await countingListener(standIn.socket);
    let shim: ShimProc | undefined;
    try {
      shim = spawnShim("fikra", "tok-505", undefined, { flag: true, env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: ownHomeOf(dir), TMPDIR: dir, TMAX_SOCKET: daemon.socketPath, ...standIn.env() } });
      const answer = askPermission(shim);
      const mediate = await waitFor(() => daemon.requests.find((req) => req.method === "confirmation/mediate"), 8000);
      expect(mediate).toBeTruthy();
      expect(mediate!.params.token).toBe("tok-505");
      const result = await answer;
      expect(result.error).toBeUndefined();
      expect(watcher.connections()).toBe(0);
    } finally {
      shim?.kill();
      watcher.close();
      standIn.release();
    }
  }, 30_000);

  test("C-4: two live listeners compete WITHOUT the consent: admitted by its settings, the bridge asks the daemon of its third argument and never the daemon of TMAX_SOCKET", async () => {
    // Round 5, F-73: the precedence of the third argument, on the side of the settings too.
    const named = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    const other = await fakeDaemon(() => { /* must not be reached */ });
    const standIn = DefaultSocketStandIn.reserve();
    let shim: ShimProc | undefined;
    try {
      shim = spawnShim("fikra", "tok-505", named.socketPath, { flag: false, env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: ownHomeOf(dir), TMPDIR: dir, TMAX_SOCKET: other.socketPath, ...standIn.env() } });
      const answer = askPermission(shim);
      const mediate = await waitFor(() => named.requests.find((req) => req.method === "confirmation/mediate"), 8000);
      expect(mediate).toBeTruthy();
      expect(other.requests).toEqual([]);
      const result = await answer;
      expect(result.error).toBeUndefined();
    } finally {
      shim?.kill();
      standIn.release();
    }
  }, 30_000);

  test("C-4: an EMPTY third argument is no argument under the consent too: with TMAX_SOCKET unset the bridge dials the DEFAULT socket (the stand-in's listener); with it set, that daemon", async () => {
    // Round 5, F-71 and F-72: the normalization is proved for the empty override with the
    // consent present, and for the final default fallback.
    const standIn = DefaultSocketStandIn.reserve();
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    const watcher = await countingListener(standIn.socket);
    let shim: ShimProc | undefined;
    const env = { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: ownHomeOf(dir), TMPDIR: dir, ...standIn.env() };
    try {
      // TMAX_SOCKET unset, an empty third argument, the consent: the default socket.
      shim = spawnShim("fikra", "tok-505", "", { flag: true, env });
      const first = askPermission(shim);
      await waitFor(() => watcher.connections() > 0, 8000);
      expect(watcher.connections()).toBeGreaterThan(0);
      shim.kill();
      // ... and the first of the two messages is consumed so that the next row starts clean.
      void first;
      // TMAX_SOCKET set to a private daemon, the same empty third argument: that daemon.
      daemon.requests.length = 0;
      shim = spawnShim("fikra", "tok-505", "", { flag: true, env: { ...env, TMAX_SOCKET: daemon.socketPath } });
      const answer = askPermission(shim);
      const mediate = await waitFor(() => daemon.requests.find((req) => req.method === "confirmation/mediate"), 8000);
      expect(mediate).toBeTruthy();
      expect(mediate!.params.token).toBe("tok-505");
      const result = await answer;
      expect(result.error).toBeUndefined();
    } finally {
      shim?.kill();
      watcher.close();
      standIn.release();
    }
  }, 40_000);

  test("C-4: the bridge enforces EACH setting on its own: with a private socket named, a HOME that is not private refuses on HOME alone, a TMPDIR that is not private on TMPDIR alone, and both give two lines — nothing dials the private daemon", async () => {
    // Round 6, F-93: every other real refusal had a socket problem. Here the socket is right
    // (a fake daemon the bridge would reach) and the refusal comes from the environment.
    const standIn = DefaultSocketStandIn.reserve();
    const daemon = await fakeDaemon((d, req) => {
      if (req.method === "confirmation/mediate") d.respond({ result: { decision: "allow", scope: "fikra/main/1" } });
    });
    const folders = privateFolders();
    const base = { PATH: process.env.PATH ?? "/usr/bin:/bin", ...standIn.env() };
    try {
      // No HOME (a daemon started without one looks for its files elsewhere): HOME alone.
      const noHome = await bridgeEnds(["fikra", "tok-505", daemon.socketPath], { ...base, TMPDIR: folders.tmp });
      expect(noHome).toMatchObject(REFUSED);
      expect([...noHome.stderr.matchAll(/^ {2}(TMAX_SOCKET|HOME|TMPDIR) /gm)].map((m) => m[1])).toEqual(["HOME"]);
      // The temp folder of the system: TMPDIR alone.
      const systemTmp = await bridgeEnds(["fikra", "tok-505", daemon.socketPath], { ...base, HOME: folders.home, TMPDIR: "/tmp" });
      expect(systemTmp).toMatchObject(REFUSED);
      expect([...systemTmp.stderr.matchAll(/^ {2}(TMAX_SOCKET|HOME|TMPDIR) /gm)].map((m) => m[1])).toEqual(["TMPDIR"]);
      // Both: two lines, each its own, in the order of the judge.
      const both = await bridgeEnds(["fikra", "tok-505", daemon.socketPath], base);
      expect(both).toMatchObject(REFUSED);
      const lines = [...both.stderr.matchAll(/^ {2}(TMAX_SOCKET|HOME|TMPDIR) ([^\n]*)/gm)].map((m) => `${m[1]}: ${m[2]}`);
      expect(lines.map((line) => line.split(":")[0])).toEqual(["HOME", "TMPDIR"]);
      expect(lines[1]).toContain("/tmp");
      expect(both.stderr).toContain("tmax-mcp-confirmation: refused");
      expect(daemon.requests).toEqual([]);
    } finally {
      standIn.release();
    }
  }, 30_000);
});
