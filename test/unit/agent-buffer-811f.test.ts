import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import { restoreClientEnv, startTuiInPty } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createBoolean, createList, createString } from "../../src/tlisp/values.ts";
import { agentDeps, type ProcessTableAnswer } from "../../src/editor/api/agent-ops.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #811, piece 5 — the buffer of the agents and its slow timer (SPEC-811-agents-buffer.md).
 * `SPC x A` opens `*Agents*`: one row by agent that runs in a terminal — its program, its state, the view of its
 * terminal, its folder. While the buffer is shown a tick keeps the rows up to date without stopping the editor:
 * the table of processes is read in the background, the rules run for one changed agent by tick, and nothing wakes
 * when the buffer is not shown. Enter shows the view, `k` asks and ends, `g` reads again, `q` closes.
 *
 * Two halves. The first drives the editor of the process: the terminals are REAL (a shell in a pseudo-terminal
 * running a program NAMED claude — a link to sleep — so that the real table of processes tells it), and the screens
 * are the moments of a real Claude Code (test/fixtures/terminal-811b/claude-real-811b.json), fed to the terminal.
 * A row that must tell agents apart, or count the reads, gives the table of processes itself (`agentDeps.ps`);
 * the read in the background answers the table the synchronous read answered last (`agentDeps.psAsync`), after a
 * pause. The second half drives the path a user takes: the daemon of the test's own process on a private socket
 * (never the default socket of the machine), the real terminal client in a pseudo-terminal, a private HOME made
 * BEFORE the editor.
 */

const REPO = join(import.meta.dir, "../..");
const COLS = 120, ROWS = 30;
const FORTY = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n") + "\n";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const q = (text: string): string => JSON.stringify(text);
type Moment = { title: string | null; lines: string[] };
const momentOf = (name: string): Moment => {
  const paper = JSON.parse(readFileSync(join(REPO, "test/fixtures/terminal-811b/claude-real-811b.json"), "utf8")) as { moments: Moment[] };
  const moment = paper.moments.find((m) => (m as { name?: string }).name === name);
  if (!moment) throw new Error(`no moment ${name} in the fixture`);
  return moment;
};
/** A turn at work: the title carries a braille glyph and the footer says a turn runs. */
const AT_WORK = momentOf("working");
/** The box of the prompt, at rest. */
const AT_REST = momentOf("prompt");
/** What a terminal is fed to show MOMENT: the screen cleared and drawn, then its title set. */
const screenOf = (moment: Moment): string => `\x1b[H\x1b[2J${moment.lines.join("\r\n")}\r\n\x1b]2;${moment.title}\x07`;

async function waitFor<T>(read: () => T | Promise<T>, ok: (value: T) => boolean, what: string, ms = 15_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const value = await read();
    if (ok(value)) return value;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}; the last value: ${JSON.stringify(value)}`);
    await sleep(50);
  }
}
const managerOf = (ed: Editor): TerminalManager => (ed as unknown as { apiContext?: { terminalManager?: TerminalManager } }).apiContext?.terminalManager!;

interface Piece { ed: Editor; work: string; bin: string; alpha: string; beta: string }
let piece: Piece;
let fixture: { editor: Editor; dispose: () => void } | undefined;
let shellWas: string | undefined;
let cwdWas: string | undefined;
const opened: string[] = [];
const psDefault = agentDeps.ps;
const psAsyncDefault = agentDeps.psAsync;
/** How many times the table of processes was read on the thread of the editor, and in the background, since the last zero. */
let reads = 0;
let readsInBackground = 0;
/** The table the test gives (undefined: the real one) and the last table a synchronous read answered. */
let given: (() => ProcessTableAnswer | undefined) | undefined;
let lastTable: ProcessTableAnswer | undefined;
/** Whether the read in the background fails (answers nothing). */
let backgroundFails = false;
/** How many times the rules asked a pattern, since the last zero. */
let patterns = 0;
/** How many times the rules asked for a screen, since the last zero. */
let screens = 0;

beforeAll(() => {
  shellWas = process.env.SHELL;
  cwdWas = process.cwd();
  const work = mkdtempSync(join(tmpdir(), "a811f-"));
  mkdirSync(join(work, "bin"));
  mkdirSync(join(work, "alpha"));
  mkdirSync(join(work, "beta"));
  symlinkSync("/bin/sleep", join(work, "bin", "claude"));
  piece = { ed: undefined as unknown as Editor, work, bin: join(work, "bin"), alpha: join(work, "alpha"), beta: join(work, "beta") };
});
beforeEach(async () => {
  process.env.SHELL = "/bin/sh";
  fixture = await createEditorFixture({ initialContent: FORTY });
  piece.ed = fixture.editor;
  // the table of the editor: counted; given by a row, or the real one
  agentDeps.ps = () => {
    reads++;
    const answer = given ? given() : psDefault();
    lastTable = answer;
    return answer;
  };
  // the read in the background: the table a synchronous read answered last, after a pause; never the real `ps`
  agentDeps.psAsync = async () => {
    readsInBackground++;
    await sleep(15);
    return backgroundFails ? undefined : lastTable;
  };
});
afterAll(() => {
  if (shellWas === undefined) delete process.env.SHELL; else process.env.SHELL = shellWas;
  process.chdir(cwdWas!);
  const root = piece?.work;
  if (root) {
    if (!realpathSync(root).startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("a811f-")) throw new Error(`not a folder of this test: ${root}`);
    rmSync(root, { recursive: true, force: true });
  }
});
afterEach(() => {
  // the timer of the buffer is stopped before the editor is thrown away: a chain left armed would tick on
  // a dead editor for the rest of the run
  try { executeTlisp(piece.ed, "(editor/agents/buffer/agent-timer-stop)"); } catch { /* the editor of a row that replaced it is gone */ }
  for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${q(id)})`);
  fixture?.dispose();
  fixture = undefined;
  agentDeps.ps = psDefault;
  agentDeps.psAsync = psAsyncDefault;
  given = undefined;
  lastTable = undefined;
  backgroundFails = false;
});

const L = (code: string): unknown => plain(executeTlisp(piece.ed, code));
const text = (): string => String(L("(buffer-text)"));
const lines = (): string[] => text().split("\n");
const status = (): string => String(L("(editor-status)"));
const current = (): string => String(L("(buffer-current)"));
const feed = (id: string, moment: Moment): void => { managerOf(piece.ed).get(id)!.feed(screenOf(moment)); };

/** A terminal opened in FOLDER by the primitive `shell`; its id. */
async function terminalIn(folder: string): Promise<string> {
  const id = String(L(`(shell ${q(folder)})`));
  expect(id.startsWith("term-")).toBe(true);
  opened.push(id);
  managerOf(piece.ed).resize(id, COLS, ROWS);
  await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (shown) => /[%$#] ?$/.test(shown.trimEnd()) || shown.includes("$ "), "the prompt of the shell");
  return id;
}
/** Run COMMAND in the shell of the terminal ID, as a person types it. */
const run = (id: string, command: string): void => { executeTlisp(piece.ed, `(shell-send ${q(id)} ${q(command + "\r")})`); };
/** A terminal whose shell runs a program named claude for a minute; its id. */
async function agentTerminal(folder = piece.alpha, moment: Moment = AT_WORK): Promise<string> {
  const id = await terminalIn(folder);
  run(id, `${join(piece.bin, "claude")} 60`);
  await waitFor(() => L(`(hashmap-get (terminal-facts ${q(id)}) "programs")`), (programs) => Array.isArray(programs) && programs.includes("claude"), "claude in the family of the terminal");
  feed(id, moment);
  await sleep(30);
  return id;
}
/** The table of processes given by the test: each terminal named runs the PROGRAM it is given. */
function tableOf(...rows: [string, string][]): void {
  const pids = new Map(rows.map(([id]) => [id, managerOf(piece.ed).get(id)!.pty.pid]));
  given = () => ({ status: 0, stdout: rows.map(([id, program]) => `${pids.get(id)! + 1000} ${pids.get(id)!} ${program}`).join("\n") + "\n", stderr: "" });
}
/** A view of the terminal ID, registered by hand as `terminal-view-make` does; the name of the view. */
const viewOf = (id: string, name: string): string => {
  executeTlisp(piece.ed, `(progn (buffer-create ${q(name)}) (buffer-set-read-only t ${q(name)}) (terminal-view-register ${q(name)} ${q(id)}))`);
  return name;
};
/** Press SPC x A: the buffer of the agents. */
async function open(): Promise<void> {
  for (const key of [" ", "x", "A"]) await piece.ed.handleKey(key);
  await sleep(30);
}
/** One tick by hand, with no timer left armed: what the timer would do once. */
const tick = (): void => { L("(progn (editor/agents/buffer/agent-timer-stop) (editor/agents/buffer/agent-tick) (editor/agents/buffer/agent-timer-stop) nil)"); };
/** The states of the rows of the buffer, under the header. */
const states = (): string[] => lines().slice(1).filter((row) => row.trim() !== "").map((row) => row.trim().split(/\s{2,}/)[1] ?? "");
/** The ids of the agents of the buffer (the rows in their order). */
const agentsNow = (): { id: string; agent: string; status: string }[] => L("(agent-of-terminal)") as { id: string; agent: string; status: string }[];
/** Count the patterns the rules ask: regexp-test is replaced in the editor of this test by the same test with a counter. */
function countPatterns(): void {
  piece.ed.getInterpreter().defineBuiltin("regexp-test", (args) => {
    patterns++;
    const flags = args.length === 3 ? (args[2]!.value as string) : "";
    return Either.right(createBoolean(new RegExp(args[0]!.value as string, `u${flags}`).test(args[1]!.value as string)));
  });
}
/** Count the reads of a screen the engine asks: shell-get-lines is replaced in the editor of this test by the same
 * read with a counter (the lines as the terminal holds them, each without its trailing blanks). */
function countScreens(): void {
  piece.ed.getInterpreter().defineBuiltin("shell-get-lines", (args) => {
    screens++;
    const shown = managerOf(piece.ed).getVisibleLines(args[0]!.value as string);
    return Either.right(createList(shown.map((line) => createString(line.replace(/[ \t]+$/, "")))));
  });
}
/** Open the buffer with N agents at work whose table is given; their ids (the helper of the rows of the timer;
 * hoisted to the level of the module: the rows of the round stand in the describe after it). */
async function agentsAtWork(n: number): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < n; i++) ids.push(await agentTerminal(i % 2 === 0 ? piece.alpha : piece.beta, AT_WORK));
  tableOf(...ids.map((id) => [id, "claude"] as [string, string]));
  L("(editor/agents/buffer/agent-timer-stop)");
  await open();
  return ids;
}
/** The agent on the row the cursor is on, read from the buffer: its program. */
/** The agents without the time since the last output (a number that changes with the clock). */
const withoutAgo = (value: unknown): unknown => (value as Record<string, unknown>[]).map((agent) => { const copy = { ...agent }; delete copy["output-ago"]; return copy; });
const rowProgram = (): string => (lines()[Number(L("(cursor-line)"))] ?? "").trim().split(/\s{2,}/)[0] ?? "";

describe("#811 piece 5 — C-6, C-7: the read in the background and the rules that keep what did not change", () => {
  test("C-6 terminal-facts-last is nil before any read; terminal-facts-refresh starts ONE read, answers nil to a second while the first is on its way, and runs its form once when the table answered; the facts then are those of that table as the terminals are now", { timeout: 60_000 }, async () => {
    // before any read of the table: the facts of the table read last are nil
    expect(L("(terminal-facts-last)")).toBeNull();
    const a = await agentTerminal(piece.alpha, AT_REST);
    const before = L("(terminal-facts-last)");
    reads = 0;
    L('(defvar probe-forms 0)');
    expect(L(`(terminal-facts-refresh "(setq probe-forms (+ probe-forms 1))")`)).toBe(true);
    expect(L(`(terminal-facts-refresh "(setq probe-forms (+ probe-forms 10))")`)).toBeNull();
    expect(readsInBackground).toBe(1);
    // the read is on its way: the table read last is the one before and nothing has run
    expect(withoutAgo(L("(terminal-facts-last)"))).toEqual(withoutAgo(before));
    expect(L("probe-forms")).toBe(0);
    await waitFor(() => L("probe-forms"), (n) => n === 1, "the form of the read run once");
    const agents = L("(editor/agents/state/agents-of-facts (terminal-facts-last))") as { id: string; title: string }[];
    expect(agents.map((agent) => agent.id)).toEqual([a]);
    expect(agents[0]!.title).toBe(AT_REST.title as string);
    // the title changed since the table was answered: the facts of the table read last read the terminal NOW
    feed(a, AT_WORK);
    await sleep(20);
    expect((L("(terminal-facts-last)") as { title: string }[])[0]!.title).toBe(AT_WORK.title as string);
    expect(reads).toBe(0);
  });

  test("C-6 the editor is not stopped by the read: a form evaluated while a read of 300 ms is on its way is answered at once", { timeout: 60_000 }, async () => {
    agentDeps.psAsync = async () => { readsInBackground++; await sleep(300); return { status: 0, stdout: "", stderr: "" }; };
    L('(defvar probe-forms 0)');
    const at = performance.now();
    L(`(terminal-facts-refresh "(setq probe-forms (+ probe-forms 1))")`);
    expect(L("(+ 1 2)")).toBe(3);
    const answered = performance.now() - at;
    expect(L("probe-forms")).toBe(0);
    await waitFor(() => L("probe-forms"), (n) => n === 1, "the form of the read run once");
    console.log(`C-6 a form answered ${Math.round(answered)} ms after the read was asked, which took ${Math.round(performance.now() - at)} ms`);
    expect(answered).toBeLessThan(100);
  });

  test("C-6 a read in the background that fails leaves the table before it, and runs its form all the same; the synchronous terminal-facts keeps its table as the last one", { timeout: 60_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_REST);
    const b = await terminalIn(piece.beta);
    run(b, `${join(piece.bin, "claude")} 60`);
    await waitFor(() => (L("(terminal-facts)") as unknown[]).length, (n) => n === 2, "two terminals in the facts");
    tableOf([a, "claude"]);
    expect((L("(agent-of-terminal)") as unknown[]).length).toBe(1);
    expect((L("(terminal-facts-last)") as unknown[]).length).toBe(2);
    backgroundFails = true;
    L('(defvar probe-forms 0)');
    expect(L(`(terminal-facts-refresh "(setq probe-forms (+ probe-forms 1))")`)).toBe(true);
    await waitFor(() => L("probe-forms"), (n) => n === 1, "the form of the read run once");
    // the table of the failed read is not the last one: that of the synchronous read is
    expect((L("(editor/agents/state/agents-of-facts (terminal-facts-last))") as unknown[]).map((agent) => (agent as { id: string }).id)).toEqual([a]);
  });

  test("C-7 agents-of-facts answers what agent-of-terminal answers; a screen that did not change is not read again by the rules, one that changed is; with one-changed at most one changed agent is read again by call and an agent with no state yet always is", { timeout: 60_000 }, async () => {
    countPatterns();
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const b = await agentTerminal(piece.beta, AT_REST);
    tableOf([a, "claude"], [b, "claude"]);
    patterns = 0;
    const first = L("(agent-of-terminal)") as { id: string; status: string }[];
    const firstPatterns = patterns;
    expect(first.map((agent) => [agent.id, agent.status])).toEqual([[a, "working"], [b, "idle"]]);

    patterns = 0;
    expect(withoutAgo(L("(agent-of-terminal)"))).toEqual(withoutAgo(first));
    expect(patterns).toBe(0);
    patterns = 0;
    expect(withoutAgo(L("(editor/agents/state/agents-of-facts (terminal-facts))"))).toEqual(withoutAgo(first));
    expect(patterns).toBe(0);
    // both screens change: with ONE-CHANGED nil both are read again
    feed(a, AT_REST);
    feed(b, AT_WORK);
    await sleep(30);
    patterns = 0;
    expect((L("(agent-of-terminal)") as { id: string; status: string }[]).map((agent) => agent.status)).toEqual(["idle", "working"]);
    expect(patterns).toBeGreaterThan(0);
    const twoRead = patterns;
    // both change again: with ONE-CHANGED the first alone is read again, then the second
    feed(a, AT_WORK);
    feed(b, AT_REST);
    await sleep(30);
    patterns = 0;
    let agents = L("(editor/agents/state/agents-of-facts (terminal-facts) t)") as { id: string; status: string }[];
    // the first alone is read again: the second keeps the state read last (working) until the next call
    expect(agents.map((agent) => agent.status)).toEqual(["working", "working"]);
    expect(patterns).toBeGreaterThan(0);
    expect(patterns).toBeLessThan(twoRead);
    patterns = 0;
    agents = L("(editor/agents/state/agents-of-facts (terminal-facts) t)") as typeof agents;
    expect(agents.map((agent) => agent.status)).toEqual(["working", "idle"]);
    expect(patterns).toBeGreaterThan(0);
    patterns = 0;
    expect((L("(editor/agents/state/agents-of-facts (terminal-facts) t)") as { status: string }[]).map((agent) => agent.status)).toEqual(["working", "idle"]);
    expect(patterns).toBe(0);
    // a title alone changes the state; a progress alone would too
    patterns = 0;
    feed(a, AT_REST);
    await sleep(30);
    expect((L("(agent-of-terminal)") as { status: string }[])[0]!.status).toBe("idle");
    expect(patterns).toBeGreaterThan(0);
    console.log(`C-7 the patterns the rules asked: two agents first ${firstPatterns}; two read again ${twoRead}; one of two ${patterns} at the call before`);
    expect(firstPatterns).toBeGreaterThan(0);
    // the manifests change: every kept state is forgotten
    L("(agent-manifests-set agent-manifests)");
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBeGreaterThan(0);
  });
});

  test("C-6 the table the read in the background answered is the one terminal-facts-last answers, even when it holds a terminal NO synchronous read ever saw: the row that sees the line that keeps it", { timeout: 60_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_REST);
    const b = await terminalIn(piece.beta);
    expect(a).toBeDefined();
    // the read in the background brings a table OF ITS OWN: the second terminal runs the program named claude
    // there, and no synchronous read ever saw it
    const pidOfB = managerOf(piece.ed).get(b)!.pty.pid;
    agentDeps.psAsync = async () => { readsInBackground++; return { status: 0, stdout: pidOfB + 1000 + " " + pidOfB + " claude\n", stderr: "" }; };
    reads = 0;
    L('(defvar probe-forms 0)');
    expect(L('(terminal-facts-refresh "(setq probe-forms (+ probe-forms 1))")')).toBe(true);
    await waitFor(() => L("probe-forms"), (n) => n === 1, "the form of the read run once");
    // the facts of the table read last name the second terminal, and only it, as an agent
    const agents = L("(editor/agents/state/agents-of-facts (terminal-facts-last))") as { id: string }[];
    expect(agents.map((agent) => agent.id)).toEqual([b]);
    expect((L("(terminal-facts-last)") as { programs: string[] }[]).some((fact) => fact.programs.includes("claude"))).toBe(true);
    expect((L("(terminal-facts-last)") as unknown[]).length).toBe(2);
    expect(reads).toBe(0);
  });

  test("C-6 the read in the background is the REAL child read when no stand-in is given: its form runs and the terminal is in the facts it brought", { timeout: 60_000 }, async () => {
    const a = await terminalIn(piece.alpha);
    run(a, join(piece.bin, "claude") + " 60");
    // the program of the terminal is in the table before the read is asked: the read is not to race its spawn
    await waitFor(() => L(`(hashmap-get (terminal-facts ${q(a)}) "programs")`), (programs) => Array.isArray(programs) && programs.includes("claude"), "claude in the family of the terminal", 15_000);
    agentDeps.psAsync = psAsyncDefault;
    reads = 0;
    readsInBackground = 0;
    L('(defvar probe-forms 0)');
    expect(L('(terminal-facts-refresh "(setq probe-forms (+ probe-forms 1))")')).toBe(true);
    await waitFor(() => L("probe-forms"), (n) => n === 1, "the form of the real read run", 15_000);
    await waitFor(() => (L("(terminal-facts-last)") as { programs: string[] }[]).some((fact) => fact.programs.includes("claude")), (ok) => ok === true, "the terminal in the facts of the real read", 15_000);
    expect(reads).toBe(0);
  });

  test("C-7 a progress alone that changed is read again, and programs alone that changed are: the screen kept", { timeout: 60_000 }, async () => {
    countPatterns();
    const a = await agentTerminal(piece.alpha, AT_WORK);
    tableOf([a, "claude"]);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBeGreaterThan(0);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBe(0);
    // the progress alone: an OSC 9;4 fed to the terminal, the screen kept
    managerOf(piece.ed).get(a)!.feed("\x1b]9;4;build;4\x07");
    await sleep(30);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBeGreaterThan(0);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBe(0);
    // the programs alone: the table names another program, the screen kept
    tableOf([a, "codex"]);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBeGreaterThan(0);
    // the title alone: an OSC 2 fed to the terminal, the screen kept
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBe(0);
    managerOf(piece.ed).get(a)!.feed("\x1b]2;Another title of the terminal\x07");
    await sleep(30);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBeGreaterThan(0);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBe(0);
  });

  test("C-7 the agents not in a call keep their kept state: one agent read by id, the others are not read again by the look that follows", { timeout: 60_000 }, async () => {
    countPatterns();
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const b = await agentTerminal(piece.beta, AT_WORK);
    tableOf([a, "claude"], [b, "claude"]);
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBeGreaterThan(0);
    // the re-read of k is a call with ONE fact, and nothing changed on its screen: the kept state answers it
    patterns = 0;
    L("(agent-of-terminal " + q(a) + ")");
    expect(patterns).toBe(0);
    // the look that follows: the kept state of the agent that was not in the call is still there (F-7)
    patterns = 0;
    L("(agent-of-terminal)");
    expect(patterns).toBe(0);
  });

  test("C-6 a read in the background asked BEFORE a synchronous read and answered AFTER it does not replace the table the synchronous read kept", { timeout: 60_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_REST);
    const pid = managerOf(piece.ed).get(a)!.pty.pid;
    const table = (program: string): ProcessTableAnswer => ({ status: 0, stdout: `${pid + 1000} ${pid} ${program}\n`, stderr: "" });
    // the read in the background is held 300 ms and will answer claude
    agentDeps.psAsync = async () => { await sleep(300); return table("claude"); };
    expect(L('(terminal-facts-refresh "(+ 1 2)")')).toBe(true);
    // meanwhile the synchronous read answers codex and keeps its table
    given = () => table("codex");
    expect(L(`(hashmap-get (terminal-facts ${q(a)}) "programs")`)).toEqual(["codex"]);
    await sleep(450);
    // the read in the background has answered: the table kept is still the one of the synchronous read, the newer
    expect(L('(hashmap-get (car (terminal-facts-last)) "programs")')).toEqual(["codex"]);
  });

describe("#811 piece 5 — C-2 to C-5: the buffer and its keys, in the editor of the process", () => {
  const cell = (text: string, width: number): string => text + " ".repeat(Math.max(2, width - text.length + 2));

  test("C-2 the buffer: read-only, not modified, in its mode; a header and one row by agent in the order of the terminals — the program, the state, the view or a dash, the folder; the table is read ONCE at the opening", { timeout: 60_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const b = await agentTerminal(piece.beta, AT_REST);
    tableOf([a, "claude"], [b, "codex"]);
    const shell = await terminalIn(join(piece.work, "alpha"));
    viewOf(a, "*terminal*<7>");
    reads = 0;
    await open();
    expect(current()).toBe("*Agents*");
    expect(L("(editor-mode)")).toBe("normal");
    expect(L("(major-mode-get)")).toBe("agent-buffer-mode");
    expect(L("(buffer-read-only-p)")).toBe(true);
    expect(L("(buffer-modified-p)")).toBe(false);
    expect(lines().slice(0, -1)).toEqual([
      "Agents: 2  (Enter the view, k ends, n/p a row, g reads again, q closes)",
      `${cell("claude", 8)}${cell("working", 8)}${cell("*terminal*<7>", 8)}${piece.alpha}`,
      `${cell("codex", 8)}${cell("idle", 8)}${cell("-", 8)}${piece.beta}`,
    ]);
    expect(L("(cursor-line)")).toBe(1);
    expect(reads).toBe(1);
    expect(shell).toBeDefined();
  });

  test("C-2 with no agent the buffer opens with the one line and the cursor on it", { timeout: 60_000 }, async () => {
    await terminalIn(piece.alpha);
    await open();
    expect([current(), text(), L("(cursor-line)")]).toEqual(["*Agents*", "No agent runs in a terminal.\n", 0]);
  });

  test("C-3 Enter on a row shows the view of its terminal — the normal state, the cursor on its last line — and i there gives the keys back; Enter on the header does nothing", { timeout: 60_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const view = viewOf(a, "*terminal*<7>");
    await open();
    await piece.ed.handleKey("Enter");
    expect([current(), L("(editor-mode)"), L("(major-mode-get)")]).toEqual([view, "normal", "terminal-view-mode"]);
    expect(Number(L("(+ (cursor-line) 1)"))).toBe(Number(L("(buffer-line-count)")));
    expect(text().split("\n").length).toBeGreaterThan(5);
    await piece.ed.handleKey("i");
    expect([L("(editor-mode)"), L("(shell-active-terminal-id)")]).toEqual(["terminal", a]);
    executeTlisp(piece.ed, "(shell-exit)");
    await open();
    executeTlisp(piece.ed, "(cursor-move 0 0)");
    await piece.ed.handleKey("Enter");
    expect([current(), L("(cursor-line)"), L("(editor-mode)")]).toEqual(["*Agents*", 0, "normal"]);
  });

  test("C-3 a terminal with no view gets the keys; a terminal that ended starts nothing and the status line says so; a view whose buffer is gone is no view", { timeout: 60_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const view = viewOf(a, "*terminal*<7>");
    executeTlisp(piece.ed, `(buffer-kill ${q(view)})`);
    tableOf([a, "claude"]);
    await open();
    await piece.ed.handleKey("Enter");
    expect([L("(editor-mode)"), L("(shell-active-terminal-id)")]).toEqual(["terminal", a]);
  });

  test("C-3 a terminal that ended starts nothing and the status line says so", { timeout: 60_000 }, async () => {
    const c = await agentTerminal(piece.beta, AT_WORK);
    tableOf([c, "claude"]);
    await open();
    await managerOf(piece.ed).kill(c);
    opened.splice(opened.indexOf(c), 1);
    await piece.ed.handleKey("Enter");
    expect([L("(editor-mode)"), L("(shell-active-terminal-id)"), current()]).toEqual(["normal", null, "*Agents*"]);
    expect(status()).toContain("No terminal is running");
  });

  test("C-4 k asks once, naming the agent and its folder, on an empty input: only y ends the terminal and everything it started; the row leaves; Enter on nothing, Escape, n and yes end nothing", { timeout: 90_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_WORK);
    tableOf([a, "claude"]);
    await open();
    const runs = (): boolean => managerOf(piece.ed).get(a)!.alive;
    const ask = async (): Promise<void> => { await piece.ed.handleKey("k"); await sleep(20); };
    const answer = async (typed: string): Promise<void> => { for (const ch of typed) await piece.ed.handleKey(ch); await piece.ed.handleKey("Enter"); await sleep(20); };
    await ask();
    expect(L("(minibuffer-active)")).toBe(true);
    expect(String(L('(hashmap-get (minibuffer-state-get) "prompt")'))).toBe(`End claude in .../${basename(piece.work)}/alpha? Type y: `);
    expect(String(L('(hashmap-get (minibuffer-state-get) "input")'))).toBe("");
    await piece.ed.handleKey("\x1b");
    expect([L("(minibuffer-active)"), runs(), current()]).toEqual([false, true, "*Agents*"]);
    for (const typed of ["", "n", "yes"]) {
      await ask();
      expect(L("(minibuffer-active)")).toBe(true);
      await answer(typed);
      expect([L("(minibuffer-active)"), runs(), current(), L("(editor-mode)")], JSON.stringify(typed)).toEqual([false, true, "*Agents*", "normal"]);
      if (typed === "n") expect(status()).toContain("Not ended");
    }
    const pidOfA = managerOf(piece.ed).get(a)!.pty.pid;
    await ask();
    await answer("y");
    await waitFor(() => runs(), (alive) => alive === false, "the terminal ended");
    expect(L(`(agent-of-terminal ${q(a)})`)).toBeNull();
    // the stand-in is gone from the REAL table of processes: the pid of the pty names no line
    given = undefined;
    await waitFor(() => String(agentDeps.ps()?.stdout ?? ""), (text) => !text.includes(" " + pidOfA + " "), "the stand-in gone from the real table", 10_000);
    expect(L(`(agent-of-terminal ${q(a)})`)).toBeNull();
    tick();
    await sleep(60);
    expect(lines().slice(0, -1)).toEqual(["No agent runs in a terminal."]);
  });

  test("C-4 the question is bound to its opening: a handler called by hand ends nothing; a question cancelled and then answered by hand ends nothing; a question for one agent replaced by the question for another ends the second alone", { timeout: 90_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const b = await agentTerminal(piece.beta, AT_REST);
    tableOf([a, "claude"], [b, "claude"]);
    const runs = (id: string): boolean => managerOf(piece.ed).get(id)!.alive;
    L('(editor/agents/buffer/agent-buffer-end-accept "y")');
    await open();
    L('(editor/agents/buffer/agent-buffer-end-accept "y")');
    expect([runs(a), runs(b)]).toEqual([true, true]);
    await piece.ed.handleKey("k");
    await sleep(20);
    expect(String(L('(hashmap-get (minibuffer-state-get) "prompt")'))).toBe(`End claude in .../${basename(piece.work)}/alpha? Type y: `);
    await piece.ed.handleKey("\x1b");
    L('(editor/agents/buffer/agent-buffer-end-accept "y")');
    expect([runs(a), runs(b)]).toEqual([true, true]);
    // the cursor on the row of b: its question replaces the one for a that was cancelled
    await piece.ed.handleKey("n");
    expect(L("(cursor-line)")).toBe(2);
    await piece.ed.handleKey("k");
    await sleep(20);
    expect(String(L('(hashmap-get (minibuffer-state-get) "prompt")'))).toBe(`End claude in .../${basename(piece.work)}/beta? Type y: `);
    for (const ch of "y") await piece.ed.handleKey(ch);
    await piece.ed.handleKey("Enter");
    await waitFor(() => runs(b), (alive) => alive === false, "the second terminal ended");
    expect(runs(a)).toBe(true);
    expect(status()).toContain(`Ended claude in ${piece.beta}`);
  });

  test("C-4 at y the terminal must still run, alive, the program the question named in the folder it named: a terminal that now runs another program is refused and one that ended is refused", { timeout: 90_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const b = await agentTerminal(piece.beta, AT_REST);
    tableOf([a, "claude"], [b, "claude"]);
    await open();
    await piece.ed.handleKey("k");
    await sleep(20);
    // the program of the terminal changed while the question was open
    tableOf([a, "codex"]);
    await piece.ed.handleKey("y");
    await piece.ed.handleKey("Enter");
    await sleep(30);
    expect(managerOf(piece.ed).get(a)!.alive).toBe(true);
    expect(status()).toContain("Not ended: that terminal no longer runs claude");
    tableOf([a, "claude"], [b, "claude"]);
    await piece.ed.handleKey("n");
    await piece.ed.handleKey("k");
    await sleep(20);
    // the agent ended while its question was open
    await managerOf(piece.ed).kill(b);
    opened.splice(opened.indexOf(b), 1);
    await piece.ed.handleKey("y");
    await piece.ed.handleKey("Enter");
    await sleep(30);
    expect(L(`(agent-of-terminal ${q(b)})`)).toBeNull();
    expect(status()).toContain("Not ended");
    // on the header k opens nothing
    executeTlisp(piece.ed, "(cursor-move 0 0)");
    await piece.ed.handleKey("k");
    expect([L("(minibuffer-active)"), status()]).toEqual([false, "No agent on this line"]);
  });

  test("C-5 g reads everything again now — the table once — and the cursor stays on the row of the same agent, on the row it moved to; n and p move between the rows and stop at the first and the last; q kills the buffer and stops the timer", { timeout: 90_000 }, async () => {
    const a = await agentTerminal(piece.alpha, AT_WORK);
    const b = await agentTerminal(piece.beta, AT_WORK);
    const c = await agentTerminal(join(piece.work, "alpha"), AT_WORK);
    tableOf([a, "claude"], [b, "claude"], [c, "claude"]);
    L("(editor/agents/buffer/agent-tick-ms-set 40)");
    await open();
    for (const key of ["n", "n", "n", "n"]) await piece.ed.handleKey(key);
    expect(L("(cursor-line)")).toBe(3);
    for (const key of ["p", "p", "p", "p"]) await piece.ed.handleKey(key);
    expect(L("(cursor-line)")).toBe(1);
    await piece.ed.handleKey("n");
    expect(L("(cursor-line)")).toBe(2);
    expect(rowProgram()).toBe("claude");
    feed(b, AT_REST);
    await sleep(30);
    reads = 0;
    await piece.ed.handleKey("g");
    expect(reads).toBe(1);
    expect(states()).toEqual(["working", "idle", "working"]);
    expect(L("(cursor-line)")).toBe(2);
    // the first agent ends (the timer is stopped: the rows change at g alone); its row leaves at g and the cursor
    // follows its row (the second agent), now on the line before
    L("(editor/agents/buffer/agent-timer-stop)");
    await managerOf(piece.ed).kill(a);
    opened.splice(opened.indexOf(a), 1);
    await piece.ed.handleKey("g");
    expect(lines().slice(1, -1).map((row) => row.trim().split(/\s{2,}/).at(-1))).toEqual([piece.beta, join(piece.work, "alpha")]);
    expect(L("(cursor-line)")).toBe(1);
    // q: the buffer is gone and the timer is stopped
    await piece.ed.handleKey("q");
    expect(L('(member "*Agents*" (buffer-list))')).toBeNull();
    expect(current()).not.toBe("*Agents*");
    executeTlisp(piece.ed, '(progn (buffer-create "*Agents*") (buffer-switch "*Agents*") (buffer-set-read-only nil) (buffer-append "MARK") nil)');
    await sleep(400);
    expect(text()).toContain("MARK");
  });

  test("C-5 q gives back the buffer that was shown when the buffer of the agents opened, its cursor where it was; opened again while it is shown, the first buffer is kept with the cursor it had there; when that buffer is gone *scratch* is shown", { timeout: 60_000 }, async () => {
    const file = current();
    executeTlisp(piece.ed, "(cursor-move 5 3)");
    await open();
    expect(current()).toBe("*Agents*");
    await piece.ed.handleKey("q");
    expect([current(), L("(cursor-line)"), L("(cursor-column)"), L('(member "*Agents*" (buffer-list))')]).toEqual([file, 5, 3, null]);
    // opened again while the buffer of the agents is shown: the buffer before is the one of the first opening
    await open();
    await open();
    await piece.ed.handleKey("q");
    expect([current(), L("(cursor-line)"), L("(cursor-column)"), L('(member "*Agents*" (buffer-list))')]).toEqual([file, 5, 3, null]);
    // the buffer before is gone: *scratch* is shown
    executeTlisp(piece.ed, '(progn (buffer-create "gone") (buffer-switch "gone") (cursor-move 2 1) nil)');
    await open();
    executeTlisp(piece.ed, '(progn (buffer-kill "gone") (buffer-switch "*Agents*") (editor/agents/buffer/agent-timer-stop) nil)');
    await piece.ed.handleKey("q");
    expect([current(), L("(cursor-line)"), L('(member "*Agents*" (buffer-list))')]).toEqual(["*scratch*", 0, null]);
    // q by hand where no buffer of the agents stands: nothing is opened and nothing changes; the timer answers nil
    executeTlisp(piece.ed, `(buffer-switch ${q(file)})`);
    expect([L("(editor/agents/buffer/agent-buffer-quit)"), current(), L("(editor/agents/buffer/agent-timer-stop)"), L("(editor/agents/buffer/agent-tick)"), L("(editor/agents/buffer/agent-tick-ms-set 1000)"), L("(editor/agents/buffer/agent-read-ms-set 5000)")]).toEqual([null, file, null, null, null, null]);
  });
});

  test("C-3 a terminal that ended starts nothing even with its view in the buffer list: the status line says so and the buffer of the agents is shown", { timeout: 60_000 }, async () => {
    const c = await agentTerminal(piece.beta, AT_WORK);
    const view = viewOf(c, "*terminal*<7>");
    tableOf([c, "claude"]);
    await open();
    await managerOf(piece.ed).kill(c);
    opened.splice(opened.indexOf(c), 1);
    await piece.ed.handleKey("Enter");
    expect([current(), L("(editor-mode)")]).toEqual(["*Agents*", "normal"]);
    expect(status()).toContain("No terminal is running");
    expect(Array.isArray(L("(member " + q(view) + " (buffer-list))"))).toBe(true);
  });

describe("#811 piece 5 — C-8, C-9: the timer", () => {
  /** A line at the end of the buffer: it stays while no tick writes, and goes when one does. */
  const mark = (): void => { executeTlisp(piece.ed, '(progn (buffer-set-read-only nil) (buffer-append "MARK") (buffer-set-read-only t) (set-buffer-modified-p nil) nil)'); };

  test("C-8 a tick reads every screen once, has at most ONE changed agent read again by its rules, and writes nothing when no line would change; a state that changed is on the buffer within one tick by changed agent", { timeout: 90_000 }, async () => {
    countPatterns();
    const [a, b, c] = (await agentsAtWork(3)).map((id) => id as string) as [string, string, string];
    expect(states()).toEqual(["working", "working", "working"]);
    mark();
    patterns = 0;
    tick();
    expect(text()).toContain("MARK");
    expect(patterns).toBe(0);
    feed(a, AT_REST);
    feed(b, AT_REST);
    await sleep(30);
    patterns = 0;
    tick();
    expect(text()).not.toContain("MARK");
    expect(states()).toEqual(["idle", "working", "working"]);
    expect(patterns).toBeGreaterThan(0);
    patterns = 0;
    tick();
    expect(states()).toEqual(["idle", "idle", "working"]);
    expect(patterns).toBeGreaterThan(0);
    // both changed agents are read: a tick with nothing changed asks no pattern
    patterns = 0;
    tick();
    expect(states()).toEqual(["idle", "idle", "working"]);
    expect(patterns).toBe(0);
    expect([a, b, c].length).toBe(3);
  });

  test("C-8 the table is read in the background when the last is old: an agent that started is on the buffer and one that ended leaves it, without a read on the thread of the editor", { timeout: 90_000 }, async () => {
    L("(editor/agents/buffer/agent-read-ms-set 400)");
    const a = (await agentsAtWork(1))[0]!;
    reads = 0;
    readsInBackground = 0;
    // the table was read at the opening: a look right after asks for nothing
    tick();
    expect(readsInBackground).toBe(0);
    // a second agent starts while the buffer is shown: the next tick asks for the table, the read answers, the row is there
    given = undefined;
    const b = await agentTerminal(piece.beta, AT_REST);
    await sleep(450);
    tableOf([a, "claude"], [b, "claude"]);
    reads = 0;
    readsInBackground = 0;
    tick();
    expect(readsInBackground).toBe(1);
    await waitFor(() => states(), (value) => value.length === 2, "the row of the agent that started", 5_000);
    expect(states()).toEqual(["working", "idle"]);
    expect(reads).toBe(0);
    // an agent ends: its row leaves at the next tick, with the table read last (its terminal is no longer alive)
    await managerOf(piece.ed).kill(b);
    opened.splice(opened.indexOf(b), 1);
    tick();
    await sleep(60);
    tick();
    expect(states()).toEqual(["working"]);
    expect(reads).toBe(0);
  });

  test("C-8 the timer runs by itself while the buffer is shown; it does no work while a prompt is open and goes on after it; after the buffer stops to be shown NO tick runs: the screens read are counted", { timeout: 90_000 }, async () => {
    countScreens();
    L("(editor/agents/buffer/agent-tick-ms-set 40)");
    const file = current();
    const a = (await agentsAtWork(1))[0]!;
    feed(a, AT_REST);
    await waitFor(() => states(), (value) => value[0] === "idle", "the row kept up to date by the timer", 5_000);
    feed(a, AT_WORK);
    await waitFor(() => states(), (value) => value[0] === "working", "the row kept up to date again", 5_000);
    // a prompt is open over the buffer: the tick looks at nothing
    L('(defun probe-accept (answer) nil)');
    executeTlisp(piece.ed, '(read-from-minibuffer "Probe: " "" "probe-history" "probe-accept")');
    feed(a, AT_REST);
    await sleep(300);
    expect(states()).toEqual(["working"]);
    await piece.ed.handleKey("\x1b");
    await waitFor(() => states(), (value) => value[0] === "idle", "the row kept up to date after the prompt", 5_000);
    // the buffer stops to be shown: the chain ends
    executeTlisp(piece.ed, `(buffer-switch-silent ${q(file)})`);
    // ten ticks of 40 ms pass: no screen is read (a tick would read the one agent's)
    screens = 0;
    await sleep(400);
    expect(screens).toBe(0);
    feed(a, AT_WORK);
    executeTlisp(piece.ed, '(buffer-switch-silent "*Agents*")');
    mark();
    await sleep(400);
    expect([states()[0], text().includes("MARK")]).toEqual(["idle", true]);
    // a key of the buffer arms the timer again
    await piece.ed.handleKey("n");
    await waitFor(() => states(), (value) => value[0] === "working", "the row kept up to date by the timer armed again", 5_000);
  });


  test("C-9 the cost of a tick, with 1, 2, 4 and 8 agents: the time of each tick is printed (the number of the record is read under the lock)", { timeout: 180_000 }, async () => {
    let ticks = 0;
    for (const n of [1, 2, 4, 8]) {
      try { executeTlisp(piece.ed, "(editor/agents/buffer/agent-timer-stop)"); } catch { /* no editor yet */ }
      fixture?.dispose();
      fixture = await createEditorFixture({ initialContent: FORTY });
      piece.ed = fixture.editor;
      agentDeps.ps = () => { reads++; const answer = given ? given() : psDefault(); lastTable = answer; return answer; };
      agentDeps.psAsync = async () => { readsInBackground++; await sleep(15); return backgroundFails ? undefined : lastTable; };
      for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${q(id)})`);
      given = undefined;
      lastTable = undefined;
      const ids = (await agentsAtWork(n)) as string[];
      const times: number[] = [];
      for (let i = 0; i < ids.length + 3; i++) {
        feed(ids[i % ids.length]!, i % 2 === 0 ? AT_REST : AT_WORK);
        await sleep(20);
        const at = performance.now();
        L("(editor/agents/buffer/agent-tick)");
        times.push(performance.now() - at);
      }
      ticks += times.length;
      const sorted = [...times].sort((x, y) => x - y);
      const mean = times.reduce((x, y) => x + y, 0) / times.length;
      const median = sorted[Math.floor(sorted.length / 2)]!;
      // the budget of one frame in a second, read at the median: 60 x the median against the interval of the tick (1000 ms)
      console.log(`C-9 ${n} agent(s) at work, a changed screen before each tick: the tick takes median ${median.toFixed(1)} ms, mean ${mean.toFixed(1)} ms, max ${sorted.at(-1)!.toFixed(1)} ms (60 x the median = ${(median * 60).toFixed(0)} ms of the interval of 1000 ms: ${median * 60 <= 1000 ? "within" : "OVER"} the budget)`);
    }
    // the ticks of the last count (eight agents) were measured; the number of the record is read under the lock
    expect(ticks).toBeGreaterThan(0);
  });
});

describe("#811 piece 5 — C-10: the manual of the editor and the reference", () => {
  const MANUAL = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8");
  const BUILT = readFileSync(join(REPO, "docs/tmax/tmax.info"), "utf8");
  const REFERENCE = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8");
  const REFERENCE_BUILT = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");
  /** The callables of the piece: its kind in the reference, and its line as the code spells it. */
  const CALLABLES: [string, "Command" | "Function", string][] = [
    ["agents-of-facts", "Function", "facts &optional one-changed"],
    ["terminal-facts-last", "Function", ""],
    ["terminal-facts-refresh", "Function", "form"],
    ["agent-buffer", "Command", ""],
    ["agent-buffer-refresh", "Command", ""],
    ["agent-buffer-enter", "Command", ""],
    ["agent-buffer-end", "Command", ""],
    ["agent-buffer-end-accept", "Function", "answer"],
    ["agent-buffer-quit", "Command", ""],
    ["agent-buffer-next", "Command", ""],
    ["agent-buffer-prev", "Command", ""],
    ["agent-tick", "Function", "&optional generation"],
    ["agent-timer-stop", "Function", ""],
    ["agent-tick-ms-set", "Function", "ms"],
    ["agent-read-ms-set", "Function", "ms"],
  ];
  const count = (text: string, needle: string): number => text.split(needle).length - 1;

  test("C-10 the manual of the editor: the key is an item of the table of SPC x that names the command, the buffer has a node of its own after the list of the agents with the statement of its mode and ONE table holding its six keys as items, each naming the function of its key; the built manual says the same", () => {
    // the key: one item in the table "The Keys SPC x", and it names the command of its binding
    const table = MANUAL.slice(MANUAL.indexOf("@subsubsection The Keys SPC x"), MANUAL.indexOf("@subsubsection The Keys SPC p"));
    expect(count(table, "@item @kbd{SPC x A}\n")).toBe(1);
    const item = table.slice(table.indexOf("@item @kbd{SPC x A}"), table.indexOf("@item @kbd{SPC x b}"));
    // the text of the manual is compared with its lines joined (a reference can be cut by a line of the source)
    expect(item.replace(/\s+/g, " ")).toContain("(@code{agent-buffer}, @ref{The Buffer of the Agents})");
    // the menu and the node, after the node of the list
    expect(count(MANUAL, "* The Buffer of the Agents::")).toBe(1);
    expect(count(MANUAL, "@node The Buffer of the Agents\n")).toBe(1);
    expect(MANUAL).toContain("@section The Buffer of the Agents\n");
    expect(MANUAL.indexOf("@node The List of the Agents")).toBeLessThan(MANUAL.indexOf("@node The Buffer of the Agents"));
    // the section: the statement of the mode, then one table with the six keys of the keymap
    const section = MANUAL.slice(MANUAL.indexOf("@node The Buffer of the Agents"), MANUAL.indexOf("@node Major Modes"));
    expect(section).toContain("major mode @code{agent-buffer-mode}");
    expect(count(section, "@table @kbd")).toBe(1);
    const keys: [string, string, string][] = [["Enter", "@item @key{RET}", "agent-buffer-enter"], ["k", "@item k", "agent-buffer-end"], ["g", "@item g", "agent-buffer-refresh"], ["q", "@item q", "agent-buffer-quit"], ["n", "@item n", "agent-buffer-next"], ["p", "@item p", "agent-buffer-prev"]];
    const tableText = section.slice(section.indexOf("@table @kbd"), section.indexOf("@end table"));
    const items = tableText.split("\n").filter((line) => line.startsWith("@item"));
    expect(items).toEqual(keys.map(([, written]) => written));
    for (const [key, written, command] of keys) {
      const at = tableText.indexOf(written);
      const end = tableText.indexOf("@item", at + written.length);
      const body = tableText.slice(at + written.length, end < 0 ? tableText.length : end);
      expect(body.includes(`(@code{${command}})`), `${key} names ${command}`).toBe(true);
    }
    // the item RET says what the code does on the first line: the status line names it (F-11)
    const retItem = section.slice(section.indexOf("@item @key{RET}"), section.indexOf("@item k"));
    expect(retItem).toContain("@code{No agent on this line}");
    expect(retItem).not.toContain("nothing happens");
    // the built manual: the node of the list has the buffer after it, and the buffer has the list before it
    expect(BUILT).toContain("Node: The List of the Agents,  Next: The Buffer of the Agents,  Prev: The View of a Terminal,  Up: Editing Modes");
    expect(BUILT).toContain("Node: The Buffer of the Agents,  Prev: The List of the Agents,  Up: Editing Modes");
  });

  test("C-10 the reference holds ONE entry by callable of the piece, of its kind and with its line as the code spells it; the built reference names each once", () => {
    expect(CALLABLES).toHaveLength(15);
    const code = ["state", "buffer"].map((file) => readFileSync(join(REPO, `src/tlisp/core/agents/${file}.tlisp`), "utf8")).join("\n");
    const primitives = readFileSync(join(REPO, "src/editor/api/agent-ops.ts"), "utf8");
    for (const [name, kind, line] of CALLABLES) {
      const head = `@deffn ${kind} ${name}${line ? ` ${line}` : ""}`;
      const inTheCode = count(code, `(defun ${name} (${line})\n`);
      if (inTheCode === 0) {
        // a primitive of TypeScript: its line is its one argument (a form that is a string)
        expect([name, count(primitives, `validateArgsCount(args, ${line ? 1 : 0}, "${name}")`)]).toEqual([name, 1]);
      } else {
        // a command is interactive and a function is not
        const defun = code.slice(code.indexOf(`(defun ${name} (`));
        const body = defun.slice(defun.indexOf('"', defun.indexOf('"') + 1) + 1);
        expect([name, /^\s*\(interactive\)/.test(body)]).toEqual([name, kind === "Command"]);
      }
      expect([name, count(REFERENCE, `${head}\n`)], head).toEqual([name, 1]);
      expect([name, count(REFERENCE_BUILT, `\n -- ${kind}: ${name}${line ? ` ${line}` : ""}\n`)]).toEqual([name, 1]);
    }
  });
});

  test("C-8 two chains are never armed, counted: with the tick at 30 ms and agent-tick called by hand four times while a chain runs, the screens of 600 ms are read the number of ticks of ONE chain", { timeout: 90_000 }, async () => {
    countScreens();
    const a = (await agentsAtWork(1))[0]!;
    L("(editor/agents/buffer/agent-tick-ms-set 30)");
    await sleep(150);
    screens = 0;
    for (let i = 0; i < 4; i++) { L("(editor/agents/buffer/agent-tick)"); await sleep(10); }
    await sleep(600);
    console.log("C-8 the screens read in 600 ms with the tick at 30 ms and four ticks by hand: " + screens + " (one chain: about 24)");
    expect(screens).toBeLessThan(40);
    feed(a, AT_REST);
    await waitFor(() => states(), (value) => value[0] === "idle", "the row kept up to date after the counting", 5_000);
  });

  test("C-8 one tick reads every screen ONCE: three agents, one tick by hand, three reads of a screen", { timeout: 90_000 }, async () => {
    countScreens();
    const ids = await agentsAtWork(3);
    L("(editor/agents/buffer/agent-timer-stop)");
    screens = 0;
    tick();
    expect(screens).toBe(ids.length);
    expect(ids.length).toBe(3);
  });

  test("C-8 a tick does no work while a prompt is open: the table of processes is not asked for either", { timeout: 90_000 }, async () => {
    L("(editor/agents/buffer/agent-tick-ms-set 200)");
    L("(editor/agents/buffer/agent-read-ms-set 200)");
    const a = (await agentsAtWork(1))[0]!;
    expect(a).toBeDefined();
    readsInBackground = 0;
    L('(defun probe-accept (answer) nil)');
    executeTlisp(piece.ed, '(read-from-minibuffer "Probe: " "" "probe-history" "probe-accept")');
    await sleep(600);
    expect(readsInBackground).toBe(0);
    expect(states()).toEqual(["working"]);
    await piece.ed.handleKey("\x1b");
    await waitFor(() => readsInBackground, (n) => n >= 1, "the read asked for after the prompt", 5_000);
  });

  test("C-8 k and Enter arm the timer again: with the timer stopped, a question of k answered Escape and a view opened by Enter, a changed screen is on the buffer", { timeout: 90_000 }, async () => {
    const a = (await agentsAtWork(1))[0]!;
    L("(editor/agents/buffer/agent-timer-stop)");
    // k, answered Escape: the timer is armed again
    await piece.ed.handleKey("k");
    await sleep(20);
    await piece.ed.handleKey("\x1b");
    feed(a, AT_REST);
    await waitFor(() => states(), (value) => value[0] === "idle", "the row kept up to date after k", 5_000);
    // Enter has its own cell: the timer is STOPPED, and a changed screen does NOT reach the buffer (the tick is
    // 1000 ms: a longer wait than a tick would see it if a chain were armed)
    L("(editor/agents/buffer/agent-timer-stop)");
    feed(a, AT_WORK);
    await sleep(1400);
    expect(states()).toEqual(["idle"]);
    // Enter arms the timer again: the view is shown (the keys go to the terminal; the buffer shown stays, as the
    // rows of C-3 pin it), and back in the buffer of the agents the changed screen is on the buffer
    await piece.ed.handleKey("Enter");
    expect(L("(editor-mode)")).toBe("terminal");
    executeTlisp(piece.ed, '(buffer-switch-silent "*Agents*")');
    await waitFor(() => states(), (value) => value[0] === "working", "the row kept up to date after Enter", 5_000);
  });

describe("#811 piece 5 — through the REAL client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "l811f-home-"));
    vault = mkdtempSync(join(tmpdir(), "l811f-vault-"));
    mkdirSync(join(vault, "bin"));
    symlinkSync("/bin/sleep", join(vault, "bin", "claude"));
    writeFileSync(join(vault, "note.txt"), "Some plain text here.\nsecond line\n");
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    previousCwd = process.cwd();
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("agent-buffer-811f"), true);
    await server.start();
    agentDeps.psAsync = psAsyncDefault;
  });
  afterEach(async () => {
    agentDeps.psAsync = psAsyncDefault;
    agentDeps.ps = psDefault;
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
      server = undefined;
      if (previousCwd) process.chdir(previousCwd);
    } finally {
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      if (envBefore.shell === undefined) delete process.env.SHELL; else process.env.SHELL = envBefore.shell;
      for (const [root, prefix] of [[home, "l811f-home-"], [vault, "l811f-vault-"]] as [string | undefined, string][]) {
        if (!root) continue;
        if (!realpathSync(root).startsWith(realpathSync(tmpdir())) || !basename(root).startsWith(prefix)) throw new Error(`not a folder of this test: ${root}`);
        rmSync(root, { recursive: true, force: true });
      }
    }
  });

  /** The editor with a file open and a terminal started the way a person starts one, whose shell runs a program named claude (it has its view); the client up on the file. */
  async function clientOn(): Promise<{ client: ReturnType<typeof startTuiInPty>; evalIn: (code: string) => Promise<string>; agent: string; rowsOf: (frame: { text: string }) => string[]; openThrough: () => Promise<{ text: string }> }> {
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const evalIn = async (code: string): Promise<string> => { const answer = plain(await (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code })); return typeof answer === "string" ? answer : JSON.stringify(answer) ?? "undefined"; };
    // the terminal is started the way a person starts one (SPC !): it has its view
    const agent = await evalIn("(shell-start)");
    expect(agent.startsWith("term-")).toBe(true);
    await evalIn(`(shell-send ${q(agent)} ${q(`${join(vault!, "bin", "claude")} 240\r`)})`);
    await evalIn("(shell-exit)");
    for (let i = 0; i < 80 && (await evalIn("(length (agent-of-terminal))")) !== "1"; i++) await sleep(250);
    expect(await evalIn("(length (agent-of-terminal))")).toBe("1");
    await evalIn(`(find-file "${join(vault!, "note.txt")}")`);
    expect(await evalIn("(buffer-current)")).toContain("note.txt");
    const client = startTuiInPty(sockPath, home!, COLS, ROWS);
    const rowsOf = (frame: { text: string }): string[] => frame.text.split("\n").map((row) => row.trimEnd());
    const mark0 = client.mark();
    await client.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("Some plain text here."), "the file on the screen", mark0, 40_000);
    // the client attaches its keys after its first frame: a key written in the milliseconds between is dropped
    await sleep(400);
    await client.takeKeys();
    /** The buffer opened by the three keys `SPC`, `x`, `A`, each followed by the frame it draws. */
    const openThrough = async (): Promise<{ text: string }> => {
      for (const [key, drawn, what] of [[" ", /leader/, "the popup after the space bar"], ["x", /agent-buffer/, "the popup after x"], ["A", /Agents: \d/, "the buffer"]] as [string, RegExp, string][]) {
        client.write(key);
        await client.waitForFrame((f) => drawn.test(f.text), what, client.mark(), 20_000);
      }
      return client.frame();
    };
    return { client, evalIn, agent, rowsOf, openThrough };
  }

  test("C-1 after SPC x the popup lists `A : agent-buffer`; SPC x A opens the buffer through the real client at every cut a keyboard makes (SPC, x, A; SPC x, then A); its rows are on the screen", { timeout: 180_000 }, async () => {
    const made = await clientOn();
    const { client, rowsOf } = made;
    try {
      let mark = client.mark();
      client.write(" ");
      const afterSpace = await client.waitForFrame((f) => /prefix/.test(f.text), "the popup after the space bar", mark, 20_000);
      expect(afterSpace.text).toMatch(/(?<![A-Za-z0-9-])x\s*:\s*prefix/);
      mark = client.mark();
      client.write("x");
      const afterX = await client.waitForFrame((f) => f.text.includes("agent-buffer"), "the popup after SPC x", mark, 20_000);
      const rows = rowsOf(afterX);
      expect(new RegExp("(?<![A-Za-z0-9-])A\\s*:\\s*agent-buffer(?![A-Za-z0-9-])").test(rows.join("\n"))).toBe(true);
      expect(new RegExp("(?<![A-Za-z0-9-])a\\s*:\\s*agent-list(?![A-Za-z0-9-])").test(rows.join("\n"))).toBe(true);
      mark = client.mark();
      client.write("\x1b");
      await client.waitForFrame((f) => !f.text.includes("agent-buffer"), "the popup closed by Escape", mark, 20_000);
      await client.takeKeys();
      for (const name of ["SPC, x, A", "SPC x, then A"]) {
        mark = client.mark();
        let frame: { text: string };
        if (name === "SPC, x, A") {
          frame = await made.openThrough();
        } else {
          client.write(" x");
          await client.waitForFrame((f) => f.text.includes("agent-buffer"), `${name}: the popup after SPC x`, mark, 20_000);
          client.write("A");
          frame = await client.waitForFrame((f) => /Agents: \d/.test(f.text), `${name}: the buffer`, client.mark(), 20_000);
        }
        // C-2 through the real client: the header and the row (the program, its state, the view, the folder)
        const shown = rowsOf(frame);
        expect(shown.some((row) => /Agents: 1\b/.test(row)), name).toBe(true);
        // the folder of the row: as the screen shows it, a PREFIX of the folder of the vault (the row is cut at the
        // right edge of the screen: under a long temp folder the name of the vault is not on it)
        const folder = realpathSync(vault!);
        const rowOfTheAgent = shown.find((row) => /claude\s+\w+\s+\*terminal\*/.test(row)) ?? "";
        const folderShown = rowOfTheAgent.slice(rowOfTheAgent.indexOf("*terminal*") + "*terminal*".length).trimStart();
        expect([name, folder.startsWith(folderShown), folderShown.length], name).toEqual([name, true, folderShown.length]);
        expect(folderShown.length, name).toBeGreaterThan(8);
        expect(await made.evalIn("(buffer-current)")).toContain("*Agents*");
        // q closes the buffer
        mark = client.mark();
        client.write("q");
        await client.waitForFrame((f) => f.text.includes("Some plain text here.") && !/Agents: \d/.test(f.text), `the buffer closed by q after ${name}`, mark, 20_000);
        await client.takeKeys();
        await sleep(200);
      }
    } finally {
      await client.stop();
    }
  });

  test("C-8 through the real client: a row that changed on a screen is on the screen of the client with no key pressed, and the cursor of the client stays where it was", { timeout: 180_000 }, async () => {
    const made = await clientOn();
    const { client, rowsOf, evalIn, agent } = made;
    try {
      const buffer = await made.openThrough();
      expect(rowsOf(buffer).some((row) => /claude\s+idle/.test(row))).toBe(true);
      client.write("n");
      // the mode line is read on a WHOLE frame (the client redraws only the rows a change touched, and clears the
      // screen before a whole frame: read while a redraw is in flight, the frame has no mode line yet — seen once
      // in the full suite, under its load)
      let mark = client.mark();
      const afterN = await client.waitForFrame(() => true, "the frame after n", mark, 15_000);
      const before = afterN.text.match(/L\d+ C\d+/)?.[0];
      expect(before).toBeTruthy();
      // the screen of a turn at work is fed to the terminal of the daemon (the daemon is this process)
      mark = client.mark();
      managerOf((server as unknown as { editor: Editor }).editor).get(agent)!.feed(screenOf(AT_WORK));
      // the title of a turn at work: the row reads working on the screen of the client with no key pressed
      const drawn = await client.waitForFrame((f) => /claude\s+working/.test(rowsOf(f).find((row) => /claude\s+/.test(row))?.trim() ?? ""), "the row working on the screen of the client", mark, 15_000);
      expect(drawn.text.match(/L\d+ C\d+/)?.[0]).toBe(before);
    } finally {
      await evalIn('(editor/agents/buffer/agent-timer-stop)');
      await client.stop();
    }
  });
});
