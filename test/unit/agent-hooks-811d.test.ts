import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { basename, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { DefaultSocketStandIn } from "../helpers/default-socket-standin.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { agentDeps } from "../../src/editor/api/agent-ops.ts";
import { agentReportsService } from "../../src/editor/api/agent-reports.ts";
import { assetInstalled } from "../../src/editor/api/embedded-asset.ts";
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
  // a shell that runs the stand-in claude in the foreground (not by exec: a shell that becomes its program is no
  // program of the family) and prints nothing: a terminal started with it runs an agent and never wrote
  writeFileSync(join(work, "silent-claude"), `#!/bin/sh\n'${join(work, "bin", "claude")}' 60\n`);
  chmodSync(join(work, "silent-claude"), 0o755);
});
let homeWas: string | undefined;
let homeOfRun: string | undefined;
beforeEach(async () => {
  process.env.SHELL = "/bin/sh";
  // a private HOME BEFORE the editor: the service of the reports saves its store under the HOME of the process at
  // every report, and the rows of the first block deliver reports through that service — under the HOME the run
  // came with, the file would be the store of the account
  homeWas = process.env.HOME;
  homeOfRun = mkdtempSync(join(tmpdir(), "h811d-ed-"));
  process.env.HOME = homeOfRun;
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
/** Removes a folder this file made, and only one DIRECTLY under the temp folder of the run: its operand is read
 *  before the removal (a removal never runs on a path that was computed). A folder already gone is nothing to do. */
function removePrivate(path: string | undefined): void {
  if (!path || !existsSync(path)) return;
  if (dirname(realpathSync(path)) !== realpathSync(tmpdir())) throw new Error(`not a folder of this test (not directly under the temp folder): ${path}`);
  rmSync(path, { recursive: true, force: true });
}
afterEach(() => {
  for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${JSON.stringify(id)})`);
  fixture?.dispose();
  fixture = undefined;
  agentDeps.ps = psDefault;
  agentReportsService.reset();
  // the HOME the run came with is put back after the private one is gone (a later block may have put its own over it)
  removePrivate(homeOfRun);
  homeOfRun = undefined;
  if (homeWas !== undefined) process.env.HOME = homeWas; else delete process.env.HOME;
  homeWas = undefined;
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

  test("C-2 the service receives a report: a SessionStart payload binds the session; a Stop payload is kept as its event; nothing else of the payload is kept and NO state is kept — which event ends a turn is the engine's", () => {
    const id = "term-deadbeef";
    deliver("claude", id, { session_id: "s-abc", transcript_path: "/x/y.jsonl", cwd: "/vault", hook_event_name: "SessionStart" }, 1_000);
    deliver("claude", id, { session_id: "s-abc", hook_event_name: "Stop" }, 2_000);
    deliver("codex", "term-c0ffee00", { type: "agent-turn-complete", "turn-id": "t-1" }, 3_000);
    const stop = agentReportsService.reportOf(id)!;
    expect(stop).toMatchObject({ agent: "claude", terminal: id, session: "s-abc", event: "stop" });
    expect(Object.keys(stop).sort()).toEqual(["agent", "event", "received-at", "session", "terminal"]);
    expect(agentReportsService.reportOf("term-c0ffee00")).toMatchObject({ agent: "codex", event: "agent-turn-complete" });
  });

  test("C-2 the service is a mechanism: its CODE names no event and no state (which event ends a turn is a rule about an agent, and that is data of the engine in T-Lisp)", () => {
    const source = readFileSync(join(REPO, "src", "editor", "api", "agent-reports.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(source).not.toMatch(/["'`](stop|turn-complete|agent-turn-complete|session-start|done|SessionStart|SubagentStop)["'`]/);
    expect(source).not.toMatch(/\bstate\b/);
  });

  test("C-2 the session of an earlier report is kept only from a report of the SAME agent: claude binds s-1 on a terminal; a payload of codex without session_id is received; the report says agent codex and session nil", () => {
    const id = "term-two-agents";
    deliver("claude", id, { session_id: "s-1", hook_event_name: "SessionStart" });
    deliver("codex", id, { hook_event_name: "Stop" });
    expect(agentReportsService.reportOf(id)).toMatchObject({ agent: "codex", session: null, event: "stop" });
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

  test("C-3 the label names who answers: a report that maps no state leaves the label of the screen; a report that stands is named in it; a terminal that NEVER WROTE keeps its report standing", { timeout: 60_000 }, async () => {
    const id = await withStandIn();
    feed(id, `\x1b]0;${BUSY_TITLE}\x07`);
    await sleep(100);
    expect(agentOf(id)).toMatchObject({ status: "working", label: "osc_title_working" });
    deliver("claude", id, { session_id: "s-1", hook_event_name: "SessionStart" });
    expect(agentOf(id)).toMatchObject({ status: "working", label: "osc_title_working", session: "s-1" });
    deliver("claude", id, { session_id: "s-1", hook_event_name: "Stop" });
    expect(agentOf(id)).toMatchObject({ status: "done", label: "report:stop" });
    // a terminal whose shell is the stand-in claude and prints nothing: it never wrote (output-ago nil), and
    // what it reported stands — nothing on the screen is newer than the report
    const shellBefore = process.env.SHELL;
    process.env.SHELL = join(piece.work, "silent-claude");
    try {
      const quiet = String(plain(executeTlisp(piece.ed, `(shell ${JSON.stringify(join(piece.work, "one"))})`)));
      expect(quiet.startsWith("term-")).toBe(true);
      opened.push(quiet);
      // the program of the terminal is read first (the stand-in in its family), as the other rows read it; THEN
      // that it never wrote (a first read of output-ago is nil before any shell has started: it proves nothing alone)
      const factOf = (key: string): unknown => plain(executeTlisp(piece.ed, `(hashmap-get (terminal-facts ${JSON.stringify(quiet)}) ${JSON.stringify(key)})`));
      await waitFor(() => factOf("programs"), (programs) => Array.isArray(programs) && programs.includes("claude"), "the stand-in in the family of the terminal that never wrote");
      await sleep(400);
      expect(factOf("output-ago")).toBeNull();
      expect(agentOf(quiet)).toMatchObject({ agent: "claude", status: "idle", session: null });
      deliver("claude", quiet, { session_id: "s-quiet", hook_event_name: "Stop" });
      expect(agentOf(quiet)).toMatchObject({ status: "done", label: "report:stop", session: "s-quiet" });
    } finally {
      if (shellBefore === undefined) delete process.env.SHELL; else process.env.SHELL = shellBefore;
    }
  });

  test("C-3 a report counts for the agent that made it ALONE: claude reports s-1; the terminal then runs the codex stand-in; the fact says agent codex and session nil", { timeout: 60_000 }, async () => {
    const id = await withStandIn("claude", 2);
    deliver("claude", id, { session_id: "s-1", hook_event_name: "SessionStart" });
    expect(agentOf(id)).toMatchObject({ agent: "claude", session: "s-1" });
    // the same terminal runs codex now: the session claude bound is not on the fact of codex
    run(id, `${join(piece.bin, "codex")} 60`);
    await waitFor(() => plain(executeTlisp(piece.ed, `(hashmap-get (terminal-facts ${JSON.stringify(id)}) "programs")`)), (programs) => Array.isArray(programs) && programs.includes("codex") && !programs.includes("claude"), "codex alone in the family of the terminal");
    expect(agentOf(id)).toMatchObject({ agent: "codex", session: null });
  });

  test("C-3 which events end a turn is data of the engine: a Stop report and a turn-complete report map done; a SubagentStop maps none", { timeout: 60_000 }, async () => {
    const claude = await withStandIn("claude");
    feed(claude, `\x1b]0;${BUSY_TITLE}\x07`);
    await sleep(100);
    deliver("claude", claude, { session_id: "s-1", hook_event_name: "SubagentStop" });
    expect(agentOf(claude)).toMatchObject({ status: "working", label: "osc_title_working", session: "s-1" });
    deliver("claude", claude, { session_id: "s-1", hook_event_name: "Stop" });
    expect(agentOf(claude)).toMatchObject({ status: "done", label: "report:stop" });
    const codex = await withStandIn("codex");
    deliver("codex", codex, { type: "agent-turn-complete", "turn-id": "t-1" });
    expect(agentOf(codex)).toMatchObject({ agent: "codex", status: "done", label: "report:agent-turn-complete" });
  });

  test("C-4 a store that cannot be written is said ONCE: two reports, one message, and the reports stay in the memory", () => {
    const home = process.env.HOME;
    // a HOME that is a FILE: the folder of the store cannot be made under it
    const notAFolder = join(piece.work, "a-home-that-is-a-file");
    writeFileSync(notAFolder, "not a folder\n");
    process.env.HOME = notAFolder;
    const said: string[] = [];
    const errorOf = console.error;
    console.error = (...words: unknown[]): void => { said.push(words.map(String).join(" ")); };
    try {
      deliver("claude", "term-unwritable-1", { session_id: "s-1", hook_event_name: "SessionStart" });
      deliver("claude", "term-unwritable-2", { session_id: "s-2", hook_event_name: "SessionStart" });
    } finally {
      console.error = errorOf;
      process.env.HOME = home;
    }
    expect(said.filter((line) => line.includes("the store could not be written"))).toHaveLength(1);
    expect(agentReportsService.reports().map((report) => report.terminal).sort()).toEqual(["term-unwritable-1", "term-unwritable-2"]);
  });

  test("C-4 the store is written under the private HOME of the row, never under the HOME the run came with", () => {
    const storeOf = (h: string): string => join(h, ".config", "tmax", "agent-reports.json");
    const theirs = storeOf(homeWas ?? "/no-home-of-the-run");
    const theirsBefore = existsSync(theirs) ? statSync(theirs).mtimeMs : "absent";
    deliver("claude", "term-store-home", { session_id: "s-home", hook_event_name: "SessionStart" });
    expect(JSON.parse(readFileSync(storeOf(homeOfRun!), "utf8"))).toMatchObject([{ terminal: "term-store-home", session: "s-home" }]);
    expect(existsSync(theirs) ? statSync(theirs).mtimeMs : "absent").toBe(theirsBefore);
  });

  test("C-1 an editor that names no socket gives its terminals NEITHER variable, even when its own environment carries both (an editor started inside a terminal of tmax)", { timeout: 60_000 }, async () => {
    const was = { socket: process.env.TMAX_AGENT_SOCKET, terminal: process.env.TMAX_AGENT_TERMINAL };
    process.env.TMAX_AGENT_SOCKET = "/tmp/the-socket-of-another-tmax/s";
    process.env.TMAX_AGENT_TERMINAL = "term-of-another-tmax";
    try {
      // an editor built AFTER the variables are in the environment of the process, as an editor of a test is
      fixture?.dispose();
      fixture = await createEditorFixture({ initialContent: FORTY });
      piece.ed = fixture.editor;
      const id = await terminalIn(join(piece.work, "one"));
      const out = join(piece.work, "env-of-a-terminal-of-an-editor-without-socket.txt");
      run(id, `env > ${out}`);
      await waitFor(() => { try { return readFileSync(out, "utf8"); } catch { return ""; } }, (text) => text.includes("SHELL="), "the env of the shell");
      expect(readFileSync(out, "utf8")).not.toMatch(/TMAX_AGENT_(SOCKET|TERMINAL)=/);
    } finally {
      if (was.socket === undefined) delete process.env.TMAX_AGENT_SOCKET; else process.env.TMAX_AGENT_SOCKET = was.socket;
      if (was.terminal === undefined) delete process.env.TMAX_AGENT_TERMINAL; else process.env.TMAX_AGENT_TERMINAL = was.terminal;
    }
  });

  test("C-4 the store survives a restart: save, forget, load — the same session answers", () => {
    const id = "term-persist-1";
    deliver("claude", id, { session_id: "s-keep", hook_event_name: "SessionStart" }, 1_000);
    agentReportsService.save();
    agentReportsService.reset();
    agentReportsService.load();
    expect(agentReportsService.reportOf(id)).toMatchObject({ agent: "claude", session: "s-keep", event: "session-start" });
  });

  test("C-4 an entry of the store that is not a report is not loaded: a file that holds a valid report, a string, a number and a report without its time answers the valid one alone", () => {
    const store = join(homeOfRun!, ".config", "tmax", "agent-reports.json");
    mkdirSync(dirname(store), { recursive: true });
    const valid = { agent: "claude", terminal: "term-kept", session: "s-file", event: "session-start", "received-at": 1 };
    writeFileSync(store, JSON.stringify([valid, "a string", 42, { agent: "claude", terminal: "term-no-time", session: null, event: "stop" }, null]) + "\n");
    agentReportsService.reset();
    agentReportsService.load();
    expect(agentReportsService.reports()).toEqual([valid]);
  });
});

describe("#811 piece 3 — the installer, in a private HOME", () => {
  /** The settings.json of the machine as herdr wires it: entries of another integration that must survive. */
  const HERDR_CLAUDE = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.claude/hooks/herdr-agent-state.sh' session", timeout: 10 }] }] } };
  const HERDR_CODEX = { hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.codex/herdr-agent-state.sh' session", timeout: 10 }] }] } };
  let home: string | undefined;
  /** The error CODE answers, as the editor shows it; "no error" when it answers none. (A handler of condition-case is
   *  bound to `null` for the error of a PRIMITIVE, measured: the message is read from the interpreter itself.) */
  const errorOf = (code: string): string => {
    try { executeTlisp(piece.ed, code); return "no error"; } catch (error) { return error instanceof Error ? error.message : String(error); }
  };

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
    removePrivate(home);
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
    // the entry of tmax names the script by its ABSOLUTE name (the links resolved): a `~` between quotes is
    // opened by the file primitives of tmax alone, not by the shell of an agent (the installer of the first build
    // wrote `sh '~/.claude/hooks/tmax-agent-report.sh' claude`: read in the hooks of a private HOME by the walk
    // of the kit on the real agent)
    const absolute = (rel: string): string => realpathSync(join(home!, rel));
    expect(claude.hooks.SessionStart![1]!.hooks[0]!.command).toBe(`sh '${absolute(".claude/hooks/tmax-agent-report.sh")}' claude`);
    expect(claude.hooks.Stop![0]!.hooks[0]!.command).toBe(`sh '${absolute(".claude/hooks/tmax-agent-report.sh")}' claude`);
    expect(codex.hooks.SessionStart![1]!.hooks[0]!.command).toBe(`sh '${absolute(".codex/hooks/tmax-agent-report.sh")}' codex`);
    expect(claude.hooks.Stop!.length).toBe(1);
    expect(claude.hooks.Stop![0]!.hooks[0]!.command).toContain("tmax-agent-report.sh");
    expect(codex.hooks.SessionStart!.length).toBe(2);
    expect(codex.hooks.SessionStart![1]!.hooks[0]!.command).toContain("tmax-agent-report.sh");
    expect(codex.hooks.Stop!.length).toBe(1);
    expect(codex.hooks.Stop![0]!.hooks[0]!.command).toContain("tmax-agent-report.sh");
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

  test("C-5 a second install writes NOTHING: the four files keep the time of their last change (a file rewritten into the same bytes would be seen here; Codex keeps a trust by hook, and a script that changes is asked for again)", { timeout: 60_000 }, async () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const files = [".claude/settings.json", ".codex/hooks.json", ".claude/hooks/tmax-agent-report.sh", ".codex/hooks/tmax-agent-report.sh"];
    const changed = (): number[] => files.map((file) => statSync(join(home!, file)).mtimeMs);
    const first = changed();
    await sleep(50);
    executeTlisp(piece.ed, "(agent-hooks-install)");
    expect(changed()).toEqual(first);
    // the witness of the row: a file that IS written again gets a new time (the clock of the file system moves)
    writeFileSync(join(home!, ".claude", "settings.json"), readFileSync(join(home!, ".claude", "settings.json"), "utf8"));
    expect(changed()[0]).toBeGreaterThan(first[0]!);
  });

  test("C-5 the FIRST install over a config of a person keeps every other value as it is — an empty object, an empty array, a nested object, an array of pairs: the reader of T-Lisp alone cannot carry them (`{}` comes back `[]`, an array of pairs an object)", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const own = {
      $schema: "https://json.schemastore.org/claude-code-settings.json",
      enabledPlugins: {},
      permissions: { allow: [], deny: ["Bash(rm:*)"] },
      env: { ANTHROPIC_MODEL: "the-model", ANTHROPIC_SMALL_FAST_MODEL: "the-small-one" },
      statusLine: { type: "command", command: "~/.statusline.sh", padding: 0 },
      pairs: [["a", 1], ["b", 2]],
      nothingHere: [],
      hooks: { Notification: [], SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.claude/hooks/herdr-agent-state.sh' session", timeout: 10 }] }] },
    };
    writeFileSync(join(home!, ".claude", "settings.json"), JSON.stringify(own, null, 4) + "\n");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const { hooks, ...rest } = JSON.parse(readFileSync(join(home!, ".claude", "settings.json"), "utf8")) as typeof own;
    const { hooks: hooksBefore, ...restBefore } = own;
    expect(rest).toEqual(restBefore);
    expect(hooks.Notification).toEqual([]);
    expect(hooks.SessionStart).toHaveLength(2);
    expect(hooks.SessionStart![0]).toEqual(hooksBefore.SessionStart[0]);
    expect(hooks.SessionStart![1]!.hooks[0]!.command).toContain("tmax-agent-report.sh");
    expect((hooks as Record<string, unknown>).Stop).toHaveLength(1);
  });

  test("C-5 a config that is not JSON is REFUSED, never replaced: a file with a comment is left byte for byte, and the command answers an error that names it", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const file = join(home!, ".claude", "settings.json");
    const text = "{\n  // the note of the user: these are MY settings\n  \"hooks\": {}\n}\n";
    writeFileSync(file, text);
    const answer = errorOf("(agent-hooks-install)");
    expect(answer).toMatch(/settings\.json/);
    expect(answer).toMatch(/not JSON/);
    expect(readFileSync(file, "utf8")).toBe(text);
  });

  test("C-5 an entry of tmax that is not the entry of today is replaced by it: the entry of the first installer named the script by `~`, which no shell opens (RECORD-811, M-24)", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const file = join(home!, ".claude", "settings.json");
    writeFileSync(file, JSON.stringify({ ...HERDR_CLAUDE, hooks: { ...HERDR_CLAUDE.hooks, Stop: [{ hooks: [{ type: "command", command: "sh '~/.claude/hooks/tmax-agent-report.sh' claude" }] }] } }, null, 2) + "\n");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const claude = JSON.parse(readFileSync(file, "utf8")) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
    expect(claude.hooks.Stop).toHaveLength(1);
    expect(claude.hooks.Stop![0]!.hooks[0]!.command).toBe(`sh '${realpathSync(join(home!, ".claude", "hooks", "tmax-agent-report.sh"))}' claude`);
    expect(claude.hooks.SessionStart).toHaveLength(2);
    expect(claude.hooks.SessionStart![1]!.hooks[0]!.command).toBe(`sh '${realpathSync(join(home!, ".claude", "hooks", "tmax-agent-report.sh"))}' claude`);
  });

  test("C-5 a hook that carries no command (one of the type `prompt') beside herdr's entry: the install succeeds, that hook stays as it was, and the entry of tmax is beside it", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const file = join(home!, ".claude", "settings.json");
    const prompt = { type: "prompt", prompt: "Review the change before every commit" };
    writeFileSync(file, JSON.stringify({ hooks: { SessionStart: [HERDR_CLAUDE.hooks.SessionStart[0], prompt] } }, null, 2) + "\n");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const claude = JSON.parse(readFileSync(file, "utf8")) as { hooks: Record<string, { type?: string; prompt?: string; hooks?: { command?: string }[] }[]> };
    expect(claude.hooks.SessionStart).toHaveLength(3);
    expect(claude.hooks.SessionStart![1]).toEqual(prompt);
    expect(claude.hooks.SessionStart![2]!.hooks![0]!.command).toContain("tmax-agent-report.sh");
  });

  test("C-5 an entry of the PERSON's own that names the script in another shape stays, and the entry of today goes beside it: a redirection after the agent, or another interpreter", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const file = join(home!, ".claude", "settings.json");
    // the path as the person spells it (the entry of today names the same file by the name the system gives it)
    const dest = join(home!, ".claude", "hooks", "tmax-agent-report.sh");
    const mine = (command: string): { hooks: [{ type: string; command: string }] } => ({ hooks: [{ type: "command", command }] });
    const theirs = [mine(`sh '${dest}' claude 2>>~/hook.log`), mine(`bash '${dest}' claude`), mine(`sh '${dest}' claude 'and more'`)];
    writeFileSync(file, JSON.stringify({ hooks: { Stop: theirs } }, null, 2) + "\n");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const claude = JSON.parse(readFileSync(file, "utf8")) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
    expect(claude.hooks.Stop).toHaveLength(4);
    expect(claude.hooks.Stop!.slice(0, 3)).toEqual(theirs);
    expect(claude.hooks.Stop![3]!.hooks[0]!.command).toBe(`sh '${realpathSync(dest)}' claude`);
  });

  test("C-5 a config the person wrote with FOUR spaces keeps them: after an install every line that was in the file is still there, in its order", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const file = join(home!, ".codex", "hooks.json");
    const own = { model: "the-model-of-the-user", hooks: { SessionStart: [{ hooks: [{ type: "command", command: "bash '/herdr/.codex/herdr-agent-state.sh' session", timeout: 10 }] }] } };
    writeFileSync(file, JSON.stringify(own, null, 4) + "\n");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const after = readFileSync(file, "utf8").split("\n");
    // every line of the file of the person is found AFTER the one before it (a line not found ends the search)
    const lines = JSON.stringify(own, null, 4).split("\n");
    let at = 0;
    const missing = lines.findIndex((line) => { const found = after.indexOf(line, at); if (found < 0) return true; at = found + 1; return false; });
    expect(missing).toBe(-1);
    // the new key of tmax is indented as its neighbours: eight spaces, under `hooks` at four; its command at twenty-four
    expect(after).toContainEqual('        "Stop": [');
    const commands = after.filter((line) => line.includes("tmax-agent-report.sh"));
    expect(commands.length).toBeGreaterThan(0);
    expect(commands.every((line) => line.startsWith("                        \"command\": \"sh '"))).toBe(true);
  });

  test("C-5 two entries of an earlier installer under one event both go, and a hook of the USER beside one of them stays: a group that is tmax's alone goes whole, in a mixed group the hook alone goes", { timeout: 60_000 }, () => {
    executeTlisp(piece.ed, "(require-module editor/agents/hooks)");
    const file = join(home!, ".claude", "settings.json");
    // the entry of an earlier installer, three times: the installer's own shape (sh, the path between quotes, the
    // agent alone) with a `~` that no shell opens
    const older = "sh '~/.claude/hooks/tmax-agent-report.sh' claude";
    const mine = { type: "command", command: "echo mine" };
    writeFileSync(file, JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: older }] }, { hooks: [mine, { type: "command", command: older }, { type: "command", command: older }] }] } }, null, 2) + "\n");
    executeTlisp(piece.ed, "(agent-hooks-install)");
    const claude = JSON.parse(readFileSync(file, "utf8")) as { hooks: Record<string, { hooks: { command: string }[] }[]> };
    expect(claude.hooks.Stop).toHaveLength(2);
    expect(claude.hooks.Stop![0]!.hooks).toEqual([mine]);
    expect(claude.hooks.Stop![1]!.hooks[0]!.command).toBe(`sh '${realpathSync(join(home!, ".claude", "hooks", "tmax-agent-report.sh"))}' claude`);
  });

  test("C-5 json-edit-file edits a JSON file by structural edits and writes it ONCE, every other value as it was: a value appended to the array at a path (the object and the array made when missing); an element removed by its index; a file that is not there starts empty", { timeout: 60_000 }, () => {
    const file = join(home!, "a-config-of-a-person.json");
    const before = { a: {}, b: [], c: { d: [1, { e: "" }] }, list: [["x", 1]], hooks: { One: [{ command: "old" }, { command: "keep" }] } };
    writeFileSync(file, JSON.stringify(before, null, 4) + "\n");
    const edits = '((("op" "append") ("at" "hooks" "Two") ("value" (("type" "command") ("command" "new")))) (("op" "append") ("at" "hooks" "One") ("value" (("hooks" ((("type" "command") ("command" "beside"))))))) (("op" "remove") ("at" "hooks" "One") ("index" 0)))';
    expect(plain(executeTlisp(piece.ed, `(json-edit-file ${JSON.stringify(file)} '${edits})`))).toBe(true);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ ...before, hooks: { One: [{ command: "keep" }, { hooks: [{ type: "command", command: "beside" }] }], Two: [{ type: "command", command: "new" }] } });
    // a file that is not there starts empty; a blank file is an empty document
    const fresh = join(home!, "fresh", "new.json");
    expect(plain(executeTlisp(piece.ed, `(json-edit-file ${JSON.stringify(fresh)} '${edits})`))).toBe(true);
    expect((JSON.parse(readFileSync(fresh, "utf8")) as { hooks: Record<string, unknown> }).hooks.Two).toEqual([{ type: "command", command: "new" }]);
    // a BLANK file is an empty document too (a file made empty by an editor that crashed, for one)
    const blank = join(home!, "blank.json");
    writeFileSync(blank, "  \n");
    expect(plain(executeTlisp(piece.ed, `(json-edit-file ${JSON.stringify(blank)} '${edits})`))).toBe(true);
    expect((JSON.parse(readFileSync(blank, "utf8")) as { hooks: Record<string, unknown> }).hooks.Two).toEqual([{ type: "command", command: "new" }]);
  });

  test("C-5 the place of an asset of the binary: written when it is absent, written AGAIN when it holds an older text (a script changed by an upgrade reaches what is installed from it), left alone when it holds the asset; nothing is written when the asset cannot be read", { timeout: 60_000 }, () => {
    const out = join(home!, "cache", "tmax", "the-asset.sh");
    const today = "the asset of today\n";
    expect(assetInstalled(out, () => today)).toBe(out);
    expect(readFileSync(out, "utf8")).toBe(today);
    // it holds the asset: the time of its change does not move
    const changed = statSync(out).mtimeMs;
    expect(assetInstalled(out, () => today)).toBe(out);
    expect(statSync(out).mtimeMs).toBe(changed);
    // it holds an older text: the asset is written again
    writeFileSync(out, "an older asset\n");
    expect(assetInstalled(out, () => today)).toBe(out);
    expect(readFileSync(out, "utf8")).toBe(today);
    // the asset cannot be read: nothing is written, and the error goes on
    const never = join(home!, "cache", "tmax", "never.sh");
    expect(() => assetInstalled(never, () => { throw new Error("the asset is not there"); })).toThrow(/the asset is not there/);
    expect(existsSync(never)).toBe(false);
  });

  test("C-5 json-edit-file REFUSES and writes nothing: a file that is not JSON (a comment), an edit that meets a value of another kind, an index that is not there, an edit that is not well formed", { timeout: 60_000 }, () => {
    const answer = (file: string, edits: string): string => errorOf(`(json-edit-file ${JSON.stringify(file)} '${edits})`);
    const append = (at: string): string => `((("op" "append") ("at" ${at}) ("value" 1)))`;
    // a comment: the reader of T-Lisp would answer nil for it, and take it for an empty document
    const commented = join(home!, "with-a-comment.json");
    const text = "{\n  // mine\n  \"hooks\": {}\n}\n";
    writeFileSync(commented, text);
    expect(String(answer(commented, append('"hooks" "One"')))).toMatch(/not JSON/);
    expect(readFileSync(commented, "utf8")).toBe(text);
    // a value of another kind on the way: `a` is an object, not an array
    const kinds = join(home!, "kinds.json");
    writeFileSync(kinds, '{"a": {"x": 1}, "list": [1, 2]}\n');
    expect(String(answer(kinds, append('"a"')))).toMatch(/not an array/);
    expect(String(answer(kinds, append('"a" "x" "deep"')))).toMatch(/an object was needed/);
    expect(String(answer(kinds, '((("op" "remove") ("at" "list") ("index" 5)))'))).toMatch(/index/);
    expect(String(answer(kinds, '((("op" "append") ("at" "list")))'))).toMatch(/value/);
    expect(String(answer(kinds, '((("op" "replace") ("at" "list") ("value" 1)))'))).toMatch(/op/);
    expect(readFileSync(kinds, "utf8")).toBe('{"a": {"x": 1}, "list": [1, 2]}\n');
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
    // the OTHER name of the client: on a machine where tmax is installed no `tmaxclient` is on the PATH, only the
    // launcher `tmax` (measured, RECORD-811 M-23: under the PATH of the account the hook ended at its guard and wrote
    // nothing). Its own folder: the rows that use it name a PATH with no tmaxclient in it.
    mkdirSync(join(vault!, "bin-tmax"));
    symlinkSync(join(REPO, "bin", "tmax"), join(vault!, "bin-tmax", "tmax"));
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    previousCwd = process.cwd();
    process.chdir(vault!);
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
    }
  });

  /** Starts the daemon of this test when it is not started, and answers its socket: the FIRST step of a row, under
   *  the limit of the ROW. A hook has five seconds of its own, and the start of a daemon takes longer under a load:
   *  the rows that follow a heavy one were red in their beforeEach at a load of 59 and green alone at that load. */
  const daemonSocket = async (): Promise<string> => {
    if (!server) {
      server = new TmaxServer(testSocketPath("agent-hooks-811d"), true);
      await server.start();
      agentReportsService.reset();
    }
    // the daemon that is THERE: a row may have restarted it on a socket of its own
    return (server as unknown as { socketPath: string }).socketPath;
  };
  const socketOf = (): string => {
    if (!server) throw new Error("the daemon of this test is not started: the row calls observer() first");
    return (server as unknown as { socketPath: string }).socketPath;
  };
  /** An observer on the daemon of this test, or on another socket (the stand-in for the default one). */
  const observer = async (socket?: string): Promise<{ evalIn: (code: string) => Promise<string>; stop: () => Promise<void> }> => {
    const ed = new RemoteEditor(socket ?? (await daemonSocket()));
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
  /** The PATH of a child of the rows: the bun of this test (the launcher `bin/tmax` is a script that execs `bun`),
   *  then the folder of the client NAME, then the PATH of the run. */
  const pathWith = (folder: string): string => `${join(BUN, "..")}:${folder}:${process.env.PATH ?? ""}`;
  /** A child with its streams: what `command` printed and how it ended. */
  const spawnOf = async (command: string[], env: Record<string, string>, stdin: string): Promise<{ exit: number; stdout: string; stderr: string }> => {
    const proc = Bun.spawn(command, { env, stdin: "pipe", stdout: "pipe", stderr: "pipe" });
    proc.stdin.write(stdin);
    proc.stdin.end();
    const [stdout, stderr, exit] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text(), proc.exited]);
    return { exit: exit ?? 1, stdout, stderr };
  };
  const hook = async (script: string, agent: string, stdin: string, env: Record<string, string>): Promise<{ exit: number; stdout: string }> => {
    // the environment of the RUN is not the environment of the hook: inside a terminal of tmax the run carries
    // the two variables of ANOTHER daemon — they never reach a hook by the spread of process.env; a row types them
    const { TMAX_AGENT_SOCKET: _socketOfTheRun, TMAX_AGENT_TERMINAL: _terminalOfTheRun, ...inherited } = process.env;
    void _socketOfTheRun; void _terminalOfTheRun;
    const run = await spawnOf(["sh", script, agent], { ...inherited, PATH: pathWith(join(vault!, "bin")), HOME: home!, TMPDIR: vault!, TMAX_SOCKET: socketOf(), ...env }, stdin);
    return { exit: run.exit, stdout: run.stdout };
  };
  /** The session of the report of one terminal as the daemon keeps it, or "none" while there is no report. */
  const sessionVia = (ed: Awaited<ReturnType<typeof observer>>, id: string): Promise<string> => ed.evalIn(`(let ((r (agent-reports ${JSON.stringify(id)}))) (if (null r) "none" (hashmap-get r "session")))`);
  /** The environment of a hook of this test without the socket of the run in it (the hook names its own). */
  const hookEnv = (folder: string, extra: Record<string, string>): Record<string, string> => ({ PATH: pathWith(folder), HOME: home!, TMPDIR: vault!, LANG: process.env.LANG ?? "en_US.UTF-8", ...extra });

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
      // no environment of tmax: the two variables typed EMPTY (never "unset by the run": inside a terminal of
      // tmax the run itself carries them), and TMAX_SOCKET naming ANOTHER socket with a listener — nothing reaches it
      const other = join(vault!, "the-other-s");
      let written = "";
      const otherServer = createServer((connection) => { connection.on("data", (data) => { written += data.toString(); }); });
      await new Promise<void>((resolve) => otherServer.listen(other, () => resolve()));
      try {
        const quiet = await hook(script, "claude", JSON.stringify({ session_id: "s-none", hook_event_name: "SessionStart" }), { TMAX_AGENT_SOCKET: "", TMAX_AGENT_TERMINAL: "", TMAX_SOCKET: other });
        expect(quiet.exit).toBe(0);
        expect(written).toBe("");
      } finally { await new Promise<void>((resolve) => otherServer.close(() => resolve())); }
      expect(await ed.evalIn(`(hashmap-get (agent-reports ${lisp(id)}) "session")`)).toBe("s-live");
    } finally { await ed.stop(); }
  });

  test("C-2 the hook reaches the daemon with no tmaxclient on the PATH: it calls the launcher `tmax`, which hands the verb to its client (a machine where tmax is installed has that name alone)", { timeout: 90_000 }, async () => {
    const ed = await observer();
    try {
      const id = await ed.evalIn("(shell-start)");
      const script = await ed.evalIn("(tmax-agent-hook-path)");
      // the PATH holds `tmax` (the launcher bin/tmax of this tree) and NO tmaxclient: the shape of an installed tmax
      const env = { ...process.env, PATH: pathWith(join(vault!, "bin-tmax")), HOME: home!, TMPDIR: vault!, TMAX_SOCKET: socketOf(), TMAX_AGENT_SOCKET: socketOf(), TMAX_AGENT_TERMINAL: id };
      expect(Bun.spawnSync(["/bin/sh", "-c", "command -v tmaxclient"], { env }).exitCode).not.toBe(0);
      expect(Bun.spawnSync(["/bin/sh", "-c", "command -v tmax"], { env }).stdout.toString().trim()).toBe(join(vault!, "bin-tmax", "tmax"));
      // the read says "none" while no report is there: the row ends on its own wait, not on an error of the eval
      const sessionOf = (id: string): Promise<string> => ed.evalIn(`(let ((r (agent-reports ${lisp(id)}))) (if (null r) "none" (hashmap-get r "session")))`);
      expect(await sessionOf(id)).toBe("none");
      const start = await spawnOf(["sh", script, "claude"], env, JSON.stringify({ session_id: "s-launcher", hook_event_name: "SessionStart" }));
      expect(start.exit).toBe(0);
      await waitFor(() => sessionOf(id), (session) => session === "s-launcher", "the report delivered through the launcher");
      expect(await ed.evalIn(`(hashmap-get (agent-reports ${lisp(id)}) "event")`)).toBe("session-start");
    } finally { await ed.stop(); }
  });

  test("C-2 `tmax --agent-report` is a call of the client's door: it delivers to the daemon its socket names, and where nobody listens it starts nothing (no daemon, no socket file, no lock)", { timeout: 90_000 }, async () => {
    const ed = await observer();
    try {
      const id = await ed.evalIn("(shell-start)");
      const trio = { HOME: home!, TMPDIR: vault!, LANG: process.env.LANG ?? "en_US.UTF-8" };
      const words = ["--not-private", "--agent-report", "--agent", "claude", "--terminal", id];
      const payload = JSON.stringify({ session_id: "s-by-tmax", hook_event_name: "SessionStart" });
      // the read says "none" while no report is there
      const sessionOf = (): Promise<string> => ed.evalIn(`(let ((r (agent-reports ${lisp(id)}))) (if (null r) "none" (hashmap-get r "session")))`);
      // the launcher bin/tmax of this tree, the settings typed in its env, the socket the daemon of this test listens on
      const delivered = await spawnOf(["/bin/bash", join(REPO, "bin", "tmax"), ...words], { ...trio, PATH: pathWith(join(vault!, "bin")), TMAX_SOCKET: socketOf() }, payload);
      expect(delivered.stderr).toBe("");
      await waitFor(() => sessionOf(), (session) => session === "s-by-tmax", "the report delivered through tmax");
      // a socket where nobody listens: the call fails, and nothing is started for it
      const nobody = join(vault!, "nobody-s");
      const refused = await spawnOf(["/bin/bash", join(REPO, "bin", "tmax"), ...words], { ...trio, PATH: pathWith(join(vault!, "bin")), TMAX_SOCKET: nobody }, payload);
      expect(refused.exit).not.toBe(0);
      expect(refused.stderr).toMatch(/not running|cannot reach|ECONNREFUSED|ENOENT/);
      await sleep(1_500);
      expect(existsSync(nobody)).toBe(false);
      expect(existsSync(`${nobody}.lock`)).toBe(false);
      expect(await sessionOf()).toBe("s-by-tmax");
    } finally { await ed.stop(); }
  });

  test("C-2 the hook writes ONLY to the socket the terminal names: with TMAX_SOCKET naming ANOTHER socket in the environment of the hook, the report reaches the daemon that named the terminal — through tmaxclient and through tmax — and the other socket is never written to", { timeout: 90_000 }, async () => {
    const ed = await observer();
    // the other socket: a listener that keeps every byte it is sent and answers nothing
    const other = join(vault!, "other-s");
    let written = "";
    const otherServer = createServer((connection) => { connection.on("data", (data) => { written += data.toString(); }); });
    await new Promise<void>((resolve) => otherServer.listen(other, () => resolve()));
    try {
      const id = await ed.evalIn("(shell-start)");
      const script = await ed.evalIn("(tmax-agent-hook-path)");
      for (const folder of [join(vault!, "bin"), join(vault!, "bin-tmax")]) {
        const session = `s-only-${basename(folder)}`;
        const run = await spawnOf(["sh", script, "claude"], hookEnv(folder, { TMAX_SOCKET: other, TMAX_AGENT_SOCKET: socketOf(), TMAX_AGENT_TERMINAL: id }), JSON.stringify({ session_id: session, hook_event_name: "SessionStart" }));
        expect(run.exit).toBe(0);
        await waitFor(() => sessionVia(ed, id), (s) => s === session, `the report on the daemon that named the terminal (the client of ${basename(folder)})`);
      }
      expect(written).toBe("");
    } finally { await new Promise<void>((resolve) => otherServer.close(() => resolve())); await ed.stop(); }
  });

  test("C-2 the terminal of the USER'S OWN EDITOR: on the socket that is the default one (a stand-in for it), with no TMAX_SOCKET in the environment of the hook, the report is delivered by --not-private alone", { timeout: 90_000 }, async () => {
    const standIn = DefaultSocketStandIn.reserve();
    let own: TmaxServer | undefined;
    try {
      own = new TmaxServer(standIn.socket, true);
      await own.start();
      const ed = await observer(standIn.socket);
      try {
        const id = await ed.evalIn("(shell-start)");
        const script = await ed.evalIn("(tmax-agent-hook-path)");
        const run = await spawnOf(["sh", script, "claude"], hookEnv(join(vault!, "bin-tmax"), { ...standIn.env(), TMAX_AGENT_SOCKET: standIn.socket, TMAX_AGENT_TERMINAL: id }), JSON.stringify({ session_id: "s-own-editor", hook_event_name: "SessionStart" }));
        expect(run.exit).toBe(0);
        await waitFor(() => sessionVia(ed, id), (s) => s === "s-own-editor", "the report on the daemon of the default socket");
      } finally { await ed.stop(); }
    } finally {
      try { await (own as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.(); } catch { /* already gone */ }
      own = undefined;
      standIn.clear();
      standIn.release();
    }
  });

  test("C-2 the three guards of the hook: without the socket of the terminal, without its id, without the agent, the hook starts NO client and ends 0", { timeout: 60_000 }, async () => {
    const ed = await observer();
    try {
      const id = await ed.evalIn("(shell-start)");
      const script = await ed.evalIn("(tmax-agent-hook-path)");
      // both names of the client are a canary: a script that writes that it was called
      const canary = join(vault!, "canary");
      mkdirSync(canary);
      for (const name of ["tmaxclient", "tmax"]) { writeFileSync(join(canary, name), `#!/bin/sh\necho "${name}\\n" >> '${join(canary, "called")}'\nexit 0\n`); chmodSync(join(canary, name), 0o755); }
      const called = join(canary, "called");
      const both = { TMAX_AGENT_SOCKET: socketOf(), TMAX_AGENT_TERMINAL: id };
      const payload = JSON.stringify({ session_id: "s-guard", hook_event_name: "SessionStart" });
      const noSocket = await spawnOf(["sh", script, "claude"], hookEnv(canary, { ...both, TMAX_AGENT_SOCKET: "" }), payload);
      const noTerminal = await spawnOf(["sh", script, "claude"], hookEnv(canary, { ...both, TMAX_AGENT_TERMINAL: "" }), payload);
      const noAgent = await spawnOf(["sh", script], hookEnv(canary, both), payload);
      expect([noSocket.exit, noTerminal.exit, noAgent.exit]).toEqual([0, 0, 0]);
      expect(existsSync(called)).toBe(false);
      expect(await sessionVia(ed, id)).toBe("none");
    } finally { await ed.stop(); }
  });

  test("C-2 the hook READS its stdin before it ends at a guard: a payload bigger than a pipe (2 MB) written to a hook without the agent is taken whole — the write ends and the hook exits 0; a hook that ends with its stdin unread hands its writer a closed pipe", { timeout: 60_000 }, async () => {
    // a transcript of an agent is megabytes: the hook gets it whole on its stdin, also when it has nothing to deliver
    const script = join(REPO, "hooks", "agent-report.sh");
    const payload = JSON.stringify({ session_id: "s-big", hook_event_name: "SessionStart", transcript_path: "/nowhere", transcript: "x".repeat(2_000_000) });
    const proc = Bun.spawn(["sh", script], { env: hookEnv(join(vault!, "bin"), {}), stdin: "pipe", stdout: "pipe", stderr: "pipe" });
    let written = "the write did not end";
    const first = proc.stdin.write(payload);
    // more than a pipe holds is written in parts: the answer is a promise, refused when the reader is gone
    if (first instanceof Promise) await first.then(() => { written = "the write ended"; }, (e: Error) => { written = `the write was refused: ${e.message}`; });
    else written = "the write ended";
    try { proc.stdin.end(); } catch (e) { written += `; end: ${(e as Error).message}`; }
    const [stderr, exit] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
    expect([written, exit, stderr]).toEqual(["the write ended", 0, ""]);
  });

  test("C-2 the client refuses --agent-report without --agent and without --terminal before anything is sent; through tmaxclient and through tmax", { timeout: 60_000 }, async () => {
    const ed = await observer();
    try {
      const trio = { HOME: home!, TMPDIR: vault!, LANG: process.env.LANG ?? "en_US.UTF-8", TMAX_SOCKET: socketOf() };
      const payload = JSON.stringify({ session_id: "s-refused", hook_event_name: "SessionStart" });
      const byClient = await spawnOf([BUN, join(REPO, "bin", "tmaxclient"), "--agent-report", "--terminal", "term-nobody"], { ...trio, PATH: pathWith(join(vault!, "bin")) }, payload);
      const byTmax = await spawnOf(["/bin/bash", join(REPO, "bin", "tmax"), "--agent-report", "--agent", "claude"], { ...trio, PATH: pathWith(join(vault!, "bin")) }, payload);
      expect(byClient.exit).toBe(1);
      expect(byClient.stderr).toContain("--agent-report requires --agent and --terminal");
      expect(byTmax.exit).toBe(1);
      expect(byTmax.stderr).toContain("--agent-report requires --agent and --terminal");
      expect(await ed.evalIn("(length (agent-reports))")).toBe("0");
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

/** ── the reference ─────────────────────────────────────────────────────────────────────────────────── */

describe("#811 piece 3 — the reference", () => {
  const flat = (text: string): string => text.replace(/\s+/g, " ");
  /** The text of an entry of the reference: from its FIRST line, named exactly, to `@end deffn`, one blank between two words. */
  const entry = (source: string, kind: string, name: string): string => {
    const at = new RegExp(`^@deffn ${kind} ${name}( |\\n)`, "m").exec(source)?.index ?? -1;
    return at < 0 ? "" : flat(source.slice(at, source.indexOf("\n@end deffn", at)));
  };
  const CALLED: [string, string][] = [["Command", "agent-hooks-install"], ["Function", "json-edit-file"], ["Function", "agent-reports"], ["Function", "tmax-agent-hook-path"]];

  test("C-5 the reference has an entry for each of the four callables of the piece, named exactly, and the .info is built from it", () => {
    const source = readFileSync(join(REPO, "docs", "tmax", "tlisp.texinfo"), "utf8");
    const info = readFileSync(join(REPO, "docs", "tmax", "tlisp.info"), "utf8");
    for (const [kind, name] of CALLED) {
      expect([kind, name, entry(source, kind, name).length > 40]).toEqual([kind, name, true]);
      // the BUILT manual holds the entry under the head of its line in the source (@r{…} unwrapped)
      const args = new RegExp(`^@deffn ${kind} ${name}(.*)$`, "m").exec(source)![1]!.trim().replace(/@r\{([^}]*)\}/g, "$1");
      expect([name, info.includes(` -- ${kind}: ${name}${args ? ` ${args}` : ""}\n`)]).toEqual([name, true]);
    }
  });

  test("C-5 the entries say what the rows proved: the config of a person is edited, never rewritten; the hook reads its shape; Codex asks for trust", () => {
    const source = readFileSync(join(REPO, "docs", "tmax", "tlisp.texinfo"), "utf8");
    const install = entry(source, "Command", "agent-hooks-install");
    for (const said of [
      "are never touched, and no other value of a config is changed",
      "the arrays of the hooks are edited through @code{json-edit-file}",
      "a file that already carries the entries is left exactly as it is",
      "replaced by the entry of today",
      "left as it is, and the command fails with an error that names it",
      "writes only where the terminal's environment names the socket of its daemon",
      "@code{tmaxclient} when it is on the @env{PATH}, and the launcher @code{tmax} otherwise",
      "known by its shape",
      "the file keeps its own indentation",
      "When a config is refused, the script stays beside it; no entry calls it.",
      "Codex asks you to review the hooks before it runs them the first time",
    ]) expect([said, install.includes(said)]).toEqual([said, true]);
    for (const [kind, name, said] of [
      ["Function", "json-edit-file", "in the indentation of the file itself"],
      ["Function", "json-edit-file", "message ends with @samp{nothing was written}: the file is left as it is."],
      ["Function", "agent-reports", "keeps the one the SAME agent reported before on that terminal"],
      ["Function", "agent-reports", "What an event means is not here"],
      ["Function", "tmax-agent-hook-path", "@file{~/.cache/tmax/agent-report.sh}"],
      ["Function", "tmax-agent-hook-path", "again when the binary carries another text"],
      ["Function", "agent-of-terminal", "the one the report of the agent maps while that report is the newest signal of its terminal"],
      ["Function", "agent-of-terminal", "A report made by ANOTHER agent on the same terminal is not read"],
    ] as [string, string, string][]) expect([name, said, entry(source, kind, name).includes(said)]).toEqual([name, said, true]);
  });
});
