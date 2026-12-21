import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { agentDeps, agentNameOf, familyCommands, indexChildren, ROWS_FETCHED } from "../../src/editor/api/agent-ops.ts";

/**
 * #811, piece 1 — the facts primitive `agent-of-terminal`.
 * The agent of a terminal is the NAME of a program of the family of processes of its pseudo-terminal; its state is
 * read from the last rows of the screen the editor already keeps (a capture of a REAL session of Claude Code is in
 * the tree: `test/fixtures/terminal-681/agent-claude-code.raw`). The rows start a stand-in: a program NAMED `claude`
 * (a LINK named `claude` to `sleep`: a copy of a platform binary is ended by macOS) in the shell of a terminal, read by the
 * REAL table of processes.
 */

const REPO = join(import.meta.dir, "../..");
const CAPTURE = join(REPO, "test/fixtures/terminal-681/agent-claude-code.raw");
const RAW = readFileSync(CAPTURE);
/** Where the capture shows each state (GRADE/811/DESIGN.md, M-1). */
const WAITING_AT = 12288, DONE_AT = 20480, WORKING_AT = 28672;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A T-Lisp value as plain JavaScript (a list is an array, a hashmap an object). */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const val = (ed: Editor, code: string): unknown => plain(executeTlisp(ed, code));

async function waitFor<T>(read: () => T, ok: (value: T) => boolean, what: string, ms = 15_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const value = read();
    if (ok(value)) return value;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}; the last value: ${JSON.stringify(value)}`);
    await sleep(100);
  }
}
const managerOf = (ed: Editor): TerminalManager => (ed as unknown as { apiContext?: { terminalManager?: TerminalManager } }).apiContext?.terminalManager!;

interface Piece { ed: Editor; work: string; bin: string }
let piece: Piece;
let fixture: { editor: Editor; dispose: () => void } | undefined;
let shellWas: string | undefined;
const opened: string[] = [];

/** A program named NAME in the private folder of the bin: a LINK named NAME to `sleep` — the program runs from its place (a platform
 *  binary COPIED elsewhere is ended by macOS: "Killed: 9"), and its name in the table of processes is the name of the link. */
const standInPath = (name: string): string => join(piece.bin, name);
/** The links, once: to `sleep` for each name of the table. */
const linkStandIns = (): void => { for (const name of ["claude", "codebuddy"]) symlinkSync("/bin/sleep", standInPath(name)); };
/** A terminal opened in FOLDER by the primitive `shell`; its shell's prompt on the screen. */
async function terminalIn(folder: string): Promise<string> {
  const id = String(val(piece.ed, `(shell ${JSON.stringify(folder)})`));
  expect(id.startsWith("term-")).toBe(true);
  opened.push(id);
  managerOf(piece.ed).resize(id, 100, 30);
  await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => /[%$#] ?$/.test(text.trimEnd()) || text.includes("$ "), "the prompt of the shell", 15_000).catch(() => undefined);
  await sleep(300);
  return id;
}
/** Run COMMAND in the shell of the terminal ID (written to its pseudo-terminal, as a person types it). */
const run = (id: string, command: string): void => { executeTlisp(piece.ed, `(shell-send ${JSON.stringify(id)} ${JSON.stringify(command + "\r")})`); };
/** The capture of Claude Code, up to its byte AT, in the terminal ID (through the one door of its output). */
const captureUpTo = (id: string, at: number): void => { managerOf(piece.ed).get(id)!.feed(RAW.subarray(0, at).toString()); };
const agentOf = (id: string): Record<string, unknown> | null => (val(piece.ed, `(agent-of-terminal ${JSON.stringify(id)})`) ?? null) as Record<string, unknown> | null;
const statusOf = (id: string): unknown => agentOf(id)?.status;

beforeAll(async () => {
  shellWas = process.env.SHELL;
  process.env.SHELL = "/bin/sh";
  const work = mkdtempSync(join(tmpdir(), "a811-"));
  mkdirSync(join(work, "bin"));
  mkdirSync(join(work, "one"));
  mkdirSync(join(work, "two"));
  piece = { ed: undefined as unknown as Editor, work, bin: join(work, "bin") };
  linkStandIns();
});
beforeEach(async () => {
  // an editor of the process by test, as the rows of #681 make one; it is disposed after the test
  fixture = await createEditorFixture({ initialContent: "a note\n" });
  piece.ed = fixture.editor;
});
afterAll(() => {
  if (shellWas === undefined) delete process.env.SHELL;
  else process.env.SHELL = shellWas;
  removeWork();
});
/** Removes the folder this file made, and only one: under the temp folder, its name begins with `a811-`. */
function removeWork(): void {
  const root = piece?.work;
  if (!root) return;
  if (!realpathSync(root).startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("a811-")) throw new Error(`not a folder of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}
afterEach(() => {
  for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${JSON.stringify(id)})`);
  fixture?.dispose();
  fixture = undefined;
  agentDeps.ps = agentDepsDefaultPs;
  agentDeps.quietMs = agentDepsDefaultQuietMs;
});

const agentDepsDefaultPs = agentDeps.ps;
const agentDepsDefaultQuietMs = agentDeps.quietMs;

/** A terminal in the folder ONE whose shell runs a program named NAME for SECONDS; the terminal's id. */
async function withStandIn(name = "claude", seconds = 30, folder = "one"): Promise<string> {
  const id = await terminalIn(join(piece.work, folder));
  run(id, `${standInPath(name)} ${seconds}`);
  return id;
}

describe("#811 piece 1 — the agent by the family of processes", () => {
  test("C-1 the agent of a terminal is the NAME of a program of its family: a program named claude started in its shell makes it answer the agent claude", { timeout: 30_000 }, async () => {
    const id = await withStandIn();
    const agent = await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    expect(agent).toMatchObject({ id, agent: "claude", folder: join(piece.work, "one"), alive: true });
  });

  test("C-1 a program whose ARGUMENT holds the name of an agent is no agent", { timeout: 30_000 }, async () => {
    // the name is read from the program alone: what follows it on the command line is not looked at
    expect(agentNameOf("claude --dangerously-skip-permissions", ["claude", "codebuddy"])).toBe("claude");
    expect(agentNameOf("/Users/me/.local/bin/claude --continue", ["claude", "codebuddy"])).toBe("claude");
    // under an interpreter the agent is the SCRIPT it runs, by its name (the form the issue names: `node …/claude`)
    expect(agentNameOf("node /usr/local/lib/node_modules/claude", ["claude", "codebuddy"])).toBe("claude");
    expect(agentNameOf("env -i HOME=/h PATH=/p claude -p", ["claude", "codebuddy"])).toBe("claude");
    // a script of another name is no agent, whatever its folder holds
    expect(agentNameOf("node /usr/local/lib/node_modules/@anthropic-ai/claude-code/cli.js", ["claude", "codebuddy"])).toBeUndefined();
    expect(agentNameOf("tmax /Users/me/mock-ui/claude-instances.md", ["claude", "codebuddy"])).toBeUndefined();
    expect(agentNameOf("/bin/cat notes-claude.txt", ["claude", "codebuddy"])).toBeUndefined();
    expect(agentNameOf("codebuddy", ["claude", "codebuddy"])).toBe("codebuddy");
    expect(agentNameOf("my-claude-wrapper", ["claude", "codebuddy"])).toBeUndefined();
    // in a terminal too: `cat` with a path that holds the word is no agent
    const id = await terminalIn(join(piece.work, "two"));
    writeNote(join(piece.work, "two"));
    run(id, "cat ./claude-notes.txt");
    await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => text.includes("not an agent"), "the output of cat");
    expect(agentOf(id)).toBeNull();
  });
});

const writeNote = (folder: string): void => { writeFileSync(join(folder, "claude-notes.txt"), "a note that is not an agent\n"); };

describe("#811 piece 1 — the state by the rows of the screen", () => {
  test("C-2 on the real capture of Claude Code: the capture to its byte 12288 answers waiting, to 20480 done, to 28672 working", { timeout: 40_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    captureUpTo(id, WAITING_AT);
    expect(statusOf(id)).toBe("waiting");
    captureUpTo(id, DONE_AT);
    expect(statusOf(id)).toBe("done");
    captureUpTo(id, WORKING_AT);
    expect(statusOf(id)).toBe("working");
  });

  test("C-2 a footer that stands above blank rows is still read: the rows read are the last twelve that are not blank", { timeout: 40_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    captureUpTo(id, WORKING_AT);
    // forty blank rows: the footer stands fifteen rows above the end and is still in the view (twenty leave it the last row: measured)
    managerOf(piece.ed).get(id)!.feed("\r\n".repeat(40));
    expect(statusOf(id)).toBe("working");
  });

  test("C-3 an agent with no marker in its last rows answers working while its last output is inside the window of quiet, and idle when it is outside (the signal of the output)", { timeout: 40_000 }, async () => {
    // the window of quiet is the seam: the row depends on no clock (under the load of another tab one call of the
    // primitive outlasted a window of 400 ms: the state read "idle" at once)
    agentDeps.quietMs = 60_000;
    // codebuddy has no marker in the table: its state is the coarse one
    const id = await withStandIn("codebuddy");
    await waitFor(() => agentOf(id), (a) => a?.agent === "codebuddy", "the stand-in in the family of the terminal");
    managerOf(piece.ed).get(id)!.feed("some output\r\n");
    expect(statusOf(id)).toBe("working");
    agentDeps.quietMs = 0;
    expect(statusOf(id)).toBe("idle");
    // an agent WITH markers is read by them alone: claude with a blank screen and a write just now is idle
    const claude = await withStandIn("claude");
    await waitFor(() => agentOf(claude), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    managerOf(piece.ed).get(claude)!.feed("some output\r\n");
    expect(statusOf(claude)).toBe("idle");
  });
});

describe("#811 piece 1 — what the primitive answers", () => {
  test("C-4 after the program of the agent ended the terminal answers the agent with the status exited, and its folder", { timeout: 40_000 }, async () => {
    const id = await withStandIn("claude", 1);
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    await waitFor(() => statusOf(id), (s) => s === "exited", "the end of the stand-in", 15_000);
    expect(agentOf(id)).toMatchObject({ id, agent: "claude", status: "exited", folder: join(piece.work, "one"), alive: true });
  });

  test("C-4 an agent that started and ended before ANY call is answered exited: the trace it left on the screen of its terminal", { timeout: 40_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    run(id, `${standInPath("claude")} 1`);
    // no call of the primitive is made while the stand-in runs: the primitive is asked after it ended
    await sleep(2500);
    captureUpTo(id, WORKING_AT);
    expect(agentOf(id)).toMatchObject({ id, agent: "claude", status: "exited", folder: join(piece.work, "one"), alive: true });
  });

  test("C-4 when the table of processes cannot be read: a terminal that is alive answers unknown for the agent it is known to have run, one that ended answers exited", { timeout: 40_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    agentDeps.ps = () => undefined;
    expect(agentOf(id)).toMatchObject({ agent: "claude", status: "unknown", alive: true });
    executeTlisp(piece.ed, `(shell-kill ${JSON.stringify(id)})`);
    await waitFor(() => val(piece.ed, `(shell-alive-p ${JSON.stringify(id)})`), (a) => a === false, "the end of the terminal", 15_000);
    expect(agentOf(id)).toMatchObject({ agent: "claude", status: "exited", alive: false });
  });

  test("C-5 a terminal whose family has no agent answers nil and is not in the list of all", { timeout: 30_000 }, async () => {
    const plainShell = await terminalIn(join(piece.work, "two"));
    const agent = await withStandIn();
    await waitFor(() => agentOf(agent), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    expect(agentOf(plainShell)).toBeNull();
    expect(val(piece.ed, "(agent-of-terminal)")).toEqual([agentOf(agent)]);
  });

  test("C-5 the trace is a text on a screen: a shell that merely printed a text that holds the footer of Claude Code is answered claude, exited (Q-6: built so, said so)", { timeout: 40_000 }, async () => {
    const shell = await terminalIn(join(piece.work, "two"));
    writeFileSync(join(piece.work, "two", "footer.txt"), "  ⏵⏵ auto mode on (shift+tab to cycle) · esc to interrupt\n");
    run(shell, "cat footer.txt");
    await waitFor(() => managerOf(piece.ed).getVisibleLines(shell).join("\n"), (text) => text.includes("esc to interrupt"), "the footer on the screen of the shell", 15_000);
    expect(agentOf(shell)).toMatchObject({ id: shell, agent: "claude", status: "exited", alive: true });
  });

  test("C-6 with an id the primitive answers one hashmap, without one the list; an id that is no terminal answers nil; an argument that is not a string is its error", { timeout: 30_000 }, async () => {
    const id = await withStandIn();
    const agent = await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    expect(Object.keys(agent!).sort()).toEqual(["agent", "alive", "folder", "id", "status"]);
    expect(val(piece.ed, '(agent-of-terminal "term-no-such-one")')).toBeNull();
    // an argument that is not a string: the error of the primitive (the helper of the tests throws on a Left)
    expect(() => executeTlisp(piece.ed, "(agent-of-terminal 7)")).toThrow(/agent-of-terminal/);
    expect(() => executeTlisp(piece.ed, '(agent-of-terminal "term-x" "term-y")')).toThrow(/agent-of-terminal/);
  });

  test("C-7 the cost: ONE read of the table of processes by call, whatever the number of terminals; the time is printed", { timeout: 40_000 }, async () => {
    const one = await withStandIn();
    const two = await withStandIn("codebuddy");
    await waitFor(() => agentOf(one), (a) => a?.agent === "claude", "the first stand-in");
    await waitFor(() => agentOf(two), (a) => a?.agent === "codebuddy", "the second stand-in");
    let calls = 0;
    const real = agentDepsDefaultPs;
    agentDeps.ps = () => { calls++; return real(); };
    const t = performance.now();
    const all = val(piece.ed, "(agent-of-terminal)") as { agent: string }[];
    const ms = performance.now() - t;
    expect(all.map((a) => a.agent).sort()).toEqual(["claude", "codebuddy"]);
    expect(calls).toBe(1);
    console.log(`#811 the primitive with two terminals: ${ms.toFixed(1)} ms, one read of the table of processes (${calls})`);
  });

  test("C-7 only the end of a view is read: 300 rows kept, then 20 blank rows, then the footer — the status is read and fewer rows than 100 are handed by the view", { timeout: 40_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    managerOf(piece.ed).get(id)!.feed(Array.from({ length: 300 }, (_, i) => `kept row ${i}\r\n`).join("") + "\r\n".repeat(20) + "  ⏵⏵ auto mode on (shift+tab to cycle) · esc to interrupt\r\n");
    const manager = managerOf(piece.ed);
    const real = manager.getViewLines.bind(manager);
    let handed = 0;
    manager.getViewLines = (terminal: string, from: number, count: number) => { const lines = real(terminal, from, count); handed += lines.length; return lines; };
    expect(statusOf(id)).toBe("working");
    expect(handed).toBe(ROWS_FETCHED);
  });

  test("C-7 the family of a terminal is read from ONE index of the table: three roots in a table of a known shape, each nearest first", () => {
    const table = indexChildren(parse([
      "1 0 launchd",
      "10 1 sh", "11 10 sleep", "12 10 sh", "13 12 claude", "14 13 node",
      "20 1 zsh", "21 20 claude", "22 21 codebuddy",
      "30 1 fish",
    ]));
    expect(familyCommands(10, table)).toEqual(["sleep", "sh", "claude", "node"]);
    expect(familyCommands(20, table)).toEqual(["claude", "codebuddy"]);
    expect(familyCommands(30, table)).toEqual([]);
    expect(familyCommands(99, table)).toEqual([]);
    // a cycle in the table ends: a process is read once, and the root is never in its own family
    const cycle = indexChildren([{ pid: 1, ppid: 2, command: "a" }, { pid: 2, ppid: 1, command: "b" }]);
    expect(familyCommands(1, cycle)).toEqual(["b"]);
    expect(familyCommands(2, cycle)).toEqual(["a"]);
  });
});

/** The table from its lines, as `ps` writes them: pid, ppid, command. */
const parse = (rows: string[]): { pid: number; ppid: number; command: string }[] => rows.map((row) => { const [pid, ppid, ...command] = row.split(" "); return { pid: Number(pid), ppid: Number(ppid), command: command.join(" ") }; });

describe("#811 piece 1 — the reference and the inventories", () => {
  test("C-8 the reference describes the primitive as the code answers it, and the .info is built from it; the frozen list of the API has its name", () => {
    const source = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8");
    const entry = /@deffn Function agent-of-terminal[^\n]*\n([\s\S]*?)\n@end deffn/.exec(source)?.[1]?.replace(/\s+/g, " ") ?? "";
    expect(entry).toMatch(/agent-of-terminal/);
    expect(entry).toMatch(/the name of the program alone, or the name of the script an interpreter runs/);
    // the list of the states names exited (a mutant that takes it out of the list is not hidden by another sentence)
    expect(entry).toMatch(/@code\{idle\}, @code\{exited\} \(the program of the agent ended\)/);
    // the sentence itself (a mutant that denies it is not hidden by the word "trace" elsewhere in the entry)
    expect(entry).toMatch(/a terminal whose screen merely shows that footer is taken for one/);
    // every sentence that a mutant of the reference takes out is read here (the walks e2 and e3 each left one standing)
    expect(entry).toMatch(/a hashmap by terminal with @code\{id\}, @code\{agent\}, @code\{status\},/);
    expect(entry).toMatch(/while the agent ran \(the terminal keeps it\) or when the agent left its trace on the screen of the terminal/);
    expect(entry).toMatch(/the folder the terminal was opened in/);
    expect(entry).toMatch(/whether the shell of the terminal runs/);
    // the window of quiet of an agent without markers is the one the spec builds on (Q-2)
    expect(agentDepsDefaultQuietMs).toBe(3000);
    const info = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8").replace(/[‘’]/g, "").replace(/\s+/g, " ");
    expect(info).toMatch(/agent-of-terminal/);
    expect(info).toMatch(/or the name of the script an interpreter runs/);
    expect(readFileSync(join(REPO, ".chore44-baseline/api-names-static.txt"), "utf8").split("\n")).toContain("agent-of-terminal");
  });
});
