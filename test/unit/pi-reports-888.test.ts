import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import piExtension, { AGENT, CLIENTS, EVENTS, clientOnPath, deliver } from "../../hooks/pi-agent-report.ts";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import { restoreClientEnv, startTuiInPty } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { createBoolean } from "../../src/tlisp/values.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { AppError } from "../../src/error/types.ts";
import { agentReportsService } from "../../src/editor/api/agent-reports.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #888 — pi reports itself to the editor: an extension of TypeScript, installed by the same door as the hooks
 * (SPEC-888-pi-reports.md). pi has its two lifecycle points as events of an extension only: the extension in
 * `hooks/pi-agent-report.ts` reports through the client of tmax, as the hook script does, with the keys of a
 * report of a hook. The installer writes it under `~/.pi/agent/extensions/` of the HOME of the editor — under
 * a PRIVATE HOME in every row here, never under the HOME of the account.
 *
 * Five blocks: the extension against the API of pi (a fake `pi`, a stand-in client on the PATH); the report
 * through the daemon of the test's own process and the real client (a private socket: never the default socket
 * of the machine); the installer in the editor of the process; the REAL pi in a terminal of tmax under a
 * private HOME and a private folder of configuration, with no prompt sent to a model; the reference.
 */

const REPO = join(import.meta.dir, "../..");
const BUN = process.execPath;
const EXTENSION = join(REPO, "hooks", "pi-agent-report.ts");
const FORTY = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A T-Lisp value as plain JavaScript (a list is an array, a hashmap an object). */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const lisp = (text: string): string => JSON.stringify(text);

async function waitFor<T>(read: () => T | Promise<T>, ok: (value: T) => boolean, what: string, ms = 15_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const value = await read();
    if (ok(value)) return value;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}; the last value: ${JSON.stringify(value)}`);
    await sleep(100);
  }
}
const managerOf = (ed: Editor): TerminalManager => (ed as unknown as { apiContext?: { terminalManager?: TerminalManager } }).apiContext?.terminalManager!;

/** Puts the VARIABLES over the environment of the process for the time of BODY (the extension and the client read them there); each is put back after. */
async function withEnv<T>(variables: Record<string, string | undefined>, body: () => Promise<T>): Promise<T> {
  const was = new Map<string, string | undefined>();
  for (const [name, value] of Object.entries(variables)) {
    was.set(name, process.env[name]);
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  try { return await body(); } finally { for (const [name, value] of was) { if (value === undefined) delete process.env[name]; else process.env[name] = value; } }
}
/** The folder FIRST on the PATH of the process for the time of BODY. */
const withFolderOnPath = <T>(folder: string, body: () => Promise<T>): Promise<T> => withEnv({ PATH: `${folder}:${process.env.PATH ?? ""}` }, body);

/** Removes a folder this file made, and only one DIRECTLY under the temp folder of the run: its operand is read
 *  before the removal (a removal never runs on a path that was computed). A folder already gone is nothing to do. */
function removePrivate(path: string | undefined): void {
  if (!path || !existsSync(path)) return;
  if (dirname(realpathSync(path)) !== realpathSync(tmpdir())) throw new Error(`not a folder of this test (not directly under the temp folder): ${path}`);
  rmSync(path, { recursive: true, force: true });
}

/** ── the stand-in of the client ─────────────────────────────────────────────────────────────────────────── */

/** A stand-in for the client of tmax in a folder of its own: by every name it is given under `tmaxclient`, else
 *  `tmax`. One call writes its arguments to `argv` (a line by argument, a line `--` after the last), its stdin
 *  to `stdin` and a line to `calls`; it ends with EXIT, after WAIT seconds when WAIT is not 0. It is not a door:
 *  it starts nothing. */
function clientStandIn(exit = 0, name = "tmaxclient", wait = 0): { folder: string; argv: (call: number) => string[]; stdin: (call: number) => string; calls: () => number } {
  const folder = mkdtempSync(join(tmpdir(), "c888-"));
  writeFileSync(join(folder, name), `#!/bin/sh\nprintf '%s\\n' "$@" >> '${folder}/argv'\nprintf -- '--\\n' >> '${folder}/argv'\nprintf '%s\\n' "$(cat)" >> '${folder}/stdin'\n${wait === 0 ? "" : `sleep ${wait}\n`}echo called >> '${folder}/calls'\nexit ${exit}\n`);
  chmodSync(join(folder, name), 0o755);
  const lines = (file: string): string[] => (existsSync(join(folder, file)) ? readFileSync(join(folder, file), "utf8").split("\n").filter((line) => line !== "") : []);
  return {
    folder,
    argv: (call: number) => {
      const all = lines("argv");
      let seen = 0;
      const one: string[] = [];
      for (const line of all) {
        if (line === "--") { if (seen === call) return one; seen++; continue; }
        if (seen === call) one.push(line);
      }
      return one;
    },
    stdin: (call: number) => lines("stdin")[call] ?? "",
    calls: () => lines("calls").length,
  };
}

/** Puts a double of `exec-lookup` in EDITOR: for `pi` it answers FOUND (Bun reads the PATH of the START of the
 *  process, so a PATH put later on the environment of a test reaches no lookup); for every other name it answers as
 *  the primitive does. */
const piOnPath = (editor: Editor, found: boolean): void => {
  editor.getInterpreter().defineBuiltin("exec-lookup", (args: TLispValue[]): Either<AppError, TLispValue> =>
    Either.right(createBoolean(args[0]?.value === "pi" ? found : typeof Bun.which(String(args[0]?.value)) === "string")));
};

/** ── the editor of the process ──────────────────────────────────────────────────────────────────────── */

let ed: Editor;
let fixture: { editor: Editor; dispose: () => void } | undefined;
let shellWas: string | undefined;
let cwdWas: string | undefined;
const opened: string[] = [];

beforeAll(() => {
  shellWas = process.env.SHELL;
  cwdWas = process.cwd();
});
beforeEach(async () => {
  process.env.SHELL = "/bin/sh";
  fixture = await createEditorFixture({ initialContent: FORTY });
  ed = fixture.editor;
});
afterAll(() => {
  if (shellWas === undefined) delete process.env.SHELL; else process.env.SHELL = shellWas;
  process.chdir(cwdWas!);
});
afterEach(() => {
  for (const id of opened.splice(0)) executeTlisp(ed, `(shell-kill ${JSON.stringify(id)})`);
  fixture?.dispose();
  fixture = undefined;
  agentReportsService.reset();
});

describe("#888 — the extension against the API of pi (a fake pi, a stand-in client)", () => {
  /** A fake `pi`: the part of its API the extension reads. It keeps every handler it is given, by the name of its event. */
  function fakePi(): Map<string, (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => Promise<void>> {
    const handlers = new Map<string, (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => Promise<void>>();
    piExtension({ on: (name: string, handler: (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => unknown) => { handlers.set(name, handler as (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => Promise<void>); } } as never);
    return handlers;
  }
  const contextOf = (sessionId: string | undefined): { sessionManager: { getSessionId(): string | undefined } } => ({ sessionManager: { getSessionId: () => sessionId } });
  const BOTH = { TMAX_AGENT_SOCKET: "/the-socket-of-a-daemon/s", TMAX_AGENT_TERMINAL: "term-pi-1" };

  test("C-2 the extension subscribes to the two lifecycle points of pi and to no other event, and each handler reports through the client of tmax with the ARGUMENTS OF THE HOOK: session_start → SessionStart with the session id pi hands; agent_settled → Stop with it", async () => {
    const standIn = clientStandIn();
    try {
      const handlers = await withFolderOnPath(standIn.folder, async () => {
        const got = fakePi();
        await withEnv(BOTH, async () => {
          const ctx = contextOf("s-pi-1");
          await got.get("session_start")!({ type: "session_start", reason: "startup" }, ctx);
          await got.get("agent_settled")!({ type: "agent_settled" }, ctx);
        });
        return got;
      });
      expect([...handlers.keys()].sort()).toEqual(["agent_settled", "session_start"]);
      expect(Object.keys(EVENTS).sort()).toEqual(["agent_settled", "session_start"]);
      for (const call of [0, 1]) {
        expect(standIn.argv(call)).toEqual(["--not-private", "-s", "/the-socket-of-a-daemon/s", "--agent-report", "--agent", "pi", "--terminal", "term-pi-1"]);
      }
      // the report carries the keys a hook's does, and no other
      expect(JSON.parse(standIn.stdin(0))).toEqual({ session_id: "s-pi-1", hook_event_name: "SessionStart" });
      expect(JSON.parse(standIn.stdin(1))).toEqual({ session_id: "s-pi-1", hook_event_name: "Stop" });
      expect(standIn.calls()).toBe(2);
      expect(AGENT).toBe("pi");
    } finally { removePrivate(standIn.folder); }
  });

  test("C-2 a session that carries no id (an ephemeral one) is reported, without one", async () => {
    const standIn = clientStandIn();
    try {
      await withFolderOnPath(standIn.folder, async () => {
        const handlers = fakePi();
        await withEnv(BOTH, () => handlers.get("session_start")!({ type: "session_start", reason: "startup" }, contextOf(undefined)));
      });
      expect(JSON.parse(standIn.stdin(0))).toEqual({ hook_event_name: "SessionStart" });
    } finally { removePrivate(standIn.folder); }
  });

  test("C-6 the guards of the hook script: without the socket of the terminal, without its id — empty, or ABSENT from the environment as it is outside a terminal of tmax — the extension starts NOTHING: a canary client on the PATH is never called, and the handler answers", async () => {
    const canary = clientStandIn();
    try {
      await withFolderOnPath(canary.folder, async () => {
        const handlers = fakePi();
        const ctx = contextOf("s-guard");
        for (const missing of [{ TMAX_AGENT_SOCKET: "" }, { TMAX_AGENT_TERMINAL: "" }, { TMAX_AGENT_TERMINAL: undefined }]) {
          await withEnv({ ...BOTH, ...missing }, async () => {
            await expect(handlers.get("session_start")!({}, ctx)).resolves.toBeUndefined();
            await expect(handlers.get("agent_settled")!({}, ctx)).resolves.toBeUndefined();
          });
        }
      });
      expect(canary.calls()).toBe(0);
      expect(existsSync(join(canary.folder, "argv"))).toBe(false);
    } finally { removePrivate(canary.folder); }
  });

  test("C-6 where NO client of tmax is on the PATH the extension starts nothing and pi is not failed: the PATH holds the system folders alone", async () => {
    const handlers = fakePi();
    await withEnv({ ...BOTH, PATH: "/usr/bin:/bin" }, async () => {
      await expect(handlers.get("session_start")!({}, contextOf("s-no-client"))).resolves.toBeUndefined();
    });
    // the lookup that the extension made: nothing is executable under either name there
    expect(clientOnPath(CLIENTS, "/usr/bin:/bin")).toBeUndefined();
  });

  test("C-6 a client that FAILS never fails pi: one that exits 1 and prints nothing is awaited, and the handler answers as the others do", async () => {
    const failing = clientStandIn(1);
    try {
      await withFolderOnPath(failing.folder, async () => {
        const handlers = fakePi();
        const ctx = contextOf("s-failing");
        await withEnv(BOTH, async () => {
          await expect(handlers.get("session_start")!({}, ctx)).resolves.toBeUndefined();
          await expect(handlers.get("agent_settled")!({}, ctx)).resolves.toBeUndefined();
        });
      });
      expect(failing.calls()).toBe(2);
    } finally { removePrivate(failing.folder); }
  });

  test("C-6 the launcher `tmax` is the client where no `tmaxclient` is on the PATH (a machine where tmax is installed has that name alone)", async () => {
    const launcher = clientStandIn(0, "tmax");
    try {
      await withFolderOnPath(launcher.folder, async () => {
        const handlers = fakePi();
        await withEnv(BOTH, () => handlers.get("agent_settled")!({}, contextOf("s-launcher")));
      });
      expect(launcher.argv(0)).toEqual(["--not-private", "-s", "/the-socket-of-a-daemon/s", "--agent-report", "--agent", "pi", "--terminal", "term-pi-1"]);
      expect(JSON.parse(launcher.stdin(0))).toEqual({ session_id: "s-launcher", hook_event_name: "Stop" });
    } finally { removePrivate(launcher.folder); }
  });

  test("Q-4 the handler AWAITS its client: a client that waits half a second before it writes has written when the handler answers — pi does not go on before its report is delivered", async () => {
    const slow = clientStandIn(0, "tmaxclient", 0.5);
    try {
      await withFolderOnPath(slow.folder, async () => {
        const handlers = fakePi();
        await withEnv(BOTH, () => handlers.get("session_start")!({}, contextOf("s-slow")));
        // read the moment the handler answers: the client is still a client of tmax that was WAITED for
        expect(slow.calls()).toBe(1);
      });
      expect(JSON.parse(slow.stdin(0))).toEqual({ session_id: "s-slow", hook_event_name: "SessionStart" });
    } finally { removePrivate(slow.folder); }
  });

  test("C-6 a client that cannot be STARTED is never waited for: its name is not there when the start is made, and the delivery answers", async () => {
    // the lookup answered a moment before, and the program is gone: no handler of pi waits for it for ever
    await expect(deliver(join(tmpdir(), "no-such-client-of-tmax-888"), "/the-socket-of-a-daemon/s", "term-pi-1", { hook_event_name: "SessionStart" })).resolves.toBeUndefined();
    // and without the socket or the terminal nothing is started, and it answers all the same
    await expect(deliver("/bin/echo", "", "term-pi-1", {})).resolves.toBeUndefined();
    await expect(deliver("/bin/echo", "/the-socket-of-a-daemon/s", "", {})).resolves.toBeUndefined();
  });

  test("C-6 a session whose id cannot be read is reported without one, and pi is not failed", async () => {
    const standIn = clientStandIn();
    try {
      await withFolderOnPath(standIn.folder, async () => {
        const handlers = fakePi();
        const broken = { sessionManager: { getSessionId: (): string => { throw new Error("no session is running"); } } } as unknown as { sessionManager: { getSessionId(): string | undefined } };
        await withEnv(BOTH, async () => {
          await expect(handlers.get("session_start")!({}, broken)).resolves.toBeUndefined();
          await expect(handlers.get("agent_settled")!({}, broken)).resolves.toBeUndefined();
        });
      });
      expect(JSON.parse(standIn.stdin(1))).toEqual({ hook_event_name: "Stop" });
    } finally { removePrivate(standIn.folder); }
  });

  test("C-6 the client is looked up on the PATH as the hook script finds it (the first name wherever it is, before the second; a program that can be run); nothing when the PATH is unset, or holds none of them, or holds one that cannot be run", () => {
    const standIn = clientStandIn(0, "tmax");
    try {
      const one = mkdtempSync(join(tmpdir(), "x888-"));
      try {
        // a file of the name that is not executable is no client
        writeFileSync(join(one, "tmaxclient"), "#!/bin/sh\nexit 0\n");
        expect(clientOnPath(CLIENTS, one)).toBeUndefined();
        expect(clientOnPath(CLIENTS, standIn.folder)).toBe(join(standIn.folder, "tmax"));
        // the first directory of the PATH wins: the launcher in the second is not taken
        expect(clientOnPath(CLIENTS, `${one}:${standIn.folder}`)).toBe(join(standIn.folder, "tmax"));
        chmodSync(join(one, "tmaxclient"), 0o755);
        expect(clientOnPath(CLIENTS, one)).toBe(join(one, "tmaxclient"));
        expect(clientOnPath(CLIENTS, `${one}:${standIn.folder}`)).toBe(join(one, "tmaxclient"));
        // THE LOOKUP OF THE HOOK SCRIPT (`command -v tmaxclient || command -v tmax`): the client alone is taken
        // wherever it is on the PATH, before the launcher in a folder that comes before it
        expect(clientOnPath(CLIENTS, `${standIn.folder}:${one}`)).toBe(join(one, "tmaxclient"));
      } finally { removePrivate(one); }
      expect(clientOnPath(CLIENTS, undefined)).toBeUndefined();
      expect(clientOnPath(CLIENTS, "")).toBeUndefined();
    } finally { removePrivate(standIn.folder); }
  });

  test("C-6 the extension is a module pi loads as it is: it imports nothing from the package of pi, and names no path of a tree", () => {
    const source = readFileSync(EXTENSION, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(source).not.toMatch(/@earendil-works/);
    expect(source).not.toMatch(/\brequire\(/);
    expect(source).not.toMatch(/\/Users\/|\/home\//);
    expect(source).toMatch(/^import .* from "node:(child_process|fs|path)";$/m);
  });
});

/** ── the daemon of the test's own process ───────────────────────────────────────────────────────────── */

describe("#888 — the report through the daemon of the test's own process", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "h888-home-"));
    vault = mkdtempSync(join(tmpdir(), "v888-vault-"));
    mkdirSync(join(vault, "bin"));
    // the client the extension calls: a wrapper that runs the repo's tmaxclient with the bun of this test
    writeFileSync(join(vault, "bin", "tmaxclient"), `#!/bin/sh\nexec '${BUN}' '${join(REPO, "bin", "tmaxclient")}' "$@"\n`);
    chmodSync(join(vault, "bin", "tmaxclient"), 0o755);
    symlinkSync("/bin/sleep", join(vault, "bin", "pi"));
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    previousCwd = process.cwd();
    process.chdir(vault);
  });
  afterEach(async () => {
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      agentReportsService.reset();
      process.env.HOME = envBefore.HOME;
      if (envBefore.autosave === undefined) delete process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
      else process.env.TMAX_WORKSPACE_AUTOSAVE_MS = envBefore.autosave;
      if (envBefore.shell === undefined) delete process.env.SHELL;
      else process.env.SHELL = envBefore.shell;
      removePrivate(home);
      removePrivate(vault);
      home = undefined;
      vault = undefined;
    }
  });

  /** Starts the daemon of this test when it is not started: the FIRST step of a row, under the limit of the ROW. */
  const daemonSocket = async (): Promise<string> => {
    if (!server) {
      server = new TmaxServer(testSocketPath("pi-reports-888"), true);
      await server.start();
      agentReportsService.reset();
    }
    return (server as unknown as { socketPath: string }).socketPath;
  };
  const socketOf = (): string => {
    if (!server) throw new Error("the daemon of this test is not started: the row calls daemonSocket() first");
    return (server as unknown as { socketPath: string }).socketPath;
  };
  /** An observer on the daemon of this test. */
  const observer = async (): Promise<{ evalIn: (code: string) => Promise<string>; stop: () => Promise<void> }> => {
    const remote = new RemoteEditor(await daemonSocket());
    await remote.start();
    return {
      evalIn: async (code: string): Promise<string> => String(plain(await (remote as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code }))),
      stop: async (): Promise<void> => { remote.abort(); },
    };
  };
  /** One report of a terminal as the daemon keeps it (the JSON the daemon answers, parsed), or null. */
  const reportOf = async (obs: Awaited<ReturnType<typeof observer>>, id: string): Promise<Record<string, unknown> | null> =>
    JSON.parse(await obs.evalIn(`(json-encode (agent-reports ${lisp(id)}))`)) as Record<string, unknown> | null;
  /** The JSON the daemon answers for CODE, parsed. */
  const jsonIn = async (obs: Awaited<ReturnType<typeof observer>>, code: string): Promise<unknown> => JSON.parse(await obs.evalIn(`(json-encode ${code})`));
  /** The handlers the extension subscribes, kept by the name of their event (a fake `pi`). */
  const handlersOf = (): Map<string, (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => Promise<void>> => {
    const handlers = new Map<string, (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => Promise<void>>();
    piExtension({ on: (name: string, handler: (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => unknown) => { handlers.set(name, handler as (event: unknown, ctx: { sessionManager: { getSessionId(): string | undefined } }) => Promise<void>); } } as never);
    return handlers;
  };
  /** Reports POINT of pi for the terminal ID with the session SESSION, through the extension, with the client of the
   *  row first on the PATH and the environment of a terminal of this daemon (TMAX_AGENT_SOCKET, TMAX_AGENT_TERMINAL);
   *  the private HOME, TMPDIR and TMAX_SOCKET are typed here for the client it starts (the standing rule: never the
   *  home, the temp folder or the socket of the account). The handler is awaited by the row: it awaits its client. */
  const reportThrough = async (point: keyof typeof EVENTS, id: string, session: string): Promise<void> => {
    await withFolderOnPath(join(vault!, "bin"), () => withEnv({ TMAX_AGENT_SOCKET: socketOf(), TMAX_AGENT_TERMINAL: id, TMAX_SOCKET: socketOf(), TMPDIR: vault!, HOME: home! }, async () => {
      await handlersOf().get(point)!({}, { sessionManager: { getSessionId: () => session } });
    }));
    await waitFor(() => reportVia(id, "event"), (event) => event === (point === "session_start" ? "session-start" : "stop"), `the report of ${point} on the daemon`, 30_000);
  };
  const reportVia = async (id: string, key: string): Promise<unknown> => {
    const remote = new RemoteEditor(socketOf());
    await remote.start();
    try {
      // the read says "none" while no report is there: the row ends on its own wait, not on an error of the eval
      return plain(await (remote as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code: `(let ((r (agent-reports ${lisp(id)}))) (if (hashmapp r) (hashmap-get r ${lisp(key)}) "none"))` }));
    } finally { remote.abort(); }
  };
  /** A terminal of the daemon whose shell runs a program named NAME; the terminal's id. */
  const terminalRunning = async (obs: Awaited<ReturnType<typeof observer>>, name: string): Promise<string> => {
    const id = await obs.evalIn("(shell-start)");
    expect(id.startsWith("term-")).toBe(true);
    await obs.evalIn(`(shell-send ${lisp(id)} ${lisp(`${join(vault!, "bin", name)} 90\r`)})`);
    await waitFor(() => jsonIn(obs, `(hashmap-get (terminal-facts ${lisp(id)}) "programs")`), (programs) => Array.isArray(programs) && programs.includes(name), `the stand-in ${name} in the family of the terminal`);
    return id;
  };

  test("C-3 a report of the extension delivered through the REAL client has the keys the report of a hook has: the daemon names pi, the event and the session", { timeout: 90_000 }, async () => {
    const obs = await observer();
    try {
      const id = await obs.evalIn("(shell-start)");
      await reportThrough("session_start", id, "s-pi-daemon");
      const report = await reportOf(obs, id);
      expect(report).toMatchObject({ terminal: id, agent: "pi", event: "session-start", session: "s-pi-daemon" });
      expect([...Object.keys(report!)].sort()).toEqual(["age", "agent", "event", "session", "terminal"]);
    } finally { await obs.stop(); }
  });

  test("C-3 a terminal that runs a program named pi is the agent pi: after the report of the start of its session the fact carries the session pi reported; after agent_settled it answers done by report:stop", { timeout: 120_000 }, async () => {
    const obs = await observer();
    try {
      const id = await terminalRunning(obs, "pi");
      const fact = async (): Promise<Record<string, unknown>> => JSON.parse(await obs.evalIn(`(json-encode (agent-of-terminal ${lisp(id)}))`)) as Record<string, unknown>;
      expect(await fact()).toMatchObject({ id, agent: "pi", session: null });
      await reportThrough("session_start", id, "s-pi-fact");
      expect(await fact()).toMatchObject({ id, agent: "pi", session: "s-pi-fact" });
      await reportThrough("agent_settled", id, "s-pi-fact");
      expect(await fact()).toMatchObject({ id, agent: "pi", status: "done", label: "report:stop", session: "s-pi-fact" });
    } finally { await obs.stop(); }
  });
});

/** ── the installer ───────────────────────────────────────────────────────────────────────────────────── */

describe("#888 — the installer, in a private HOME", () => {
  const HERDR_CLAUDE = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.claude/hooks/herdr-agent-state.sh' session", timeout: 10 }] }] } };
  const HERDR_CODEX = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.codex/herdr-agent-state.sh' session", timeout: 10 }] }] } };
  /** What the extension of another integration looks like beside the one of tmax: a file of another name, never touched. */
  const THEIRS = "export default function (pi) { pi.on(\"session_start\", async () => {}); }\n";
  let home: string | undefined;
  let homeWas: string | undefined;
  const errorOf = (code: string): string => {
    try { executeTlisp(ed, code); return "no error"; } catch (error) { return error instanceof Error ? error.message : String(error); }
  };
  const extension = (): string => join(home!, ".pi", "agent", "extensions", "tmax-agent-report.ts");
  const theirs = (): string => join(home!, ".pi", "agent", "extensions", "herdr-agent-state.ts");
  /** The text of `*Messages*`, read in the editor of the row; the buffer that was shown is shown again. */
  const messages = (): string => {
    const back = String(plain(executeTlisp(ed, "(buffer-current)")));
    try {
      executeTlisp(ed, '(buffer-switch "*Messages*")');
      return String(plain(executeTlisp(ed, "(buffer-text)")));
    } finally { executeTlisp(ed, `(buffer-switch ${lisp(back)})`); }
  };

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "i888-home-"));
    mkdirSync(join(home!, ".claude", "hooks"), { recursive: true });
    mkdirSync(join(home!, ".codex", "hooks"), { recursive: true });
    writeFileSync(join(home!, ".claude", "settings.json"), JSON.stringify(HERDR_CLAUDE, null, 2) + "\n");
    writeFileSync(join(home!, ".codex", "hooks.json"), JSON.stringify(HERDR_CODEX, null, 2) + "\n");
    homeWas = process.env.HOME;
    process.env.HOME = home!;
    executeTlisp(ed, "(require-module editor/agents/hooks)");
  });
  afterEach(() => {
    if (homeWas !== undefined) process.env.HOME = homeWas; else delete process.env.HOME;
    homeWas = undefined;
    removePrivate(home);
    home = undefined;
  });

  test("C-1 with pi on the PATH, agent-hooks-install writes the extension of tmax under ~/.pi/agent/extensions (the folders made when absent), the text of the asset; an extension of another name beside it is not changed; claude and codex are installed as before", { timeout: 60_000 }, () => {
    piOnPath(ed, true);
    expect(existsSync(join(home!, ".pi"))).toBe(false);
    executeTlisp(ed, "(agent-hooks-install)");
    expect(readFileSync(extension(), "utf8")).toBe(readFileSync(EXTENSION, "utf8"));
    expect(String(plain(executeTlisp(ed, '(tmax-agent-hook-path "pi")')))).toBe(EXTENSION);
    expect(readFileSync(join(home!, ".claude", "hooks", "tmax-agent-report.sh"), "utf8")).toContain("TMAX_AGENT_SOCKET");
    expect(JSON.parse(readFileSync(join(home!, ".codex", "hooks.json"), "utf8")).hooks.SessionStart).toHaveLength(2);
  });

  test("C-1 an extension of another name beside the one of tmax is never touched, and a second install over the files of the first changes NOTHING: the three keep the time of their last change", { timeout: 60_000 }, async () => {
    piOnPath(ed, true);
    mkdirSync(join(home!, ".pi", "agent", "extensions"), { recursive: true });
    writeFileSync(theirs(), THEIRS);
    executeTlisp(ed, "(agent-hooks-install)");
    const files = [extension(), theirs(), join(home!, ".claude", "settings.json")];
    const changed = (): number[] => files.map((file) => statSync(file).mtimeMs);
    const first = changed();
    expect(readFileSync(theirs(), "utf8")).toBe(THEIRS);
    await sleep(50);
    executeTlisp(ed, "(agent-hooks-install)");
    expect(changed()).toEqual(first);
    // the witness of the row: a file that IS written again gets a new time (the clock of the file system moves)
    writeFileSync(extension(), `${readFileSync(extension(), "utf8")}\n`);
    expect(changed()[0]).toBeGreaterThan(first[0]!);
  });

  test("C-1 an extension of tmax that is not the one of today is replaced by it, and nothing else in the folder is touched", { timeout: 60_000 }, () => {
    piOnPath(ed, true);
    mkdirSync(join(home!, ".pi", "agent", "extensions"), { recursive: true });
    writeFileSync(theirs(), THEIRS);
    writeFileSync(extension(), "// an older extension of tmax\nexport default function () {}\n");
    const theirsBefore = statSync(theirs()).mtimeMs;
    executeTlisp(ed, "(agent-hooks-install)");
    expect(readFileSync(extension(), "utf8")).toBe(readFileSync(EXTENSION, "utf8"));
    expect(readFileSync(theirs(), "utf8")).toBe(THEIRS);
    expect(statSync(theirs()).mtimeMs).toBe(theirsBefore);
  });

  test("C-5 with pi NOT on the PATH: the installer installs claude and codex, writes nothing under ~/.pi, and its message says so for pi", { timeout: 60_000 }, () => {
    piOnPath(ed, false);
    executeTlisp(ed, "(agent-hooks-install)");
    expect(existsSync(join(home!, ".pi"))).toBe(false);
    expect(JSON.parse(readFileSync(join(home!, ".claude", "settings.json"), "utf8")).hooks.SessionStart).toHaveLength(2);
    expect(readFileSync(join(home!, ".codex", "hooks", "tmax-agent-report.sh"), "utf8")).toContain("TMAX_AGENT_SOCKET");
    const said = messages();
    expect(said).toMatch(/pi is not on the PATH/);
    expect(said).toMatch(/claude and codex/);
  });

  test("C-5 with pi on the PATH the message names the three agents", { timeout: 60_000 }, () => {
    piOnPath(ed, true);
    executeTlisp(ed, "(agent-hooks-install)");
    const said = messages().trimEnd().split("\n").pop() ?? "";
    expect(said).toMatch(/claude, codex and pi/);
    expect(said).not.toMatch(/not on the PATH/);
  });

  test("C-7 (tmax-agent-hook-path \"pi\") answers the extension in the tree; with no argument the script, as before; a name it does not know, or two arguments, is refused and nothing is written", { timeout: 60_000 }, () => {
    expect(String(plain(executeTlisp(ed, '(tmax-agent-hook-path "pi")')))).toBe(EXTENSION);
    expect(String(plain(executeTlisp(ed, "(tmax-agent-hook-path)")))).toBe(join(REPO, "hooks", "agent-report.sh"));
    expect(existsSync(EXTENSION)).toBe(true);
    expect(errorOf('(tmax-agent-hook-path "claude")')).toMatch(/pi/);
    expect(errorOf('(tmax-agent-hook-path "pi" "codex")')).toMatch(/1 argument|at most|argument/);
    expect(errorOf('(tmax-agent-hook-path 1)')).toMatch(/string/);
    expect(existsSync(join(home!, ".cache"))).toBe(false);
  });

  test("C-7 the extension is an asset of the binary beside the script", () => {
    const build = (JSON.parse(readFileSync(join(REPO, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts["build:tmax"] ?? "";
    expect(build).toContain("--asset ./hooks/agent-report.sh");
    expect(build).toContain("--asset ./hooks/pi-agent-report.ts");
  });
});

/** ── the real pi, through the real client ───────────────────────────────────────────────────────────── */

describe("#888 — the REAL pi in a terminal of tmax, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  /** The real pi of this machine by its absolute name: on the PATH of the run; else among the versions of nvm under
   *  the HOME of the run (a program installed by way of nvm is there when the shell of the run has not sourced nvm: the
   *  NAMES of its files are read, nothing else). undefined where neither names one. */
  const piOnThisMachine = (): string | undefined => {
    const onPath = Bun.spawnSync(["/bin/sh", "-c", "command -v pi"], { env: { ...process.env } });
    const found = onPath.exitCode === 0 ? onPath.stdout.toString().trim() : "";
    if (found !== "") return found;
    const nvm = join(process.env.HOME ?? "/no-home-of-the-run", ".nvm");
    try {
      const names = [...new Bun.Glob("versions/node/*/bin/pi").scanSync({ cwd: nvm, onlyFiles: true })].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return names.length === 0 ? undefined : join(nvm, names[names.length - 1]!);
    } catch {
      return undefined; // no nvm under this HOME
    }
  };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "r888-home-"));
    vault = mkdtempSync(join(tmpdir(), "r888-vault-"));
    mkdirSync(join(vault, "bin"));
    writeFileSync(join(vault, "bin", "tmaxclient"), `#!/bin/sh\nexec '${BUN}' '${join(REPO, "bin", "tmaxclient")}' "$@"\n`);
    chmodSync(join(vault, "bin", "tmaxclient"), 0o755);
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    previousCwd = process.cwd();
    process.chdir(vault);
  });
  afterEach(async () => {
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      if (envBefore.shell === undefined) delete process.env.SHELL;
      else process.env.SHELL = envBefore.shell;
      agentReportsService.reset();
      removePrivate(home);
      removePrivate(vault);
      home = undefined;
      vault = undefined;
    }
  });
  /** What the table of processes says of a pid: when it started and its command line; undefined when no process has it. */
  const psOf = (pid: number): { start: string; command: string } | undefined => {
    const out = Bun.spawnSync(["ps", "-o", "lstart=,command=", "-p", String(pid)], { env: { PATH: "/bin:/usr/bin" } }).stdout.toString().trim();
    return out === "" ? undefined : { start: out.slice(0, 24), command: out.slice(24).trim() };
  };

  const realPi = piOnThisMachine();
  // where no pi is on the PATH of this machine the row is SKIPPED, and says so: a skip is never a pass
  if (realPi === undefined) console.log("C-4 the real pi: SKIPPED on this machine — no `pi` is on the PATH of the run, and no version of nvm under the HOME of the run names one");
  test.skipIf(realPi === undefined)("C-4 real pi in a terminal of tmax, under a private HOME and a private folder of configuration: after the start of its session the daemon holds the report of the start, the fact is the agent pi with its session, and the list of the agents shows it through the real client; no prompt is sent; pi is ended by a pid the run owns", { timeout: 300_000 }, async () => {
    const PI = realPi!;
    server = new TmaxServer(testSocketPath("pi-reports-888-real"), true);
    await server.start();
    agentReportsService.reset();
    const socket = (server as unknown as { socketPath: string }).socketPath;
    const remote = new RemoteEditor(socket);
    await remote.start();
    const evalIn = async (code: string): Promise<string> => String(plain(await (remote as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code })));
    const version = Bun.spawnSync([PI, "--version"], { env: { PATH: process.env.PATH ?? "", HOME: home ?? "", PI_CODING_AGENT_DIR: join(home ?? "/no-home", "pi-config-of-the-version") } });
    console.log(`C-4 the real pi: ${PI} — version ${version.stdout.toString().trim()} (exit ${version.exitCode})`);
    let id = "";
    let client: ReturnType<typeof startTuiInPty> | undefined;
    let piPid: number | undefined;
    let piStart: string | undefined;
    try {
      // the installer by the same door as the hooks, under the private HOME: in the editor of the process, with the lookup
      // answering that pi is on the PATH — Bun reads the PATH of the START of a process, and the shell of this run may
      // not carry the pi the row found. The primitives expand `~` against the HOME of the process when the form runs:
      // the row reads that it is the private one before the installer writes anything.
      expect(process.env.HOME).toBe(home);
      piOnPath(ed, true);
      executeTlisp(ed, "(require-module editor/agents/hooks)");
      executeTlisp(ed, "(agent-hooks-install)");
      expect(readFileSync(join(home!, ".pi", "agent", "extensions", "tmax-agent-report.ts"), "utf8")).toBe(readFileSync(EXTENSION, "utf8"));
      id = await evalIn("(shell-start)");
      expect(id.startsWith("term-")).toBe(true);
      // the launcher of the row: the real pi under an environment of its OWN (a white list: no key, no socket and no
      // variable of the account reaches it), with the private HOME, the private folder of configuration, the private
      // prefix of npm, offline; it writes the pid the run owns before exec replaces it
      const pidFile = join(vault!, "pi.pid");
      const npmPrefix = join(vault!, "npm");
      mkdirSync(npmPrefix);
      const launcher = join(vault!, "run-pi");
      writeFileSync(launcher, [
        "#!/bin/sh",
        `echo $$ > '${pidFile}'`,
        "exec /usr/bin/env -i \\",
        `  PATH='${join(vault!, "bin")}:${process.env.PATH ?? ""}' \\`,
        `  HOME='${home}' \\`,
        `  TMPDIR='${vault}' \\`,
        "  LANG=en_US.UTF-8 TERM=xterm-256color \\",
        `  PI_CODING_AGENT_DIR='${join(home!, ".pi", "agent")}' \\`,
        "  PI_OFFLINE=1 PI_TELEMETRY=0 PI_SKIP_VERSION_CHECK=1 \\",
        `  npm_config_prefix='${npmPrefix}' NPM_CONFIG_UPDATE_NOTIFIER=false \\`,
        `  TMAX_SOCKET='${socket}' TMAX_AGENT_SOCKET='${socket}' TMAX_AGENT_TERMINAL='${id}' \\`,
        `  '${PI}'`,
        "",
      ].join("\n"));
      chmodSync(launcher, 0o755);
      await evalIn(`(shell-send ${lisp(id)} ${lisp(`${launcher}\r`)})`);
      // the view of the terminal is left as a person leaves it: the terminal and pi go on
      await evalIn("(shell-exit)");
      // the report of the start of the session, read from the daemon; no prompt is sent to a model
      const report = (): Promise<Record<string, unknown> | null> => evalIn(`(json-encode (agent-reports ${lisp(id)}))`).then((text) => JSON.parse(text) as Record<string, unknown> | null);
      const start = await waitFor(report, (r) => r !== null && r["agent"] === "pi" && r["event"] === "session-start", "the report of the start of the session of pi on the daemon", 120_000);
      const session = String(start!["session"]);
      expect(session).toMatch(UUID);
      expect(start!).toMatchObject({ terminal: id, agent: "pi", event: "session-start" });
      expect([...Object.keys(start!)].sort()).toEqual(["age", "agent", "event", "session", "terminal"]);
      // the pid the run owns, with its start time read
      piPid = Number(readFileSync(pidFile, "utf8").trim());
      const first = psOf(piPid);
      expect(first?.command).toMatch(/pi$/);
      piStart = first?.start;
      // the fact of the terminal: the agent pi, with the session pi reported
      const fact = JSON.parse(await evalIn(`(json-encode (agent-of-terminal ${lisp(id)}))`)) as Record<string, unknown>;
      expect(fact).toMatchObject({ id, agent: "pi", session });
      // pi itself names the extension of tmax among those it loaded, on its own screen (the rows of the terminal)
      const screenOf = async (): Promise<string[]> => JSON.parse(await evalIn(`(json-encode (shell-get-lines ${lisp(id)}))`)) as string[];
      const screen = await waitFor(screenOf, (rows) => rows.some((line) => line.includes("tmax-agent-report.ts")), "the screen of pi naming the extension it loaded");
      expect(screen.some((line) => line.includes("[Extensions]"))).toBe(true);
      // the list of the agents through the REAL client: a row names pi and its folder
      writeFileSync(join(vault!, "note.txt"), "Some plain text here.\nsecond line\n");
      await evalIn(`(find-file "${join(vault!, "note.txt")}")`);
      client = startTuiInPty(socket, home!, 120, 30);
      await client.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("Some plain text here."), "the file on the screen", client.mark(), 60_000);
      await client.takeKeys();
      for (const [key, drawn, what] of [[" ", /prefix/, "the popup after the space bar"], ["x", /agent-list/, "the popup after x"], ["a", /Agent:/, "the list"]] as [string, RegExp, string][]) {
        client.write(key);
        await client.waitForFrame((f) => drawn.test(f.text), what, client.mark(), 30_000);
      }
      const rows = client.frame().text.split("\n").map((row) => row.trimEnd());
      const promptAt = rows.findIndex((row) => row.startsWith("Agent:"));
      expect(promptAt).toBeGreaterThan(0);
      const ofPi = rows.slice(promptAt + 1).find((row) => /^\s*pi\s+\S+\s+\S/.test(row));
      expect(ofPi, JSON.stringify(rows.filter((row) => row.trim() !== ""))).toBeDefined();
      // the folder is read as the screen shows it (a long path is cut at the edge of the screen)
      expect(ofPi!.includes(basename(vault!)) || ofPi!.includes("…")).toBe(true);
      // the list is left by C-g, the file is back
      client.write("\x07");
      await client.waitForFrame((f) => f.text.includes("Some plain text here.") && !f.text.includes("Agent:"), "the file after C-g", client.mark(), 30_000);
    } finally {
      // pi is ended BY ITS NUMBER: the pid the run owns, with its start time read again first (a pid with another
      // start time is another process, and is never signalled). Ctrl+D typed through `shell-send` was tried and
      // measured twice not to end pi in a terminal of the daemon (it ends it in a pseudo-terminal of its own).
      if (piPid !== undefined && id !== "") {
        const seen = psOf(piPid);
        if (seen !== undefined && seen.start === piStart) {
          process.kill(piPid, "SIGTERM");
          const end = Date.now() + 15_000;
          while (Date.now() < end && psOf(piPid) !== undefined) await sleep(250);
          console.log(`C-4 the real pi ended by SIGTERM to its pid: ${psOf(piPid) === undefined ? "it is gone" : "it is STILL RUNNING"}`);
        }
      }
      try { await client?.stop(); } catch { /* already gone */ }
      if (id !== "") await evalIn(`(shell-kill ${lisp(id)})`).catch(() => undefined);
      remote.abort();
      expect(piPid === undefined || psOf(piPid) === undefined, `pi is still running: pid ${piPid}`).toBe(true);
    }
  });
});

/** ── the reference and the manual ─────────────────────────────────────────────────────────────────────── */

describe("#888 — the reference and the manual", () => {
  const flat = (text: string): string => text.replace(/\s+/g, " ");
  /** The text of an entry of the reference: from its FIRST line, named exactly, to `@end deffn`, one blank between two words. */
  const entry = (source: string, kind: string, name: string): string => {
    const at = new RegExp(`^@deffn ${kind} ${name}( |\\n)`, "m").exec(source)?.index ?? -1;
    return at < 0 ? "" : flat(source.slice(at, source.indexOf("\n@end deffn", at)));
  };

  test("C-8 the reference says what the rows proved: pi reports by an extension, installed by the same door, beside what is there; the hook path names it for pi; the .info is built from it", () => {
    const source = readFileSync(join(REPO, "docs", "tmax", "tlisp.texinfo"), "utf8");
    const info = readFileSync(join(REPO, "docs", "tmax", "tlisp.info"), "utf8");
    const install = entry(source, "Command", "agent-hooks-install");
    for (const said of [
      "pi has no hooks: its extension is written under @file{~/.pi/agent/extensions/}",
      "only when @code{pi} is on the @env{PATH}",
      "an extension of another name beside it is never touched",
      "the message of the command says so",
    ]) expect([said, install.includes(said)]).toEqual([said, true]);
    const path = entry(source, "Function", "tmax-agent-hook-path");
    for (const said of [
      "With the argument @code{\"pi\"}, the extension of pi (@code{hooks/pi-agent-report.ts})",
      "@file{~/.cache/tmax/pi-agent-report.ts}",
      "outside a terminal of tmax it starts nothing",
    ]) expect([said, path.includes(said)]).toEqual([said, true]);
    // the BUILT manual holds both entries under the head of their line in the source
    for (const [kind, name, args] of [["Command", "agent-hooks-install", ""], ["Function", "tmax-agent-hook-path", "&optional agent"]] as [string, string, string][]) {
      expect([name, info.includes(` -- ${kind}: ${name}${args ? ` ${args}` : ""}\n`)]).toEqual([name, true]);
    }
  });

  test("C-8 the manual of the editor names pi among the agents that report themselves, and its .info says the same", () => {
    const manual = flat(readFileSync(join(REPO, "docs", "tmax", "tmax.texinfo"), "utf8"));
    const info = flat(readFileSync(join(REPO, "docs", "tmax", "tmax.info"), "utf8"));
    expect(manual).toContain("For @code{pi}, which has no hooks, it writes an extension under @file{~/.pi/agent/extensions/}.");
    // the built manual quotes a name and a file the way makeinfo does
    expect(info).toContain("For ‘pi’, which has no hooks, it writes an extension under ‘~/.pi/agent/extensions/’.");
  });

  test("C-8 the table of the client names the extension beside the hook", () => {
    const rule = readFileSync(join(REPO, "rules", "daemon-client.md"), "utf8");
    expect(rule).toMatch(/`--agent-report --agent A --terminal T`[^\n]*extension of pi/);
  });
});
