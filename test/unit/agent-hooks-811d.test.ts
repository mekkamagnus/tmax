import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { agentDeps } from "../../src/editor/api/agent-ops.ts";
import { agentReportsService } from "../../src/editor/api/agent-reports.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #811, piece 3 — the hook by which the agents report themselves (SPEC-811-the-agent-hooks.md).
 * A hook script beside the agents' own config writes the session id and the lifecycle event to the socket of the
 * daemon of tmax; the daemon keeps it (persisted) and hands it to the engine of piece 1b: the report wins over
 * the screen while it is the newest signal, the screen rules stay the fallback. The terminal names its daemon in
 * its environment (TMAX_AGENT_SOCKET, TMAX_AGENT_TERMINAL); `agent-hooks-install` appends beside what is there
 * (herdr's entries are never touched). Measured live on real agents in the probes of the tab; the rows here pin
 * the contract through the REAL editor: the daemon of the test's own process on a private socket (never the
 * default socket of the machine), a private HOME made BEFORE the editor, and the editor of the process alone.
 */

const REPO = join(import.meta.dir, "../..");
const BUN = process.execPath;
/** A title that the rule `osc_title_working` of the manifest of claude reads: a braille glyph, a blank, a word. */
const BUSY_TITLE = "⠹ busy";
const FORTY = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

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

/** ── the editor of the process ──────────────────────────────────────────────────────────────────────── */

interface Piece { ed: Editor; work: string; bin: string; homeWas?: string }
let piece: Piece;
let fixture: { editor: Editor; dispose: () => void } | undefined;
let shellWas: string | undefined;
let cwdWas: string | undefined;
const opened: string[] = [];
const psDefault = agentDeps.ps;

beforeAll(() => {
  shellWas = process.env.SHELL;
  cwdWas = process.cwd();
  const work = mkdtempSync(join(tmpdir(), "a811d-"));
  mkdirSync(join(work, "bin"));
  mkdirSync(join(work, "one"));
  // a shell that prints nothing: a terminal started with it never wrote
  writeFileSync(join(work, "silent"), "#!/bin/sh\nsleep 60\n");
  chmodSync(join(work, "silent"), 0o755);
  piece = { ed: undefined as unknown as Editor, work, bin: join(work, "bin") };
  symlinkSync("/bin/sleep", join(work, "bin", "claude"));
  symlinkSync("/bin/sleep", join(work, "bin", "codex"));
});
beforeEach(async () => {
  process.env.SHELL = "/bin/sh";
  fixture = await createEditorFixture({ initialContent: FORTY });
  piece.ed = fixture.editor;
});
afterAll(() => {
  if (shellWas === undefined) delete process.env.SHELL; else process.env.SHELL = shellWas;
  process.chdir(cwdWas!);
  removeWork();
});
/** Removes the folder this file made, and only one: under the temp folder, its name begins with `a811d-`. */
function removeWork(): void {
  const root = piece?.work;
  if (!root) return;
  if (!realpathSync(root).startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("a811d-")) throw new Error(`not a folder of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}
afterEach(() => {
  for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${JSON.stringify(id)})`);
  fixture?.dispose();
  fixture = undefined;
  agentDeps.ps = psDefault;
  agentReportsService.reset();
});

/** A terminal opened in FOLDER by the primitive `shell`; the shell's prompt on the screen; the terminal's id. */
async function terminalIn(folder: string): Promise<string> {
  const id = String(plain(executeTlisp(piece.ed, `(shell ${JSON.stringify(folder)})`)));
  expect(id.startsWith("term-")).toBe(true);
  opened.push(id);
  managerOf(piece.ed).resize(id, 100, 30);
  await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => /[%$#] ?$/.test(text.trimEnd()) || text.includes("$ "), "the prompt of the shell");
  return id;
}
/** Run COMMAND in the shell of the terminal ID (written to its pseudo-terminal, as a person types it). */
const run = (id: string, command: string): void => { executeTlisp(piece.ed, `(shell-send ${JSON.stringify(id)} ${JSON.stringify(command + "\r")})`); };
const feed = (id: string, text: string): void => { managerOf(piece.ed).get(id)!.feed(text); };
/** A terminal whose shell runs a program named NAME; the terminal's id. */
async function withStandIn(name = "claude", seconds = 60): Promise<string> {
  const id = await terminalIn(join(piece.work, "one"));
  run(id, `${join(piece.bin, name)} ${seconds}`);
  await waitFor(() => plain(executeTlisp(piece.ed, `(hashmap-get (terminal-facts ${JSON.stringify(id)}) "programs")`)), (programs) => Array.isArray(programs) && programs.includes(name), `the stand-in ${name} in the family of the terminal`);
  return id;
}
/** The fact of one terminal as `agent-of-terminal` answers it, or nil. */
const agentOf = (id: string): Record<string, unknown> | null =>
  plain(executeTlisp(piece.ed, `(agent-of-terminal ${JSON.stringify(id)})`)) as Record<string, unknown> | null;
/** The reports the primitive answers, all of them or one terminal's. */
const reportsVia = (id?: string): unknown =>
  plain(executeTlisp(piece.ed, id === undefined ? "(agent-reports)" : `(agent-reports ${JSON.stringify(id)})`));
/** Deliver one report through the door the daemon handler uses; `later` puts the receive AFTER the terminal's last output. */
const deliver = (agent: string, terminal: string, payload: Record<string, unknown>, later = 0): unknown =>
  agentReportsService.receive({ agent, terminal, payload: JSON.stringify(payload) }, Date.now() + later);

describe("#811 piece 3 — the service and the merge, in the editor of the process", () => {
  beforeEach(() => {
    executeTlisp(piece.ed, "(require-module editor/agents/state)");
  });

  test("C-2 the service receives a report: a SessionStart payload binds the session and maps no state; a Stop payload maps done; a codex turn-complete maps done; nothing else of the payload is kept", () => {
    const id = "term-deadbeef";
    deliver("claude", id, { session_id: "s-abc", transcript_path: "/x/y.jsonl", cwd: "/vault", hook_event_name: "SessionStart" }, 1_000);
    deliver("claude", id, { session_id: "s-abc", hook_event_name: "Stop" }, 2_000);
    deliver("codex", "term-c0ffee00", { type: "agent-turn-complete", "turn-id": "t-1" }, 3_000);
    const stop = agentReportsService.reportOf(id)!;
    expect(stop).toMatchObject({ agent: "claude", terminal: id, session: "s-abc", event: "stop", state: "done" });
    expect(Object.keys(stop).sort()).toEqual(["agent", "event", "received-at", "session", "state", "terminal"]);
    expect(agentReportsService.reportOf("term-c0ffee00")).toMatchObject({ agent: "codex", event: "turn-complete", state: "done" });
  });

  test("C-2 a payload that is not JSON, or no agent or terminal, is refused: nothing recorded", () => {
    expect(agentReportsService.receive({ agent: "claude", terminal: "term-x", payload: "not json" }).ok).toBe(false);
    expect(agentReportsService.receive({ agent: "", terminal: "term-x", payload: "{}" }).ok).toBe(false);
    expect(agentReportsService.receive({ agent: "claude", terminal: "", payload: "{}" }).ok).toBe(false);
    expect(agentReportsService.reports().length).toBe(0);
  });

  test("C-3 no report: the fact as piece 1b built it, with `session` nil", { timeout: 60_000 }, async () => {
    const id = await withStandIn();
    const agent = agentOf(id)!;
    expect(agent["session"]).toBeNull();
    expect(agent["status"]).toBe("idle");
  });

  test("C-3 a stop report wins over the screen while it is the newest signal; a session-start alone maps no state; output newer than the report hands back to the screen rules", { timeout: 60_000 }, async () => {
    const id = await withStandIn();
    feed(id, `\x1b]0;${BUSY_TITLE}\x07`);
    await sleep(100);
    expect(agentOf(id)!["status"]).toBe("working");
    // the session binds, and maps no state: the screen still answers. The deliveries are at the real clock,
    // AFTER the feed of the title — a stamp in the FUTURE would clamp its age to 0 and read as eternally newest.
    deliver("claude", id, { session_id: "s-1", hook_event_name: "SessionStart" });
    expect(agentOf(id)!).toMatchObject({ status: "working", session: "s-1" });
    // the turn ends: done wins over the working the screen still shows
    deliver("claude", id, { session_id: "s-1", hook_event_name: "Stop" });
    expect(agentOf(id)!).toMatchObject({ status: "done", session: "s-1" });
    // a new turn writes output newer than the report: the screen rules answer again
    feed(id, "a new turn begins\n");
    await sleep(100);
    expect(agentOf(id)!).toMatchObject({ status: "working", session: "s-1" });
  });

  test("C-3 the newest signal decides: a stop report OLDER than the terminal's last output does not beat the screen; a newer session replaces the binding", { timeout: 60_000 }, async () => {
    const id = await withStandIn();
    feed(id, `\x1b]0;${BUSY_TITLE}\x07`);
    await sleep(100);
    deliver("claude", id, { session_id: "s-old", hook_event_name: "Stop" }, -5_000);
    expect(agentOf(id)!).toMatchObject({ status: "working", session: "s-old" });
    deliver("claude", id, { session_id: "s-new", hook_event_name: "SessionStart" }, 1_000);
    expect(agentOf(id)!).toMatchObject({ status: "working", session: "s-new" });
  });

  test("C-4 the store survives a restart: save, forget, load — the same session answers", () => {
    const id = "term-persist-1";
    deliver("claude", id, { session_id: "s-keep", hook_event_name: "SessionStart" }, 1_000);
    agentReportsService.save();
    agentReportsService.reset();
    agentReportsService.load();
    expect(agentReportsService.reportOf(id)).toMatchObject({ agent: "claude", session: "s-keep", event: "session-start" });
  });
});

describe("#811 piece 3 — the installer, in a private HOME", () => {
  /** The settings.json of the machine as herdr wires it: entries of another integration that must survive. */
  const HERDR_CLAUDE = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.claude/hooks/herdr-agent-state.sh' session", timeout: 10 }] }] } };
  const HERDR_CODEX = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.codex/herdr-agent-state.sh' session", timeout: 10 }] }] } };
  let home: string | undefined;

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "h811d-home-"));
    mkdirSync(join(home!, ".claude", "hooks"), { recursive: true });
    mkdirSync(join(home!, ".codex", "hooks"), { recursive: true });
    writeFileSync(join(home!, ".claude", "settings.json"), JSON.stringify(HERDR_CLAUDE, null, 2) + "\n");
    writeFileSync(join(home!, ".codex", "hooks.json"), JSON.stringify(HERDR_CODEX, null, 2) + "\n");
    const homeWas = process.env.HOME;
    process.env.HOME = home!;
    piece.homeWas = homeWas;
  });
  afterEach(() => {
    if (piece.homeWas !== undefined) process.env.HOME = piece.homeWas;
    if (home) rmSync(home, { recursive: true, force: true });
    home = undefined;
  });

  test("C-5 agent-hooks-install appends beside herdr's entries and writes the script; a second install over what the FIRST wrote leaves the four files as they are", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const claude = JSON.parse(readFileSync(join(home!, ".claude", "settings.json"), "utf8")) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
    const codex = JSON.parse(readFileSync(join(home!, ".codex", "hooks.json"), "utf8")) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
    // herdr's entries are untouched, tmax's are beside them
    expect(claude.hooks.SessionStart!.length).toBe(2);
    expect(claude.hooks.SessionStart![0]!.hooks[0]!.command).toContain("herdr-agent-state.sh");
    expect(claude.hooks.SessionStart![1]!.hooks[0]!.command).toContain("tmax-agent-report.sh");
    expect(claude.hooks.Stop!.length).toBe(1);
    expect(claude.hooks.Stop![0]!.hooks[0]!.command).toContain("tmax-agent-report.sh");
    expect(codex.hooks.SessionStart!.length).toBe(2);
    expect(codex.hooks.SessionStart![1]!.hooks[0]!.command).toContain("tmax-agent-report.sh");
    // the script exists and names its agent
    const script = readFileSync(join(home!, ".claude", "hooks", "tmax-agent-report.sh"), "utf8");
    expect(script).toContain("TMAX_AGENT_SOCKET");
    expect(readFileSync(join(home!, ".codex", "hooks", "tmax-agent-report.sh"), "utf8")).toContain("TMAX_AGENT_SOCKET");
    // a second install over the files the FIRST install wrote leaves them byte for byte. (This alone is a weak
    // witness: it stayed green on an installer that rewrote the config each time, because the rewrite gave the
    // same bytes back. The row after this one is the one that sees the rewrite: a file in the layout of the USER.)
    const files = [".claude/settings.json", ".codex/hooks.json", ".claude/hooks/tmax-agent-report.sh", ".codex/hooks/tmax-agent-report.sh"];
    const before = files.map((file) => readFileSync(join(home!, file), "utf8"));
    executeTlisp(piece.ed, "(agent-hooks-install)");
    expect(files.map((file) => readFileSync(join(home!, file), "utf8"))).toEqual(before);
  });

  test("C-5 a config that already carries the entries of tmax in the USER's own layout is not written: an install over it leaves the file byte for byte (four-space indent, a key of the user's, a key the user's settings share with the hooks); a script that differs from the one of tmax is written again", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const script = executeTlisp(piece.ed, "(tmax-agent-hook-path)");
    const dest = join(home!, ".codex", "hooks", "tmax-agent-report.sh");
    // the user's own file: their indentation, their keys, the entry of tmax already there among their hooks
    const own = {
      model: "the-model-of-the-user",
      approval_policy: "on-request",
      hooks: {
        Stop: [{ hooks: [{ type: "command", command: `sh '${dest}' codex`, timeout: 10 }] }],
        SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.codex/herdr-agent-state.sh' session", timeout: 10 }] }, { hooks: [{ type: "command", command: `sh '${dest}' codex` }] }],
      },
    };
    const text = JSON.stringify(own, null, 4) + "\n";
    writeFileSync(join(home!, ".codex", "hooks.json"), text);
    // the script is NOT the one of tmax (an older one): it is written again, and the config is not
    writeFileSync(dest, "#!/bin/sh\n# an older hook of tmax\nexit 0\n");
    const older = readFileSync(dest, "utf8");
    expect(older).not.toBe(String((script as { value?: unknown }).value));
    executeTlisp(piece.ed, "(agent-hooks-install)");
    expect(readFileSync(join(home!, ".codex", "hooks.json"), "utf8")).toBe(text);
    expect(readFileSync(dest, "utf8")).not.toBe(older);
    expect(readFileSync(dest, "utf8")).toContain("TMAX_AGENT_SOCKET");
  });
});

/** ── the daemon of the test's own process ───────────────────────────────────────────────────────────── */

describe("#811 piece 3 — the hook script through the daemon of the test's own process", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "d811d-home-"));
    vault = mkdtempSync(join(tmpdir(), "d811d-vault-"));
    mkdirSync(join(vault!, "bin"));
    // the client the hook script calls: a wrapper that runs the repo's tmaxclient with the bun of this test
    writeFileSync(join(vault!, "bin", "tmaxclient"), `#!/bin/sh\nexec '${BUN}' '${join(REPO, "bin", "tmaxclient")}' "$@"\n`);
    chmodSync(join(vault!, "bin", "tmaxclient"), 0o755);
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    previousCwd = process.cwd();
    process.chdir(vault!);
    server = new TmaxServer(testSocketPath("agent-hooks-811d"), true);
    await server.start();
    agentReportsService.reset();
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
      if (home) rmSync(home, { recursive: true, force: true });
      if (vault) rmSync(vault, { recursive: true, force: true });
    }
  });

  const socketOf = (): string => (server as unknown as { socketPath: string }).socketPath;
  const observer = async (): Promise<{ evalIn: (code: string) => Promise<string>; stop: () => Promise<void> }> => {
    const ed = new RemoteEditor(socketOf());
    await ed.start();
    return {
      evalIn: async (code: string): Promise<string> => String(plain(await (ed as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code }))),
      stop: async (): Promise<void> => { ed.abort(); },
    };
  };
  /** Run the hook script as a hook runs: the agent name as the argument, the hook JSON on stdin, the terminal's env.
   *  ASYNC on purpose: the daemon of the test runs in THIS process, and a synchronous spawn would block its event
   *  loop — the client the hook calls could then never be answered (measured: the request died with the client's
   *  own timeout, the report lost, the daemon's answer EPIPE). The real entry `bin/tmaxclient` is started through
   *  the hook script: its private HOME, TMPDIR and TMAX_SOCKET are typed in the environment of THIS spawn, each by
   *  itself (the standing rule: never the home, the temp folder or the socket of the account). */
  const hook = async (script: string, agent: string, stdin: string, env: Record<string, string>): Promise<{ exit: number; stdout: string }> => {
    const proc = Bun.spawn(["sh", script, agent], {
      env: { ...process.env, PATH: `${join(vault!, "bin")}:${process.env.PATH ?? ""}`, HOME: home!, TMPDIR: vault!, TMAX_SOCKET: socketOf(), ...env },
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
    });
    proc.stdin.write(stdin);
    proc.stdin.end();
    const [stdout, exit] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
    return { exit: exit ?? 1, stdout };
  };

  test("C-1 a terminal of a daemon that names its socket carries TMAX_AGENT_SOCKET and TMAX_AGENT_TERMINAL in its shell's environment", { timeout: 60_000 }, async () => {
    const ed = await observer();
    try {
      const id = await ed.evalIn("(shell-start)");
      expect(id.startsWith("term-")).toBe(true);
      const out = join(vault!, "env.txt");
      await ed.evalIn(`(shell-send ${lisp(id)} ${lisp(`env > ${out}\r`)})`);
      await waitFor(() => { try { return readFileSync(out, "utf8"); } catch { return ""; } }, (text) => text.includes("TMAX_AGENT_SOCKET"), "the env of the shell");
      const text = readFileSync(out, "utf8");
      expect(text).toContain(`TMAX_AGENT_SOCKET=${socketOf()}`);
      expect(text).toMatch(new RegExp(`TMAX_AGENT_TERMINAL=${id}`));
    } finally { await ed.stop(); }
  });

  test("C-2 the hook script delivers SessionStart and Stop through the daemon; a payload that is not JSON records nothing; with the environment unset it writes nothing; the script exits 0 in every case", { timeout: 90_000 }, async () => {
    const ed = await observer();
    try {
      const id = await ed.evalIn("(shell-start)");
      const script = await ed.evalIn("(tmax-agent-hook-path)");
      expect(script.endsWith("agent-report.sh")).toBe(true);
      const env = { TMAX_AGENT_SOCKET: socketOf(), TMAX_AGENT_TERMINAL: id };
      const start = await hook(script, "claude", JSON.stringify({ session_id: "s-live", hook_event_name: "SessionStart" }), env);
      expect(start.exit).toBe(0);
      const stop = await hook(script, "claude", JSON.stringify({ session_id: "s-live", hook_event_name: "Stop" }), env);
      expect(stop.exit).toBe(0);
      // the store keeps ONE report by terminal — the newest: the stop after the session-start, the session bound
      await waitFor(() => ed.evalIn(`(hashmap-get (agent-reports ${lisp(id)}) "event")`), (event) => event === "stop", "the newest report the stop");
      expect(await ed.evalIn(`(hashmap-get (agent-reports ${lisp(id)}) "session")`)).toBe("s-live");
      // a payload that is not JSON: nothing recorded, exit 0 (a hook never fails the agent)
      const bad = await hook(script, "claude", "not json", env);
      expect(bad.exit).toBe(0);
      expect(await ed.evalIn(`(hashmap-get (agent-reports ${lisp(id)}) "event")`)).toBe("stop");
      // no environment: the hook is harmless, nothing written, nothing recorded
      const quiet = await hook(script, "claude", JSON.stringify({ session_id: "s-none", hook_event_name: "SessionStart" }), {});
      expect(quiet.exit).toBe(0);
      expect(await ed.evalIn(`(hashmap-get (agent-reports ${lisp(id)}) "session")`)).toBe("s-live");
    } finally { await ed.stop(); }
  });

  test("C-4 the daemon keeps the session across a restart", { timeout: 90_000 }, async () => {
    const first = await observer();
    const id = await first.evalIn("(shell-start)");
    const script = await first.evalIn("(tmax-agent-hook-path)");
    await hook(script, "claude", JSON.stringify({ session_id: "s-keep", hook_event_name: "SessionStart" }), { TMAX_AGENT_SOCKET: socketOf(), TMAX_AGENT_TERMINAL: id });
    await waitFor(() => first.evalIn("(length (agent-reports))"), (n) => n === "1", "the report on the daemon");
    await first.stop();
    await (server as unknown as { shutdown?: () => Promise<void> })!.shutdown!();
    agentReportsService.reset();
    server = new TmaxServer(testSocketPath("agent-hooks-811d"), true);
    await server.start();
    const second = await observer();
    try {
      expect(await second.evalIn(`(hashmap-get (agent-reports ${lisp(id)}) "session")`)).toBe("s-keep");
    } finally { await second.stop(); }
  });
});
