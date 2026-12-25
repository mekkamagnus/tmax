import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { agentDeps, programNameOf, type AgentDeps } from "../../src/editor/api/agent-ops.ts";

/**
 * #811, piece 1b — the state of an agent by a manifest of data (SPEC-811-agent-state-by-manifest.md).
 * TypeScript answers FACTS alone (`terminal-facts`: the programs of the family of a terminal, its title, the time
 * of its last output); T-Lisp holds the manifests — one file of data by agent — and the engine that reads a
 * state from the title and the bottom lines of the screen (`agent-of-terminal`). The program a terminal RUNS is
 * the identity; a trace on the screen is nothing (C-5 of the first piece is REPLACED).
 * The rows start a stand-in: a program NAMED `claude` (a LINK named `claude` to `sleep`) in the shell of a
 * terminal, read by the REAL table of processes.
 */

const REPO = join(import.meta.dir, "../..");
const RAW_PIECE_1 = readFileSync(join(REPO, "test/fixtures/terminal-681/agent-claude-code.raw"));
/** Where the capture of the first piece shows each state (RECORD-811, M-1). */
const DONE_AT = 20480, WORKING_AT = 28672, AT_PROMPT = 12288;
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
const lisp = (text: string): string => JSON.stringify(text);
/** A PATTERN handed to T-Lisp through a code string: a backslash is decoded twice on that path, so it is written twice. */
const lispPattern = (pattern: string): string => JSON.stringify(pattern.replace(/\\/g, "\\\\"));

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

const standInPath = (name: string): string => join(piece.bin, name);
const linkStandIns = (): void => { for (const name of ["claude", "codebuddy", "tm"]) symlinkSync("/bin/sleep", standInPath(name)); };

/** A terminal opened in FOLDER by the primitive `shell`; its shell's prompt on the screen; the terminal's id. */
async function terminalIn(folder: string): Promise<string> {
  const id = String(val(piece.ed, `(shell ${JSON.stringify(folder)})`));
  expect(id.startsWith("term-")).toBe(true);
  opened.push(id);
  managerOf(piece.ed).resize(id, 100, 30);
  await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => /[%$#] ?$/.test(text.trimEnd()) || text.includes("$ "), "the prompt of the shell");
  await sleep(300);
  return id;
}
/** Run COMMAND in the shell of the terminal ID (written to its pseudo-terminal, as a person types it). */
const run = (id: string, command: string): void => { executeTlisp(piece.ed, `(shell-send ${JSON.stringify(id)} ${JSON.stringify(command + "\r")})`); };
/** A terminal in the folder ONE whose shell runs a program named NAME for SECONDS; the terminal's id. */
async function withStandIn(name = "claude", seconds = 30): Promise<string> {
  const id = await terminalIn(join(piece.work, "one"));
  run(id, `${standInPath(name)} ${seconds}`);
  return id;
}
const agentOf = (id: string): Record<string, unknown> | null => (val(piece.ed, `(agent-of-terminal ${JSON.stringify(id)})`) ?? null) as Record<string, unknown> | null;
const factsOf = (id: string): Record<string, unknown> => val(piece.ed, `(terminal-facts ${JSON.stringify(id)})`) as Record<string, unknown>;
const feed = (id: string, text: string): void => { managerOf(piece.ed).get(id)!.feed(text); };

/** A manifest made by hand: its rules are the three kinds of region, in the order the file gives them (not the order of the priority). */
const TM_MANIFEST = `(defvar tm-manifest (hashmap "program" "tm" "aliases" (list "tm-agent") "source" "a row" "rules" (list
  (hashmap "id" "title-idle" "state" "idle" "priority" 250 "region" "title" "regex" (list "idle") "regex-flags" (list ""))
  (hashmap "id" "screen-working" "state" "working" "priority" 970 "region" "(bottom 2)" "line-regex" (list "WORKING") "line-flags" (list "i"))
  (hashmap "id" "title-working" "state" "working" "priority" 1100 "region" "title" "regex" (list "^x ") "regex-flags" (list "")))))`;
/** The state and its label that the engine reads for MANIFEST from TITLE and LINES (a T-Lisp list literal). */
const engineState = (manifest: string, title: string | null, lines: string): Record<string, unknown> =>
  val(piece.ed, `(agent-state-of ${manifest} ${title === null ? "nil" : lisp(title)} ${lines})`) as Record<string, unknown>;

beforeAll(async () => {
  shellWas = process.env.SHELL;
  process.env.SHELL = "/bin/sh";
  const work = mkdtempSync(join(tmpdir(), "a811b-"));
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
  executeTlisp(piece.ed, "(require-module editor/agents/state)");
});
afterAll(() => {
  if (shellWas === undefined) delete process.env.SHELL;
  else process.env.SHELL = shellWas;
  removeWork();
});
/** Removes the folder this file made, and only one: under the temp folder, its name begins with `a811b-`. */
function removeWork(): void {
  const root = piece?.work;
  if (!root) return;
  if (!realpathSync(root).startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("a811b-")) throw new Error(`not a folder of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}
afterEach(() => {
  for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${JSON.stringify(id)})`);
  fixture?.dispose();
  fixture = undefined;
  agentDeps.ps = agentDepsDefault.ps;
});

const agentDepsDefault: AgentDeps = { ps: agentDeps.ps };

describe("#811 piece 1b — the facts primitive terminal-facts", () => {
  test("C-1 with no argument the list, one hashmap by terminal; with an id one; an id that is no terminal answers nil; a terminal that runs a shell alone names no agent", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    const fact = factsOf(id);
    expect(Object.keys(fact)).toEqual(["id", "folder", "alive", "title", "progress", "output-ago", "programs"]);
    expect(fact).toMatchObject({ id, folder: join(piece.work, "one"), alive: true, title: null, progress: null, programs: [] });
    expect(typeof fact["output-ago"]).toBe("number");
    // output-ago is a clock: it is not compared between two calls
    expect(val(piece.ed, "(terminal-facts)")).toEqual([expect.objectContaining({ id, folder: join(piece.work, "one"), alive: true, title: null, programs: [] })]);
    expect(val(piece.ed, '(terminal-facts "term-none")')).toBeNull();
    expect(val(piece.ed, "(agent-of-terminal)")).toEqual([]);
    expect(agentOf(id)).toBeNull();
    expect(() => val(piece.ed, "(terminal-facts 7)")).toThrow();
  });

  test("C-1 a program named claude started in the shell of a terminal is in its programs: the identity is what the terminal RUNS", { timeout: 30_000 }, async () => {
    const id = await withStandIn();
    const fact = await waitFor(() => factsOf(id), (f) => (f["programs"] as string[]).includes("claude"), "the stand-in in the family of the terminal");
    expect(fact["programs"]).toEqual(["claude"]);
  });

  test("C-1 a program is named ONCE, though two of its processes run in the family of the terminal", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    run(id, `${standInPath("claude")} 30 & ${standInPath("claude")} 30 &`);
    await sleep(1200);
    expect(factsOf(id)["programs"]).toEqual(["claude"]);
  });

  test("C-1 a terminal whose SHELL ended is answered by the facts still, with alive false, and names no program", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    expect(factsOf(id)["alive"]).toBe(true);
    // the shell itself ends (not a program under it): the manager keeps the terminal, and it is no longer alive
    run(id, "exit");
    await waitFor(() => factsOf(id)["alive"], (alive) => alive === false, "the end of the shell of the terminal");
    expect(factsOf(id)).toMatchObject({ id, alive: false, programs: [] });
    expect(val(piece.ed, "(terminal-facts)")).toEqual([expect.objectContaining({ id, alive: false })]);
    expect(agentOf(id)).toBeNull();
  });

  test("C-1 the name of a program: its own name, or under an interpreter the name of the program it runs; never a word of its arguments", () => {
    expect(programNameOf("claude --dangerously-skip-permissions")).toBe("claude");
    expect(programNameOf("/Users/me/.local/bin/claude --continue")).toBe("claude");
    expect(programNameOf("node /usr/local/lib/node_modules/claude")).toBe("claude");
    expect(programNameOf("env -i HOME=/h PATH=/p claude -p")).toBe("claude");
    expect(programNameOf("bun run /work/tool.js")).toBe("tool");
    // the runtime of tmax runs scripts of TypeScript too
    expect(programNameOf("bun run /work/tool.ts")).toBe("tool");
    expect(programNameOf("node /usr/local/lib/@anthropic-ai/claude-code/cli.js")).toBe("cli");
    expect(programNameOf("/bin/cat notes-claude.txt")).toBe("cat");
    // a shell is an interpreter too: asked for its options alone it names no program (the shell is the process of the pty)
    expect(programNameOf("/bin/zsh -l")).toBeUndefined();
    expect(programNameOf("-zsh")).toBeUndefined();
    // after -c an interpreter names NOTHING from its command text: of one simple command the shell becomes the
    // program (its line in the table of processes is the program's own), of a compound text each command has a line
    // of its own. A name read from the text would outlive the program: `sh -c "claude -p; sleep 600"` says claude
    // for as long as the shell lives (round 2, finding 2)
    expect(programNameOf('zsh -c claude -p')).toBeUndefined();
    expect(programNameOf('sh -c "claude -p"')).toBeUndefined();
    expect(programNameOf('sh -c "claude -p; sleep 600"')).toBeUndefined();
    expect(programNameOf('zsh -lc "claude -p"')).toBeUndefined();
    // the quotes around a word are not part of the name (a file of a script given quoted)
    expect(programNameOf('node "/work/tool.js"')).toBe("tool");
    expect(programNameOf("python3 x.py")).toBe("python3");
    expect(programNameOf("node --max-old-space-size=4096")).toBeUndefined();
    expect(programNameOf("   ")).toBeUndefined();
  });

  test("C-1 ONE read of the table of processes by call, whatever the number of terminals and the argument", { timeout: 40_000 }, async () => {
    const one = await terminalIn(join(piece.work, "one"));
    const two = await terminalIn(join(piece.work, "two"));
    let reads = 0;
    agentDeps.ps = () => { reads++; return agentDepsDefault.ps(); };
    val(piece.ed, "(terminal-facts)");
    val(piece.ed, `(terminal-facts ${JSON.stringify(one)})`);
    agentOf(two);
    expect(reads).toBe(3);
  });

  test("C-1 when the table of processes cannot be read the programs are the empty list and no agent is named", { timeout: 30_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => factsOf(id), (f) => (f["programs"] as string[]).includes("claude"), "the stand-in in the family of the terminal");
    agentDeps.ps = () => undefined;
    expect(factsOf(id)).toMatchObject({ programs: [], alive: true });
    expect(agentOf(id)).toBeNull();
  });
});

describe("#811 piece 1b — the title a program sets on the terminal", () => {
  const OSC = (kind: string, text: string, end: string): string => `\x1b]${kind};${text}${end}`;

  test("C-2 the last title set by OSC 2 or OSC 0 is kept, ended by BEL or by ST; no title answers nil", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    expect(factsOf(id)["title"]).toBeNull();
    feed(id, `a line\r\n${OSC("2", "⠋ Claude Code", "\x07")}`);
    expect(factsOf(id)["title"]).toBe("⠋ Claude Code");
    feed(id, OSC("0", "✳ Claude Code", "\x1b\\"));
    expect(factsOf(id)["title"]).toBe("✳ Claude Code");
  });

  test("C-2 a sequence cut between two chunks is read whole", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    feed(id, `text\x1b]0;ab`);
    expect(factsOf(id)["title"]).toBeNull();
    feed(id, "cd\x07more");
    expect(factsOf(id)["title"]).toBe("abcd");
  });

  test("C-2 a sequence cut between two chunks is read whole AT EVERY CUT of the stream, the cut between the ESC and the bracket included", { timeout: 60_000 }, async () => {
    // measured before round 1 (RECORD-811, M-3): of 53 cuts the title was lost at ONE — a chunk that ends on the
    // ESC alone and a chunk that begins with the bracket; neither holds the start of a sequence
    const id = await terminalIn(join(piece.work, "one"));
    for (const [sequence, title] of [["before\x1b]2;the title\x07after", "the title"], ["before\x1b]0;✳ a title\x1b\\after", "✳ a title"]] as const) {
      for (let cut = 0; cut <= sequence.length; cut++) {
        // another title before each cut: the one read after it is the title of this sequence, not of a cut before
        feed(id, "\x1b]2;reset\x07");
        expect(factsOf(id)["title"]).toBe("reset");
        feed(id, sequence.slice(0, cut));
        feed(id, sequence.slice(cut));
        expect({ cut, title: factsOf(id)["title"] }).toEqual({ cut, title });
      }
    }
  });

  test("C-2 a sequence of another kind changes nothing; the sequences are not on the screen", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    feed(id, OSC("1", "a label of an icon", "\x07"));
    expect(factsOf(id)["title"]).toBeNull();
    feed(id, OSC("2", "kept", "\x07"));
    feed(id, `${OSC("133;A", "", "\x07")}${"\x1b]8;;http://x\x1b\\a link\x1b]8;;\x1b\\"}`);
    feed(id, "\x1b]9;4;1;50\x07");
    expect(factsOf(id)["title"]).toBe("kept");
    const screen = managerOf(piece.ed).getVisibleLines(id).join("\n");
    expect(screen).not.toContain("\x1b]");
    expect(screen).toContain("a link");
  });

  // #884: the progress a program sets on the terminal (the payload of an OSC 9;4) is kept as the title is
  test("C-5, #884 the last progress set by OSC 9 is kept, ended by BEL or by ST; no progress answers nil; a sequence of another kind changes it not", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    expect(factsOf(id)["progress"]).toBeNull();
    feed(id, `a line\r\n${OSC("9", "4;3;50", "\x07")}`);
    expect(factsOf(id)["progress"]).toBe("4;3;50");
    feed(id, OSC("9", "4;3;75", "\x1b\\"));
    expect(factsOf(id)["progress"]).toBe("4;3;75");
    // an empty payload clears it (a notification does)
    feed(id, OSC("9", "", "\x07"));
    expect(factsOf(id)["progress"]).toBe("");
    // a payload with a character of control loses it
    feed(id, `${OSC("9", "a\x01b\x7fc\x1b", "\x07")}x`);
    expect(factsOf(id)["progress"]).toBe("abc");
    // a sequence of another kind changes nothing
    feed(id, `${OSC("133;A", "", "\x07")}${OSC("0", "a title", "\x07")}${OSC("1", "an icon", "\x07")}${OSC("52", "c;aGVsbG8=", "\x07")}`);
    expect(factsOf(id)["progress"]).toBe("abc");
    expect(factsOf(id)["title"]).toBe("a title");
  });

  test("C-5, #884 a progress cut between two chunks is read whole, AT EVERY CUT of the stream", { timeout: 60_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    const sequence = "before\x1b]9;4;1;25\x07after";
    for (let cut = 0; cut <= sequence.length; cut++) {
      feed(id, "\x1b]9;4;0\x07"); // a progress of reset before each cut
      expect(factsOf(id)["progress"]).toBe("4;0");
      feed(id, sequence.slice(0, cut));
      feed(id, sequence.slice(cut));
      expect({ cut, progress: factsOf(id)["progress"] }).toEqual({ cut, progress: "4;1;25" });
    }
  });

  test("C-5, #884 a payload longer than the cap of 256 characters is cut at 256", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    feed(id, OSC("9", "x".repeat(300), "\x07"));
    expect(factsOf(id)["progress"]).toHaveLength(256);
    feed(id, OSC("9", "✳".repeat(300), "\x07"));
    expect([...factsOf(id)["progress"] as string]).toHaveLength(256);
  });
});

describe("#811 piece 1b — regexp-test", () => {
  test("C-9 a pattern and a text: t or nil; the flags i, m and s are the third argument; a pattern or a flag that is not known is an error", () => {
    expect(val(piece.ed, '(regexp-test "b" "abc")')).toBe(true);
    expect(val(piece.ed, '(regexp-test "B" "abc")')).toBe(false);
    expect(val(piece.ed, '(regexp-test "B" "abc" "i")')).toBe(true);
    expect(val(piece.ed, String.raw`(regexp-test "^b$" "a\nb")`)).toBe(false);
    expect(val(piece.ed, String.raw`(regexp-test "^b$" "a\nb" "m")`)).toBe(true);
    expect(val(piece.ed, String.raw`(regexp-test "a.b" "a\nb")`)).toBe(false);
    expect(val(piece.ed, String.raw`(regexp-test "a.b" "a\nb" "s")`)).toBe(true);
    const braille = String.fromCodePoint(0x280b);
    expect(val(piece.ed, '(regexp-test "^' + braille + ' " "' + braille + ' x")')).toBe(true);
    expect(val(piece.ed, '(regexp-test "[\\\\\\\\u{2800}-\\\\\\\\u{28FF}] " "' + braille + ' x")')).toBe(true);
    expect(val(piece.ed, '(regexp-test "[\\\\\\\\u{2800}-\\\\\\\\u{28FF}] " "x")')).toBe(false);
    expect(() => val(piece.ed, '(regexp-test "(" "abc")')).toThrow();
    expect(() => val(piece.ed, '(regexp-test "a" "abc" "g")')).toThrow();
    expect(() => val(piece.ed, '(regexp-test "a")')).toThrow();
  });
});

describe("#811 piece 1b — the manifests, one file of data by agent", () => {
  const MANIFESTS = "agy amp claude cline codex copilot cursor devin droid gemini grok hermes kilo kimi kiro letta maki muse opencode pi qodercli qwen codebuddy".split(" ");

  test("C-3 the engine knows 23 manifests, one by agent; every rule has its head and one of the regions, in the order of its priority", () => {
    const names: string[] = val(piece.ed, "(mapcar (lambda (m) (hashmap-get m \"program\")) editor/agents/state/agent-manifests)") as string[];
    expect([...names].sort()).toEqual([...MANIFESTS].sort());
    for (const name of names) {
      // an alias with a space in it is a name a program can never have ("letta code" beside "letta-code")
      const aliases = val(piece.ed, `(hashmap-get (agent-manifest-for (list ${lisp(name)})) "aliases")`) as string[];
      for (const alias of aliases) expect({ name, alias, oneWord: !/\s/.test(alias) }).toEqual({ name, alias, oneWord: true });
      const rules = val(piece.ed, `(hashmap-get (agent-manifest-for (list ${lisp(name)})) "rules")`) as Record<string, unknown>[];
      const priorities = rules.map((rule) => rule["priority"] as number);
      expect(priorities).toEqual([...priorities].sort((a, b) => b - a));
      for (const rule of rules) {
        expect(rule["id"]).toEqual(expect.any(String));
        expect(["idle", "working", "blocked", "done", "unknown"]).toContain(String(rule["state"]));
        // the engine takes a priority for a number and a region for a STRING of one of the eleven shapes: a list would throw at every call
        expect(typeof rule["priority"]).toBe("number");
        const region = rule["region"];
        expect(typeof region === "string" && (region === "title" || region === "progress" || region === "screen" || /^\(bottom \d+\)$/.test(region) || /^top_non_empty_lines\(\d+\)$/.test(region) || ["after_last_prompt_marker", "before_current_prompt_marker", "whole_recent_without_current_prompt_marker", "prompt_box_body", "last_non_empty_above_prompt_box", "after_last_horizontal_rule"].includes(region))).toBe(true);
        // every pattern compiles with its flags, in the rules and in their sub-conditions
        const walk = (condition: Record<string, unknown>): void => {
          for (const key of ["regex", "line-regex"]) {
            const patterns = condition[key] as string[] | undefined;
            const flags = condition[`${key}-flags`] as string[] | undefined;
            if (patterns) expect(flags?.length).toBe(patterns.length);
            for (const [i, pattern] of (patterns ?? []).entries()) expect(() => val(piece.ed, `(regexp-test ${lispPattern(pattern!)} "" ${lisp(flags![i]!)})`)).not.toThrow();
          }
          for (const key of ["any", "all", "not"]) for (const child of (condition[key] as Record<string, unknown>[] | undefined) ?? []) walk(child);
        };
        walk(rule);
      }
    }
  });

  test("C-3 claude: the 17 rules of herdr are ALL carried and the 7 rules of tmax; the title is read before the screen; the file says its source and its count", () => {
    const claude = val(piece.ed, '(agent-manifest-for (list "zsh" "claude-code"))') as Record<string, unknown>;
    expect(claude["program"]).toBe("claude");
    expect(String(claude["source"])).toContain("herdr 2026.10.11.1");
    expect(String(claude["source"])).toContain("Apache 2.0");
    const ids = (claude["rules"] as Record<string, unknown>[]).map((rule) => rule["id"]);
    // #884: every rule of claude.toml is carried now (the translator refuses to drop one); the 7 rules of tmax beside them
    expect(ids).toHaveLength(24);
    expect(ids.filter((id) => !String(id).startsWith("tmax_"))).toHaveLength(17);
    expect(ids.filter((id) => String(id).startsWith("tmax_"))).toHaveLength(7);
    // the header of the file counts what it names: the rules of tmax are not "carried"
    const head = readFileSync(join(REPO, "src/tlisp/core/agents/claude.tlisp"), "utf8").split("\n").slice(0, 12).join("\n");
    expect(head).toMatch(/^;; 17 rules carried and 7 of tmax, in the order of their priority\./m);
    expect(head).not.toMatch(/rules carried\./);
    // the prompt of permission of a bash command is carried: its region is the screen (measured, RECORD-811, M-3)
    expect(ids).toContain("bash_permission_prompt");
    // the three screens of a first run, each by a rule of tmax that asks for two strings of its screen
    const own = Object.fromEntries((claude["rules"] as Record<string, unknown>[]).filter((rule) => ["tmax_first_run_welcome", "tmax_first_run_continue", "tmax_trust_dialog"].includes(String(rule["id"]))).map((rule) => [rule["id"], rule]));
    expect(Object.fromEntries(Object.entries(own).map(([id, rule]) => [id, (rule as Record<string, unknown>).contains]))).toEqual({
      tmax_first_run_welcome: ["Let's get started.", "To change this later, run /theme"],
      tmax_first_run_continue: ["Security notes:", "Press Enter to continue"],
      tmax_trust_dialog: ["trust this folder", "Enter to confirm", "Esc to cancel"],
    });
    expect(ids.slice(0, 2)).toEqual(["osc_title_working", "transcript_viewer"]);
    // the rules of the two areas of #884 are in the file: the progress of the title, the regions of the screen
    for (const id of ["osc_progress_idle", "background_agents_working", "live_blocked_form", "generic_permission_prompt", "live_prompt_box"]) expect(ids).toContain(id);
    // the rule of tmax sits under the rule of a turn that goes on (970) and over the idle of the title (250)
    expect(ids.indexOf("tmax_turn_done")).toBeGreaterThan(ids.indexOf("live_turn_working"));
    expect(ids.indexOf("tmax_turn_done")).toBeLessThan(ids.indexOf("osc_title_idle"));
    expect(ids.filter((id) => id === "tmax_turn_done")).toHaveLength(1);
    // an agent herdr does not know: a manifest of tmax without a rule
    expect(val(piece.ed, '(hashmap-get (agent-manifest-for (list "codebuddy")) "rules")')).toEqual([]);
  });

  test("C-3 the files of data are what the translator writes from the fixture of the manifests of herdr: run on the fixture, it writes the 23 files of the tree byte for byte", { timeout: 60_000 }, () => {
    // a file edited by hand, or a translator that changed what it writes, is read here: the files are never edited by hand
    const out = mkdtempSync(join(tmpdir(), "tr811b-"));
    try {
      const run = Bun.spawnSync([process.execPath, join(REPO, "scripts/translate-agent-manifests.ts"), join(REPO, "test/fixtures/terminal-811b/herdr-remote"), out]);
      // #884: the translator refuses to drop a rule: on the fixture of the 22 manifests, 144 carried, 0 dropped
      expect({ exit: run.exitCode, stderr: run.stderr.toString() }).toEqual({ exit: 0, stderr: "" });
      expect(run.stdout.toString()).toContain("22 manifests of herdr: 144 rules carried, 0 dropped; 1 manifest of tmax (codebuddy)");
      const inTree = join(REPO, "src/tlisp/core/agents");
      // the files of data of the tree: every file of the folder beside the engine (and beside the list of the
      // agents, which is code too: piece 2 of #811; beside the hooks, code too: piece 3 of #811; and beside the
      // buffer of the agents, code too: piece 5 of #811)
      const standing = readdirSync(inTree).filter((file) => file.endsWith(".tlisp") && !["state.tlisp", "list.tlisp", "hooks.tlisp", "buffer.tlisp"].includes(file)).sort();
      const written = readdirSync(out).filter((file) => file.endsWith(".tlisp")).sort();
      expect(written).toHaveLength(23);
      expect(written).toEqual(standing);
      for (const file of written) expect([file, readFileSync(join(out, file), "utf8")]).toEqual([file, readFileSync(join(inTree, file), "utf8")]);
    } finally {
      // the folder this row made, and only it: under the temp folder, its name begins with `tr811b-`
      if (!realpathSync(out).startsWith(realpathSync(tmpdir())) || !basename(out).startsWith("tr811b-")) throw new Error(`not a folder of this row: ${out}`);
      rmSync(out, { recursive: true, force: true });
    }
  });
});

describe("#811 piece 1b — the engine", () => {
  test("C-4 the first program a manifest names gives the agent: by its program or by an alias; none gives nil", () => {
    executeTlisp(piece.ed, TM_MANIFEST);
    expect(val(piece.ed, '(hashmap-get (agent-manifest-for (list "zsh" "codex")) "program")')).toBe("codex");
    expect(val(piece.ed, '(hashmap-get (agent-manifest-for (list "claude-code")) "program")')).toBe("claude");
    expect(val(piece.ed, '(hashmap-get (agent-manifest-for (list "gemini" "codex")) "program")')).toBe("gemini");
    expect(val(piece.ed, '(agent-manifest-for (list "zsh" "cat"))')).toBeNull();
    expect(val(piece.ed, "(agent-manifest-for nil)")).toBeNull();
  });

  test("C-4 the order is the priority: a rule of the title beats a rule of the screen below it, and a rule of the screen beats a rule of the title below it; the label is the id of the rule", () => {
    executeTlisp(piece.ed, TM_MANIFEST);
    expect(engineState("tm-manifest", "x idle", '(list "WORKING")')).toMatchObject({ state: "working", label: "title-working" });
    expect(engineState("tm-manifest", "idle", '(list "WORKING")')).toMatchObject({ state: "working", label: "screen-working" });
    expect(engineState("tm-manifest", "idle", '(list "quiet")')).toMatchObject({ state: "idle", label: "title-idle" });
  });

  test("C-4 the match: a line rule on each line; a pattern of the text as a whole with its flags; contains on the text and without folding the case; any needs one, all needs every, not refuses", () => {
    const rule = (match: string): string => `(agent-state-of (hashmap "rules" (list (hashmap "id" "r" "state" "blocked" "priority" 1 "region" "screen" ${match}))) nil`;
    expect(val(piece.ed, `${rule(String.raw`"line-regex" (list "^a b$") "line-flags" (list "")`)} (list "x" "a b" "y"))`)).toMatchObject({ state: "blocked" });
    expect(val(piece.ed, `${rule(String.raw`"line-regex" (list "^b") "line-flags" (list "")`)} (list "a b"))`)).toMatchObject({ state: "idle" });
    expect(val(piece.ed, `${rule(String.raw`"regex" (list "^a\nb$") "regex-flags" (list "")`)} (list "a" "b"))`)).toMatchObject({ state: "blocked" });
    expect(val(piece.ed, `${rule(String.raw`"regex" (list "A\nB") "regex-flags" (list "i")`)} (list "a" "b"))`)).toMatchObject({ state: "blocked" });
    expect(val(piece.ed, `${rule(String.raw`"contains" (list "a" "bc")`)} (list "x a y" "z bc"))`)).toMatchObject({ state: "blocked" });
    expect(val(piece.ed, `${rule(String.raw`"contains" (list "A")`)} (list "a"))`)).toMatchObject({ state: "idle" });
    expect(val(piece.ed, `${rule(String.raw`"any" (list (hashmap "contains" (list "no")) (hashmap "contains" (list "yes")))`)} (list "yes"))`)).toMatchObject({ state: "blocked" });
    expect(val(piece.ed, `${rule(String.raw`"all" (list (hashmap "contains" (list "a")) (hashmap "contains" (list "b")))`)} (list "a"))`)).toMatchObject({ state: "idle" });
    expect(val(piece.ed, `${rule(String.raw`"contains" (list "a") "not" (list (hashmap "contains" (list "b")))`)} (list "a b"))`)).toMatchObject({ state: "idle" });
    expect(val(piece.ed, `${rule(String.raw`"contains" (list "a") "not" (list (hashmap "contains" (list "b")))`)} (list "a c"))`)).toMatchObject({ state: "blocked" });
    // a rule without a match matches nothing
    expect(val(piece.ed, `${rule("")} (list "a"))`)).toMatchObject({ state: "idle" });
  });

  test("C-4 of the patterns of one key SOME match (the second alone too); of two rules of one priority that both match, the FIRST in the manifest wins", () => {
    const rule = (id: string, state: string, match: string): string => `(hashmap "id" ${lisp(id)} "state" ${lisp(state)} "priority" 1 "region" "screen" ${match})`;
    const state = (...rules: string[]): Record<string, unknown> => val(piece.ed, `(agent-state-of (hashmap "rules" (list ${rules.join(" ")})) nil (list "a b"))`) as Record<string, unknown>;
    // the first pattern of the key does not match: the second does
    expect(state(rule("r", "blocked", String.raw`"line-regex" (list "^zzz" "b") "line-flags" (list "" "")`))).toMatchObject({ state: "blocked" });
    expect(state(rule("r", "blocked", String.raw`"line-regex" (list "^zzz" "^yyy") "line-flags" (list "" "")`))).toMatchObject({ state: "idle" });
    // one priority: the first in the manifest wins, whatever the state of the second
    expect(state(rule("first", "blocked", String.raw`"contains" (list "a")`), rule("second", "working", String.raw`"contains" (list "b")`))).toEqual({ state: "blocked", label: "first" });
    expect(state(rule("first", "working", String.raw`"contains" (list "a")`), rule("second", "blocked", String.raw`"contains" (list "b")`))).toEqual({ state: "working", label: "first" });
  });

  test("C-4 the regions: the last N lines, every line, the title (nothing when there is none) — the lines are those of the screen that are not blank", () => {
    const rule = (region: string): string => `(agent-state-of (hashmap "rules" (list (hashmap "id" "r" "state" "working" "priority" 1 "region" ${region} "line-regex" (list "old") "line-flags" (list "")))) nil`;
    const lines = '(list "old" "new")';
    expect(val(piece.ed, `${rule('"(bottom 1)"')} ${lines})`)).toMatchObject({ state: "idle" });
    expect(val(piece.ed, `${rule('"(bottom 2)"')} ${lines})`)).toMatchObject({ state: "working" });
    expect(val(piece.ed, `${rule('"screen"')} ${lines})`)).toMatchObject({ state: "working" });
    const onTitle = (title: string | null): unknown => val(piece.ed, `(agent-state-of (hashmap "rules" (list (hashmap "id" "r" "state" "working" "priority" 1 "region" "title" "line-regex" (list "old") "line-flags" (list "")))) ${title === null ? "nil" : lisp(title)} (list "old"))`);
    expect(onTitle(null)).toMatchObject({ state: "idle" });
    expect(onTitle("nothing")).toMatchObject({ state: "idle" });
    expect(onTitle("the old one")).toMatchObject({ state: "working" });
  });

  test("C-4 no rule matched: idle, and the label says it is the fallback; the state of a rule that matched is its own, unknown included", () => {
    const manifest = `(hashmap "rules" (list (hashmap "id" "viewer" "state" "unknown" "priority" 1 "region" "screen" "contains" (list "transcript"))))`;
    expect(engineState(manifest, "a title", '(list "a prompt")')).toEqual({ state: "idle", label: "default_known_agent_idle_fallback" });
    expect(engineState(manifest, null, '(list "showing transcript")')).toEqual({ state: "unknown", label: "viewer" });
    expect(engineState('(hashmap "rules" nil)', null, '(list "anything")')).toEqual({ state: "idle", label: "default_known_agent_idle_fallback" });
  });

  test("C-7 an init corrects the data without a new build: a manifest put first in agent-manifests names a new agent, and its version of claude wins over the file", { timeout: 60_000 }, async () => {
    const id = await withStandIn("tm");
    expect(agentOf(id)).toBeNull();
    executeTlisp(piece.ed, TM_MANIFEST);
    executeTlisp(piece.ed, "(agent-manifests-set (cons tm-manifest editor/agents/state/agent-manifests))");
    const agent = await waitFor(() => agentOf(id), (a) => a?.agent === "tm", "the manifest of the init");
    expect(agent).toMatchObject({ status: "idle", label: "default_known_agent_idle_fallback" });
    feed(id, "WORKING\r\n");
    expect(agentOf(id)).toMatchObject({ agent: "tm", status: "working", label: "screen-working" });
    // a corrected manifest of claude, first: its rule is read in place of the sixteen of the file
    executeTlisp(piece.ed, `(agent-manifests-set (cons (hashmap "program" "claude" "rules" (list (hashmap "id" "mine" "state" "blocked" "priority" 1 "region" "screen" "contains" (list "x")))) editor/agents/state/agent-manifests))`);
    expect(val(piece.ed, '(hashmap-get (agent-manifest-for (list "claude")) "rules")')).toHaveLength(1);
  });
});

describe("#811 piece 1b — agent-of-terminal", () => {
  test("C-5, C-6 the program is the identity: a terminal whose family runs claude answers {id, agent, status, label, folder, alive, title, output-ago} and is in the list", { timeout: 30_000 }, async () => {
    const id = await withStandIn();
    const agent = await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    // (output-ago since piece 2 of #811: the list of the agents orders its rows by it;
    //  session since piece 3 of #811: the session the agent reported through its hook, nil without a report)
    expect(Object.keys(agent ?? {})).toEqual(["id", "agent", "status", "label", "folder", "alive", "title", "output-ago", "session"]);
    expect(agent).toMatchObject({ id, agent: "claude", status: "idle", label: "default_known_agent_idle_fallback", folder: join(piece.work, "one"), alive: true, title: null });
    // output-ago is a clock: it is not compared between two calls (as the row of the facts says)
    const { "output-ago": _agoOfOne, ...one } = agent!;
    const [inTheList] = val(piece.ed, "(agent-of-terminal)") as Record<string, unknown>[];
    const { "output-ago": _agoOfTheList, ...listed } = inTheList!;
    expect(listed).toEqual(one);
    expect(typeof inTheList!["output-ago"]).toBe("number");
    expect(val(piece.ed, '(agent-of-terminal "term-none")')).toBeNull();
    expect(() => val(piece.ed, "(agent-of-terminal 7)")).toThrow();
  });

  test("C-5 the trace on the screen is nothing (C-5 of the first piece REPLACED): a shell that printed the footer of Claude Code is not an agent", { timeout: 30_000 }, async () => {
    const id = await terminalIn(join(piece.work, "two"));
    run(id, "printf 'esc to interrupt\\n'");
    await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => text.includes("esc to interrupt"), "the text on the screen");
    expect(agentOf(id)).toBeNull();
    expect(val(piece.ed, "(agent-of-terminal)")).toEqual([]);
    writeFileSync(join(piece.work, "two", "claude-notes.txt"), "a note that is not an agent\n");
    run(id, "cat ./claude-notes.txt");
    await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => text.includes("not an agent"), "the output of cat");
    expect(agentOf(id)).toBeNull();
  });

  test("C-6 no exited agent: after the program ended its terminal is not an agent and is not in the list; the facts then name no program (nothing keeps the name of a program that ended)", { timeout: 40_000 }, async () => {
    const id = await withStandIn("claude", 1);
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    await waitFor(() => agentOf(id), (a) => a === null, "the end of the stand-in");
    expect(val(piece.ed, "(agent-of-terminal)")).toEqual([]);
    expect(factsOf(id)).toMatchObject({ alive: true, programs: [] });
  });

  test("C-6 a program named in the command text of a `sh -c` is an agent while it runs and NO agent once it ended, though the shell lives on", { timeout: 60_000 }, async () => {
    const id = await terminalIn(join(piece.work, "one"));
    // the shell outlives the first command: it goes on to sleep for a while
    run(id, `/bin/sh -c "${standInPath("claude")} 3; /bin/sleep 12"`);
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in run by sh -c (the shell became it)");
    // the shell is back with its own line: nothing in its text names a program; the facts name what RUNS — sleep —
    // and the first command, named in the text of the shell, no longer
    await waitFor(() => agentOf(id), (a) => a === null, "the end of the stand-in, the shell still alive");
    expect(factsOf(id)).toMatchObject({ alive: true, programs: ["sleep"] });
    expect(val(piece.ed, "(agent-of-terminal)")).toEqual([]);
  });

  test("the state on the real capture of Claude Code of the first piece: a turn that ended is done, a turn that goes on is working", { timeout: 40_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    feed(id, RAW_PIECE_1.subarray(0, AT_PROMPT).toString());
    expect(agentOf(id)).toMatchObject({ status: "idle" });
    feed(id, RAW_PIECE_1.subarray(0, DONE_AT).toString());
    // #884: the box of the prompt (950) reads idle from its body alone, over the line of the end (500)
    expect(agentOf(id)).toMatchObject({ status: "idle", label: "live_prompt_box" });
    feed(id, RAW_PIECE_1.subarray(0, WORKING_AT).toString());
    expect(agentOf(id)).toMatchObject({ status: "working", label: "osc_title_working", title: "◐ Claude Code" });
  });

  test("the title is read first: the title Claude Code sets during a turn says working on a screen that holds nothing", { timeout: 30_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    feed(id, "\x1b]0;⠋ Claude Code\x07");
    expect(agentOf(id)).toMatchObject({ status: "working", label: "osc_title_working", title: "⠋ Claude Code" });
    feed(id, "\x1b]2;✳ Claude Code\x07");
    expect(agentOf(id)).toMatchObject({ status: "idle", label: "osc_title_idle" });
  });

  test("C-4 the lines a rule reads are those of the screen that are not blank: three blank lines under the line that matches do not hide it from (bottom 2)", { timeout: 30_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    executeTlisp(piece.ed, '(agent-manifests-set (cons (hashmap "program" "claude" "rules" (list (hashmap "id" "mine" "state" "working" "priority" 1 "region" "(bottom 2)" "line-regex" (list "WORKING") "line-flags" (list "i")))) editor/agents/state/agent-manifests))');
    feed(id, "\x1b[2J\x1b[HWORKING\r\n");
    expect(agentOf(id)).toMatchObject({ status: "working", label: "mine" });
    // the cursor goes three lines down: the screen ends with blank lines
    feed(id, "\r\n\r\n\r\n");
    // a blank line of a screen is a line of spaces
    expect(managerOf(piece.ed).getVisibleLines(id).slice(-2).join("").trim()).toBe("");
    expect(agentOf(id)).toMatchObject({ status: "working", label: "mine" });
  });

  test("C-7 a rule of an init that THROWS (a pattern that does not compile): that agent answers unknown and the label carries the message; the other agents are still answered", { timeout: 60_000 }, async () => {
    const claude = await withStandIn("claude");
    const tm = await withStandIn("tm");
    // both stand-ins are seen running BEFORE the init is set (the manifest of tm comes from it)
    await waitFor(() => agentOf(claude), (a) => a?.agent === "claude", "the stand-in claude in the family of its terminal");
    expect(agentOf(tm)).toBeNull();
    // the facts name the program that runs: that is what proves the second stand-in is seen (its agent is nothing before the init)
    await waitFor(() => factsOf(tm), (f) => (f["programs"] as string[]).includes("tm"), "the stand-in tm in the family of its terminal");
    executeTlisp(piece.ed, TM_MANIFEST);
    executeTlisp(piece.ed, '(agent-manifests-set (list (hashmap "program" "claude" "rules" (list (hashmap "id" "a-typo" "state" "blocked" "priority" 1 "region" "screen" "regex" (list "(") "regex-flags" (list "")))) tm-manifest))');
    const agents = val(piece.ed, "(agent-of-terminal)") as Record<string, unknown>[];
    const byAgent = Object.fromEntries(agents.map((agent) => [agent["agent"], agent]));
    expect(Object.keys(byAgent).sort()).toEqual(["claude", "tm"]);
    expect(byAgent["tm"]).toMatchObject({ status: "idle", label: "default_known_agent_idle_fallback" });
    expect(byAgent["claude"]).toMatchObject({ status: "unknown" });
    // the label carries the MESSAGE of the error, not the prefix alone (round 2, finding 3)
    expect(byAgent["claude"]?.["label"]).toBe("tmax_rule_error: Invalid regular expression: missing )");
  });
});

describe("#811 piece 1b — measured on the real agent (test/fixtures/terminal-811b/claude-real-811b.json)", () => {
  interface Moment { name: string; note?: string; title: string | null; measured: { status: string; label: string } | null; lines: string[] }
  // the paper says the shape of the screen it was captured on: the rows feed it into a terminal of THAT shape
  const PAPER = JSON.parse(readFileSync(join(REPO, "test/fixtures/terminal-811b/claude-real-811b.json"), "utf8")) as { cols: number; rows: number; welcomeWaits: unknown; moments: Moment[] };
  const MOMENTS = PAPER.moments;
  const moment = (name: string): Moment => MOMENTS.find((m) => m.name === name)!;
  /** What the engine answers for the moment NAME: its title (when it set one and WITH-TITLE) on the terminal, then its screen on a cleared one. */
  const answer = (id: string, name: string, withTitle = true): [string | undefined, string | undefined] => {
    const m = moment(name);
    // a line of 120 columns is not wrapped again: the terminal takes the shape of the paper before the screen is fed
    managerOf(piece.ed).resize(id, PAPER.cols, PAPER.rows);
    feed(id, "\x1b[2J\x1b[H");
    if (withTitle && m.title !== null) feed(id, `\x1b]0;${m.title}\x07`);
    feed(id, `${m.lines.join("\r\n")}\r\n`);
    const agent = agentOf(id);
    return [agent?.status as string | undefined, agent?.label as string | undefined];
  };
  /** The state and the label by moment. */
  const ANSWERS: Record<string, [string, string]> = {
    // the THREE screens of a FIRST run wait for a key: the rules of tmax, measured (the welcome, the selector of the
    // theme, too: nothing typed, it stood for 82 seconds — welcomeWaits in the paper)
    welcome: ["blocked", "tmax_first_run_welcome"],
    "security-notes": ["blocked", "tmax_first_run_continue"],
    "trust-dialog": ["blocked", "tmax_trust_dialog"],
    // the title is read first: the rule of the title beats every rule of the screen of a lower priority
    // #884: the box of the prompt (950) reads idle over the idle of the title (250); a turn keeps its title (1100)
    prompt: ["idle", "live_prompt_box"],
    working: ["working", "osc_title_working"],
    // F-11: the box of the prompt (950) reads idle here; done comes from the report of the hook (piece 3)
    done: ["idle", "live_prompt_box"],
  };

  test("C-8 the six moments of a REAL Claude Code in a terminal of tmax, with the title it had set", { timeout: 60_000 }, async () => {
    expect(MOMENTS.map((m) => m.name)).toEqual(["welcome", "security-notes", "trust-dialog", "prompt", "working", "done"]);
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    for (const m of MOMENTS) expect([m.name, ...answer(id, m.name)]).toEqual([m.name, ...ANSWERS[m.name]!]);
    // #884: the box of the prompt (950) reads idle over the line of the end (500) on the same screen
    expect(agentOf(id)).toMatchObject({ agent: "claude", status: "idle", label: "live_prompt_box", title: "✳ Claude Code" });
  });

  test("C-8 without the title the screen alone is read: a line of thought says working (the rule of herdr), the end of a turn done, the three screens of a first run blocked, the prompt the idle of the fallback", { timeout: 60_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    // the paper: `esc to interrupt' is not on the screen yet; the line of thought `✢ Gitifying…' is, and the rule of herdr reads it
    expect(moment("working").lines.some((l) => l.includes("esc to interrupt"))).toBe(false);
    expect(moment("working").lines.some((l) => /^✢ .*…$/.test(l.trim()))).toBe(true);
    expect(answer(id, "working", false)).toEqual(["working", "live_turn_working"]);
    expect(answer(id, "prompt", false)).toEqual(["idle", "live_prompt_box"]);
    expect(answer(id, "done", false)).toEqual(["idle", "live_prompt_box"]);
    expect(answer(id, "security-notes", false)).toEqual(["blocked", "tmax_first_run_continue"]);
    expect(answer(id, "trust-dialog", false)).toEqual(["blocked", "tmax_trust_dialog"]);
    expect(answer(id, "welcome", false)).toEqual(["blocked", "tmax_first_run_welcome"]);
  });

  test("C-8 a rule of blocked is strict: the sentence that asks for Enter, ALONE on a screen, is not the screen of the security notes and is not blocked", { timeout: 60_000 }, async () => {
    const id = await withStandIn();
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    // what a tool may print in the result of a command: the sentence without the notes it belongs to
    expect(answer(id, "security-notes", false)).toEqual(["blocked", "tmax_first_run_continue"]);
    feed(id, "\x1b[2J\x1b[Hsome output of a tool\r\n\r\nPress Enter to continue\r\n");
    expect(managerOf(piece.ed).getVisibleLines(id).join("\n")).toContain("Press Enter to continue");
    expect(agentOf(id)).toMatchObject({ status: "idle", label: "default_known_agent_idle_fallback" });
  });

  test("C-8 the paper says what the engine answered BEFORE the rules of the first run: idle for the three screens that wait for a key; and it carries the run that settled the welcome", () => {
    expect(moment("security-notes").measured).toEqual({ status: "idle", label: "default_known_agent_idle_fallback" });
    expect(moment("trust-dialog").measured).toEqual({ status: "idle", label: "default_known_agent_idle_fallback" });
    expect(moment("welcome").measured).toEqual({ status: "idle", label: "default_known_agent_idle_fallback" });
    expect(moment("prompt").measured).toEqual({ status: "idle", label: "osc_title_idle" });
    expect(moment("working").measured).toEqual({ status: "working", label: "osc_title_working" });
    expect(moment("done").measured).toEqual({ status: "done", label: "tmax_turn_done" });
    // the titles the program set: a star at rest, the quarters of a circle at work
    expect(moment("prompt").title).toBe("✳ Claude Code");
    expect(moment("done").title).toBe("✳ Claude Code");
    expect(moment("working").title).toMatch(/^[◐◑] Claude Code$/);
    expect(moment("welcome").title).toBeNull();
    // the welcome was first said to go on by itself: a run that typed nothing after `claude` settled it
    expect(PAPER.welcomeWaits).toEqual({ on: "2026-12-23", typedAfterStart: false, stoodFromMs: 8873, stoodToMs: 91202, promptReachedWithoutAKey: false, measure: "GRADE/811b/real-agent-welcome.test.ts of the tab" });
    expect(moment("welcome").note).toContain("WAITS");
  });
});

describe("#811 piece 1b — the reference and the inventories", () => {
  test("C-10 the manual describes the primitive as the code answers it, and the .info is built from it; the baseline of the registry names terminal-facts and no longer agent-of-terminal", () => {
    const source = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8");
    const page = (name: string): string => new RegExp(`@deffn Function ${name} [^\\n]*\\n([\\s\\S]*?)\\n@end deffn`).exec(source)?.[1]?.replace(/\s+/g, " ") ?? "";
    const agent = page("agent-of-terminal");
    expect(agent).toMatch(/a hashmap by terminal with @code\{id\}, @code\{agent\}, @code\{status\}, @code\{label\}/);
    expect(agent).toMatch(/A trace on the screen is nothing/);
    expect(agent).toMatch(/no agent is kept as exited/);
    expect(agent).toMatch(/@code\{idle\}, @code\{working\}, @code\{blocked\}, @code\{done\} or @code\{unknown\}/);
    expect(agent).toMatch(/the title the program set on the terminal first/);
    expect(agent).toMatch(/Apache 2.0/);
    expect(agent).toMatch(/agent-manifests-set/);
    // the contract of the first piece is gone from the page (a mutant that brings a word of it back is read here)
    expect(agent).not.toMatch(/@code\{exited\}|@code\{waiting\}|is taken for one|the agent left its trace/);
    expect(page("terminal-facts")).toMatch(/names no agent/);
    expect(page("agent-state-of")).toMatch(/@code\{"\(bottom N\)"\}/);
    // #884: the page names the seven regions of herdr, the progress, and how a prompt of Codex is read
    expect(page("agent-state-of")).toMatch(/cut the way the manifest of herdr/);
    expect(page("agent-state-of")).toMatch(/a prompt of Codex is looked/);
    expect(page("terminal-facts")).toMatch(/cut at 256 characters/);
    expect(page("agent-of-terminal")).toMatch(/the progress/);
    expect(page("agent-manifests-set")).toMatch(/no new build is needed/);
    expect(page("regexp-test")).toMatch(/@code\{i\} \(the case folded\)/);
    const info = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");
    // the BUILT manual holds each entry under the head of its entry in the source (@r{…} unwrapped): the first row read
    // "Function: <name>" as a prefix, and a built file that named an entry otherwise passed it (a survivor of the walk)
    const ENTRIES = ["agent-of-terminal", "agent-state-of", "agent-manifest-for", "agent-manifests-set", "terminal-facts", "regexp-test"];
    for (const name of ENTRIES) {
      const head = new RegExp(`^@deffn Function ${name} (.*)$`, "m").exec(source)![1]!.replace(/@r\{([^}]*)\}/g, "$1");
      expect([name, info.includes(` -- Function: ${name} ${head}\n`)]).toEqual([name, true]);
    }
    const names = readFileSync(join(REPO, ".chore44-baseline/api-names-static.txt"), "utf8").split("\n");
    expect(names).toContain("terminal-facts");
    expect(names).not.toContain("agent-of-terminal");
  });
});

describe("#811 piece 1b — the cost", () => {
  test("C-7b the engine answers for the screen of claude and its twenty-one rules in under 40 ms; the facts alone make the read of the table of processes (its time is printed)", { timeout: 60_000 }, () => {
    const fixture = JSON.parse(readFileSync(join(REPO, "test/fixtures/terminal-811b/claude-real-811b.json"), "utf8")) as { moments: { name: string; title: string | null; lines: string[] }[] };
    const done = fixture.moments.find((m) => m.name === "done")!;
    const lines = `(list ${done.lines.map((l) => lisp(l)).join(" ")})`;
    const code = `(agent-state-of editor/agents/claude/claude-manifest ${lisp(done.title!)} ${lines})`;
    // #884: the box of the prompt (950) reads idle over the line of the end (500); the measure prints the cost
    expect(val(piece.ed, code)).toMatchObject({ state: "idle", label: "live_prompt_box" });
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) val(piece.ed, code);
    const ms = (performance.now() - t0) / 10;
    // measured 2026-12-22 at 23:20 (GRADE/811b/cost.test.ts): 6.0 ms by call, 4.0 for a turn, 2.6 on an empty screen
    console.log(`#811 the engine, claude, the end of a turn: ${ms.toFixed(2)} ms by call`);
    expect(ms).toBeLessThan(40);
    const t1 = performance.now();
    val(piece.ed, "(terminal-facts)");
    // the same measure: 140 to 170 ms by call on a machine under the load of another tab (one read of ps)
    console.log(`#811 the facts, no terminal open: ${(performance.now() - t1).toFixed(1)} ms by call`);
  });
});
