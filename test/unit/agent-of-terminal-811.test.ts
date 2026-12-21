import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { agentDeps, agentNameOf } from "../../src/editor/api/agent-ops.ts";

/**
 * #811, piece 1 — the facts primitive `agent-of-terminal`.
 * The agent of a terminal is the NAME of a program of the family of processes of its pseudo-terminal; its state is
 * read from the last rows of the screen the editor already keeps (a capture of a REAL session of Claude Code is in
 * the tree: `test/fixtures/terminal-681/agent-claude-code.raw`). The rows start a stand-in: a program NAMED `claude`
 * (a copy of `sleep`) in the shell of a terminal, read by the REAL table of processes.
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
  if (piece?.work) rmSync(piece.work, { recursive: true, force: true });
});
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

  test("C-3 an agent with no marker in its last rows answers idle when it is quiet, and working while it writes (the signal of the output)", { timeout: 40_000 }, async () => {
    agentDeps.quietMs = 400;
    // codebuddy has no marker in the table: its state is the coarse one
    const id = await withStandIn("codebuddy");
    await waitFor(() => agentOf(id), (a) => a?.agent === "codebuddy", "the stand-in in the family of the terminal");
    managerOf(piece.ed).get(id)!.feed("some output\r\n");
    expect(statusOf(id)).toBe("working");
    await sleep(700);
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

  test("C-5 a terminal whose family has no agent answers nil and is not in the list of all", { timeout: 30_000 }, async () => {
    const plainShell = await terminalIn(join(piece.work, "two"));
    const agent = await withStandIn();
    await waitFor(() => agentOf(agent), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    expect(agentOf(plainShell)).toBeNull();
    expect(val(piece.ed, "(agent-of-terminal)")).toEqual([agentOf(agent)]);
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
});
