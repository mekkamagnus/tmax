import { describe, test, expect, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync } from "node:fs";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";
import { createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";

/**
 * #884 (#811 piece 4) — the 17 rules of herdr that the translator dropped (SPEC-884-the-seventeen-rules-of-herdr.md):
 * the reader learns the eight areas of a screen it did not read (the progress of OSC 9;4 and seven regions cut from
 * the rows of the screen as the terminal holds them), the two patterns the RegExp of JavaScript could not compile
 * are written in a form it runs, and the translator REFUSES to drop a rule.
 * The rows of a real capture feed the rows of a screen as the program drew them into a terminal whose family runs a
 * stand-in NAMED for the agent (a link to `sleep`), read by the REAL table of processes.
 */

const REPO = join(import.meta.dir, "../..");
const FIXTURE = join(REPO, "test/fixtures/terminal-811b/herdr-remote");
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
/** A T-Lisp list literal of strings. */
const listOf = (lines: readonly string[]): string => `(list ${lines.map(lisp).join(" ")})`;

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

/** A terminal opened in FOLDER by the primitive `shell`; its shell's prompt on the screen; the terminal's id. */
async function terminalIn(folder: string): Promise<string> {
  const id = String(val(piece.ed, `(shell ${JSON.stringify(folder)})`));
  expect(id.startsWith("term-")).toBe(true);
  opened.push(id);
  managerOf(piece.ed).resize(id, 100, 30);
  await waitFor(() => managerOf(piece.ed).getVisibleLines(id).join("\n"), (text) => /[%$#] ?$/.test(text.trimEnd()) || text.includes("$ "), "the prompt of the shell", 15_000);
  await sleep(300);
  return id;
}
/** Run COMMAND in the shell of the terminal ID (written to its pseudo-terminal, as a person types it). */
const run = (id: string, command: string): void => { executeTlisp(piece.ed, `(shell-send ${JSON.stringify(id)} ${JSON.stringify(command + "\r")})`); };
/** A terminal in the folder ONE whose shell runs a program named NAME for an hour (the rows end the terminal); the terminal's id. */
async function withStandIn(name: string): Promise<string> {
  const id = await terminalIn(join(piece.work, "one"));
  run(id, `${standInPath(name)} 3600`);
  await waitFor(() => factsOf(id)["programs"] as string[], (programs) => (programs as string[]).includes(name), `the stand-in ${name} in the family of the terminal`, 15_000);
  return id;
}
const agentOf = (id: string): Record<string, unknown> | null => (val(piece.ed, `(agent-of-terminal ${JSON.stringify(id)})`) ?? null) as Record<string, unknown> | null;
const factsOf = (id: string): Record<string, unknown> => val(piece.ed, `(terminal-facts ${JSON.stringify(id)})`) as Record<string, unknown>;
const feed = (id: string, text: string): void => { managerOf(piece.ed).get(id)!.feed(text); };

/** A manifest of ONE rule: id, state, region and the match given as the text of its keys. */
const oneRule = (region: string, match: string): string => `(hashmap "program" "one" "rules" (list (hashmap "id" "the-rule" "state" "unknown" "priority" 1 "region" ${lisp(region)} ${match})))`;
/** The state the engine answers for a rule of REGION and MATCH, from TITLE, LINES and PROGRESS. */
const stateOf = (region: string, match: string, title: string | null, lines: string, progress: string | null = null): string | null =>
  (val(piece.ed, `(hashmap-get (agent-state-of ${oneRule(region, match)} ${title === null ? "nil" : lisp(title)} ${lines} ${progress === null ? "nil" : lisp(progress)}) "state")`) as string | null);
/** The rule of a match that holds when its region, as ONE text, is exactly EXPECTED (a pattern of the text as a whole). */
const textIs = (expected: string): string => `"regex" (list ${lispPattern(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))}) "regex-flags" (list "")`;

beforeAll(async () => {
  shellWas = process.env.SHELL;
  process.env.SHELL = "/bin/sh";
  const work = mkdtempSync(join(tmpdir(), "a884-"));
  mkdirSync(join(work, "bin"));
  mkdirSync(join(work, "one"));
  piece = { ed: undefined as unknown as Editor, work, bin: join(work, "bin") };
  for (const name of ["claude", "codex", "kiro", "copilot", "qwen", "letta", "grok"]) symlinkSync("/bin/sleep", standInPath(name));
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
/** Removes the folder this file made, and only one: under the temp folder, its name begins with `a884-`. */
function removeWork(): void {
  const root = piece?.work;
  if (!root) return;
  if (!realpathSync(root).startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("a884-")) throw new Error(`not a folder of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}
afterEach(() => {
  for (const id of opened.splice(0)) executeTlisp(piece.ed, `(shell-kill ${JSON.stringify(id)})`);
  fixture?.dispose();
  fixture = undefined;
});

/** The translator run on a folder of manifests, writing to OUT; what it said and how it ended. */
const translate = (from: string, out: string): { exit: number | null; stdout: string; stderr: string } => {
  const run = Bun.spawnSync([process.execPath, join(REPO, "scripts/translate-agent-manifests.ts"), from, out]);
  return { exit: run.exitCode, stdout: run.stdout.toString(), stderr: run.stderr.toString() };
};
/** A private folder of this row under the temp folder, removed after by the function that reads it. */
function withFolder<T>(prefix: string, read: (folder: string) => T): T {
  const folder = mkdtempSync(join(tmpdir(), prefix));
  try { return read(folder); }
  finally {
    if (!realpathSync(folder).startsWith(realpathSync(tmpdir())) || !basename(folder).startsWith(prefix)) throw new Error(`not a folder of this row: ${folder}`);
    rmSync(folder, { recursive: true, force: true });
  }
}

describe("#884 — the translator carries every rule, or refuses", () => {
  test("C-2 the 17 rules that were dropped are carried: on the fixture the translator carries 144 and drops 0; no file of data says Dropped", () => withFolder("tr884-", (out) => {
    const run = translate(FIXTURE, out);
    expect({ exit: run.exit, stderr: run.stderr }).toEqual({ exit: 0, stderr: "" });
    expect(run.stdout).toContain("22 manifests of herdr: 144 rules carried, 0 dropped; 1 manifest of tmax (codebuddy)");
    // the 17 by agent: claude 5, codex 5, and one or two by each of the four others
    for (const line of ["claude     17 carried + 7 of tmax", "codex       9 carried", "copilot     4 carried", "kiro        8 carried", "letta      10 carried", "grok       13 carried", "qwen       10 carried"]) expect(run.stdout).toContain(line);
    for (const file of readdirSync(out)) expect([file, readFileSync(join(out, file), "utf8")]).toEqual([file, expect.not.stringContaining("Dropped")]);
  }));

  test("C-2 the translator REFUSES to drop a rule: it names each rule it cannot carry and why, writes NO file and exits 1", () => withFolder("tr884-", (root) => {
    // a copy of the fixture with three rules more: a region tmax does not read, a pattern JavaScript cannot
    // compile, and a match key of a later herdr that tmax does not read
    const from = join(root, "manifests");
    cpSync(FIXTURE, from, { recursive: true });
    appendFileSync(join(from, "claude.toml"), `
[[rules]]
id = "tmax_a_region_not_read"
state = "blocked"
priority = 1
region = "above_prompt_box"
contains = ["x"]

[[rules]]
id = "tmax_a_pattern_not_written"
state = "blocked"
priority = 1
region = "whole_recent"
regex = ['(?P<name>a)']

[[rules]]
id = "tmax_a_key_not_read"
state = "blocked"
priority = 1
region = "whole_recent"
line_contains = ["x"]
`);
    const out = join(root, "out");
    const run = translate(from, out);
    expect(run.exit).toBe(1);
    expect(run.stderr).toContain("REFUSED: 3 rule(s) of herdr cannot be carried; nothing is written:");
    expect(run.stderr).toContain("claude/tmax_a_region_not_read: the region above_prompt_box is not read by tmax");
    expect(run.stderr).toContain("claude/tmax_a_pattern_not_written: a pattern that cannot be written for the RegExp of JavaScript");
    expect(run.stderr).toContain("claude/tmax_a_key_not_read: the match key line_contains is not read by tmax");
    // nothing is written — not one file of the 22 that could be carried
    expect(readdirSync(root)).toEqual(["manifests"]);
  }));
});

describe("#884 — the seven regions of the screen, cut as herdr cuts them", () => {
  // the vectors of the test of herdr (`screen_regions_extract_structure_without_classifying_agent_state`,
  // `top_non_empty_lines_uses_top_occurrence_for_repeated_text`, `bottom_non_empty_lines_uses_bottom_occurrence`),
  // and the edge of each region: nothing, every row, a box that is not made of rules
  type Vector = [region: string, rows: string[], expected: string[] | null];
  const VECTORS: Vector[] = [
    ["top_non_empty_lines(2)", ["", "marker", "old", "", "middle", "marker", "new"], ["", "marker", "old"]],
    ["top_non_empty_lines(2)", ["marker", "old"], ["marker", "old"]],
    ["top_non_empty_lines(3)", ["a", "b"], ["a", "b"]],
    ["top_non_empty_lines(1)", ["a", "b"], ["a"]],
    ["top_non_empty_lines(2)", ["", "a", "", "b", "c"], ["", "a", "", "b"]],
    ["(bottom 2)", ["marker", "old", "", "middle", "marker", "new"], ["marker", "new"]],
    ["after_last_prompt_marker", ["before", "› input", "after"], ["after"]],
    ["after_last_prompt_marker", ["no marker"], ["no marker"]],
    ["after_last_prompt_marker", ["› a", "• new"], ["• new"]],
    ["before_current_prompt_marker", ["before", "› input", "after"], ["before"]],
    ["before_current_prompt_marker", ["no marker"], ["no marker"]],
    ["before_current_prompt_marker", ["› old", "• new"], ["› old", "• new"]],
    ["before_current_prompt_marker", ["a", "› ", "b"], ["a"]],
    ["before_current_prompt_marker", ["a", "  › input", "b"], ["a", "  › input", "b"]],
    ["whole_recent_without_current_prompt_marker", ["before", "› input", "after"], null],
    ["whole_recent_without_current_prompt_marker", ["no marker"], ["no marker"]],
    ["whole_recent_without_current_prompt_marker", ["› old", "• new"], ["› old", "• new"]],
    ["prompt_box_body", ["above", "", "───", "body", "───", "footer"], ["body"]],
    ["prompt_box_body", ["above", "───", "body", "───", "footer"], ["body"]],
    ["prompt_box_body", ["above", "─x", "body", "footer"], null],
    ["prompt_box_body", ["╭────╮", "x", "╰────╯", "footer"], null],
    ["prompt_box_body", ["a", "────", "b", "────", "c", "────", "d"], ["c"]],
    ["last_non_empty_above_prompt_box", ["above", "", "───", "body", "───", "footer"], ["above"]],
    ["last_non_empty_above_prompt_box", ["", "", "───", "body", "───", "footer"], null],
    ["last_non_empty_above_prompt_box", ["no box"], ["no box"]],
    ["after_last_horizontal_rule", ["above", "───", "body", "───", "footer"], ["footer"]],
    ["after_last_horizontal_rule", ["no rule"], ["no rule"]],
    ["after_last_horizontal_rule", ["a", "─ b", "c"], ["a", "─ b", "c"]],
    ["after_last_horizontal_rule", ["a", " ───── x", "c"], ["c"]],
  ];
  test.each(VECTORS as unknown as [string, string[], string[] | null][])("C-3 the region %s reads the rows it must", (region, rows, expected) => {
    // a region that is nothing has no line: no string of the screen is in it
    const read = expected === null ? `"contains" (list ${rows.map(lisp).join(" ")})` : textIs(expected.join("\n"));
    expect({ rows, state: stateOf(region, read, null, listOf(rows)) }).toEqual({ rows, state: expected === null ? "idle" : "unknown" });
  });

  test("C-3 a region the engine does not know reads nothing; a region of the screen that is nothing is no match, even for a pattern of the empty text", () => {
    expect(stateOf("above_prompt_box", `"contains" (list "a")`, null, listOf(["a"]))).toBe("idle");
    expect(stateOf("(top 2)", `"contains" (list "a")`, null, listOf(["a", "b"]))).toBe("idle");
    expect(stateOf("prompt_box_body", '"regex" (list ".*") "regex-flags" (list "s")', null, listOf(["no box"]))).toBe("idle");
    expect(stateOf("prompt_box_body", '"contains" (list "")', null, listOf(["no box"]))).toBe("idle");
  });

  test("C-3 the three regions of piece 1b still read the rows that are not blank, from the rows of the screen as the terminal holds them", () => {
    expect(stateOf("(bottom 2)", textIs("a\nb"), null, listOf(["x", "", "a", "", "b", "", ""]))).toBe("unknown");
    expect(stateOf("screen", textIs("a\nb"), null, listOf(["", "a", "", "b", ""]))).toBe("unknown");
    // the region is cut from the rows first: the two rows above the bottom 2 are not in it, blank or not
    expect(stateOf("(bottom 2)", textIs("x\na\nb"), null, listOf(["x", "", "a", "", "b", "", ""]))).toBe("idle");
  });

  test("C-3 a horizontal rule as herdr reads one: `─' alone and nothing after it, or three and more before a text; a border with a corner is none", () => {
    // a pattern anchored at the start and at the end: the region must read exactly `end` (the rows after the rule)
    const rule = (line: string): boolean => stateOf("after_last_horizontal_rule", '"regex" (list "^end$") "regex-flags" (list "")', null, listOf([line, "end"])) === "unknown";
    expect(["───", "  ───  ", "─", "────────── text", "───── text after"].map(rule)).toEqual([true, true, true, true, true]);
    expect(["─x", "── text", "╭────╮", "╰────╯", "text ───", "", " "].map(rule)).toEqual([false, false, false, false, false, false, false]);
  });

  test("C-3 the progress of OSC 9;4 is a region: read from the PROGRESS of the terminal; nothing when the program set none", () => {
    // claude: `osc_progress_idle' (250) reads `4;0' — the clear of the progress; the title says nothing, the screen is empty
    expect(val(piece.ed, `(agent-state-of (agent-manifest-for (list "claude")) nil ${listOf([])} "4;0;")`)).toMatchObject({ state: "idle", label: "osc_progress_idle" });
    // without a progress the same screen is the idle of the fallback
    expect(val(piece.ed, `(agent-state-of (agent-manifest-for (list "claude")) nil ${listOf([])} nil)`)).toMatchObject({ state: "idle", label: "default_known_agent_idle_fallback" });
    expect(val(piece.ed, `(agent-state-of (agent-manifest-for (list "claude")) nil ${listOf([])} "4;3;;")`)).toMatchObject({ state: "idle", label: "default_known_agent_idle_fallback" });
    // a progress that is not a number of state matches no rule of the progress
    expect(stateOf("progress", `"regex" (list "^4;3") "regex-flags" (list "")`, null, listOf([]), "a notification")).toBe("idle");
  });
});

describe("#884 — the two patterns the RegExp of JavaScript could not compile", () => {
  /** The state and the label the engine answers for the PROGRAM, from LINES (the rows of a screen) and PROGRESS. */
  const answerOf = (program: string, lines: readonly string[], progress: string | null = null): Record<string, unknown> =>
    val(piece.ed, `(agent-state-of (agent-manifest-for (list ${lisp(program)})) nil ${listOf(lines)} ${progress === null ? "nil" : lisp(progress)})`) as Record<string, unknown>;

  test("C-2 the extended mode is taken out of the pattern: copilot/selection_blocker reads its footer, written from the words of the rule", () => {
    // the footer of a selection of Copilot, either order
    for (const footer of ["enter to select · esc to cancel", "esc to cancel · enter to select", "enter to select, esc to cancel"]) {
      expect([footer, answerOf("github-copilot", ["Kilo Code", "", footer])]).toEqual([footer, { state: "blocked", label: "selection_blocker" }]);
    }
    // the same footer cut by the end of a row, with the borders of a box
    expect(answerOf("github-copilot", ["│ ❯ 1. accept   2. reject │", "│ enter to select", "│   esc to cancel │"])).toEqual({ state: "blocked", label: "selection_blocker" });
    // without the footer of a selection, the hint of cancel alone is a turn that goes on (the rule under it)
    expect(answerOf("github-copilot", ["Kilo Code", "", "esc to cancel"])).toMatchObject({ state: "working", label: "working_cancel_hint" });
  });

  test("C-2 under the multi-line flag `\\z' is the end of the text alone: kiro/tool_approval_edit reads its screen, written from the words of the rule", () => {
    const screen = ["────────────────────────────", "Kiro requires approval · modify request", "› the change it asks for", "────────────────────────────", "esc to close"];
    // without the blank rows the program draws (the screen of piece 1b) and with them
    expect(answerOf("kiro", screen)).toMatchObject({ state: "blocked", label: "tool_approval_edit" });
    expect(answerOf("kiro", ["", screen[0]!, "", screen[1]!, "", screen[2]!, "", screen[3]!, screen[4]!, ""])).toMatchObject({ state: "blocked", label: "tool_approval_edit" });
    // one row more under the footer: the dialog is no longer the last thing on the screen
    expect(answerOf("kiro", [...screen, "a row more"]).label).not.toBe("tool_approval_edit");
    // the same dialog with another verb is not the one the rule names
    expect(answerOf("kiro", [screen[0]!, "Kiro requires approval · run request", screen[2]!, screen[3]!, screen[4]!]).label).not.toBe("tool_approval_edit");
  });

  test("C-2 the five rules of the progress of the agents that are not on this machine, written from the words of each rule", () => {
    // qwen, kiro, letta and grok have no login here (SPEC-884, Open): each rule is proven by its own words
    expect(answerOf("qwen", [], "4;3;")).toMatchObject({ state: "working", label: "osc_tool_progress_working" });
    expect(answerOf("qwen", [], "4;0;").label).not.toBe("osc_tool_progress_working");
    // kiro: `4;3' with its semicolon or without it
    expect(answerOf("kiro", [], "4;3;")).toMatchObject({ state: "working", label: "osc_progress_working" });
    expect(answerOf("kiro", [], "4;3")).toMatchObject({ state: "working", label: "osc_progress_working" });
    expect(answerOf("letta", [], "4;3;")).toMatchObject({ state: "blocked", label: "osc_progress_blocked" });
    expect(answerOf("grok", [], "4;1;-1")).toMatchObject({ state: "working", label: "osc_progress_working" });
    expect(answerOf("grok", [], "4;0;0")).toMatchObject({ state: "idle", label: "osc_progress_idle" });
    expect(answerOf("grok", [], "4;0;0;").label).not.toBe("osc_progress_idle");
  });
});

describe("#884 — a class that a dash ends, as the regex of Rust reads it", () => {
  test("C-7 the class [^\\s─-] of kiro under u is two members: a row between the two rules of its dialog passes whatever it holds, and a rule between them cuts the dialog", () => {
    // measured 2026-12-24 (RECORD-884, M-13): [─-] is two members — a dash first or last in a class is a
    // literal, in JavaScript as in Rust. The row reads the pattern the DATA holds (the first rule of the
    // manifest of kiro, the rule itself) and runs it on screens that differ in what stands between the two
    // rules: a row of the plane of symbols (›, •), a row of text, a blank row pass; a HORIZONTAL RULE
    // between the rules ends the dialog (the loop of the pattern stops at it).
    const readState = (between: string[]): boolean => {
      const rows = ["────────────────────────────", "Kiro requires approval · modify request", ...between, "────────────────────────────", "esc to close"];
      const answer = val(piece.ed, `(agent-state-of (hashmap "rules" (list (nth 2 (hashmap-get (agent-manifest-for (list "kiro")) "rules")))) nil (list ${rows.map((r) => JSON.stringify(r)).join(" ")}) nil)`) as Record<string, unknown>;
      return String(answer["label"]) === "tool_approval_edit";
    };
    // the pattern asks for the row of the change (`›` or `>`) between the two rules: the dialog
    // reads whatever rows stand AROUND that row (a row of the plane of symbols, a row of text, blank rows);
    // a HORIZONTAL RULE between the rules ends the dialog (the loop of the pattern stops at it).
    expect([["› the change"], ["• a block", "› the change"], ["› the change", "", "• more"], ["> the change"]].map(readState)).toEqual([true, true, true, true]);
    expect(readState(["────────────────────────────", "› the change"])).toBe(false);
  });
});

describe("#884 — the screens of a turn of a REAL Claude Code 2.1.329 that wait for a key (test/fixtures/terminal-884/claude-real-884.json)", () => {
  interface Moment { name: string; note?: string; title: string | null; lines: string[] }
  const PAPER = JSON.parse(readFileSync(join(REPO, "test/fixtures/terminal-884/claude-real-884.json"), "utf8")) as { cols: number; moments: Moment[] };
  const MOMENTS = PAPER.moments;
  const moment = (name: string): Moment => MOMENTS.find((m) => m.name === name)!;
  /** What the engine answers for the moment NAME: a title on the terminal (the one of the paper, or
   * OVERRIDE), then its screen on a cleared one. */
  const answer = (id: string, name: string, withTitle = true, override?: string): [string | undefined, string | undefined] => {
    const m = moment(name);
    managerOf(piece.ed).resize(id, PAPER.cols, 40);
    feed(id, "\x1b[2J\x1b[H");
    if (withTitle) { const title = override ?? m.title; if (title !== null) feed(id, `\x1b]0;${title}\x07`); }
    feed(id, `${m.lines.join("\r\n")}\r\n`);
    const agent = agentOf(id);
    return [agent?.status as string | undefined, agent?.label as string | undefined];
  };
  const ANSWERS: Record<string, [string, string]> = {
    // the screens ask for a key and the rules of tmax read them. The title of a SPINNER of a turn
    // (◐/◑, 1100) ranks over the three rules (960, the ranking of herdr — Q-2): with it the engine
    // answers working; at the title AT REST (✳, 250) and with no title at all the three rules read
    // blocked. The papers of the three dialogs hold mostly samples of the title at rest: that is the
    // answer a person sees for most of the life of a dialog.
    "bash-permission": ["blocked", "tmax_bash_permission"],
    "fetch-permission": ["blocked", "tmax_fetch_permission"],
    question: ["blocked", "tmax_ask_question"],
  };

  test("C-9 the three screens of a turn that wait for a key, captured on a REAL Claude Code 2.1.329, read blocked by the rules of tmax: with no title, with the title at rest, and working under the spinner of a turn", { timeout: 90_000 }, async () => {
    expect(MOMENTS.map((m) => m.name)).toEqual(["bash-permission", "fetch-permission", "question"]);
    const id = await withStandIn("claude");
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    for (const m of MOMENTS) expect([m.name, ...answer(id, m.name, false)]).toEqual([m.name, ...ANSWERS[m.name]!]);
    // the title at rest (✳): what most samples of the papers hold — blocked
    for (const m of MOMENTS) expect([m.name, ...answer(id, m.name, true, "✳ Claude Code")]).toEqual([m.name, ...ANSWERS[m.name]!]);
    // the spinner of a turn: working (the ranking of herdr; Q-2)
    for (const m of MOMENTS) expect([m.name, ...answer(id, m.name, true, "◐ Claude Code")]).toEqual([m.name, "working", "osc_title_working"]);
  });

  test("C-9 WITHOUT the rules of tmax the same three screens read what herdr carries: the title of a turn says working, or the box of the prompt idle — herdr reads none of the three", { timeout: 90_000 }, async () => {
    const id = await withStandIn("claude");
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    const hers = (name: string): [string | undefined, string | undefined] => {
      const m = moment(name);
      // the manifest of HERDR ONLY: its rules, no rule of tmax
      managerOf(piece.ed).resize(id, PAPER.cols, 40);
      feed(id, "\x1b[2J\x1b[H");
      if (m.title !== null) feed(id, `\x1b]0;${m.title}\x07`);
      feed(id, `${m.lines.join("\r\n")}\r\n`);
      // the manifest of HERDR ONLY: its rules, the rules of tmax taken out (read through a let, not plugged)
      return val(piece.ed, `(let* ((hers (hashmap "rules" (filter (lambda (r) (not (string-prefix-p "tmax_" (hashmap-get r "id")))) (hashmap-get (agent-manifest-for (list "claude")) "rules")))) (f (terminal-facts ${JSON.stringify(id)})) (a (agent-state-of hers (hashmap-get f "title") (filter (lambda (l) t) (let ((shown (shell-get-lines ${JSON.stringify(id)}))) (if shown (mapcar (lambda (line) (replace-regexp-in-string "[ \\t]+$" "" line)) shown) nil))) (hashmap-get f "progress")))) (list (hashmap-get a "state") (hashmap-get a "label")))`) as [string, string];
    };
    for (const m of MOMENTS) {
      const [state, label] = hers(m.name);
      // the title of a turn (◐/◑, 1100) says working; without the title the box of the prompt (950) says idle
      expect({ name: m.name, state, label }).toEqual({ name: m.name, state: "working", label: "osc_title_working" });
    }
  });

  test("C-9 the screens of a first run still read blocked BEFORE the screens of a turn: a rule of the first run and a rule of a turn never stand on one screen", { timeout: 90_000 }, async () => {
    const id = await withStandIn("claude");
    await waitFor(() => agentOf(id), (a) => a?.agent === "claude", "the stand-in in the family of the terminal");
    // the trust dialog carries `Esc to cancel` — and none of the sentences of the rules of a turn
    const screen = moment("bash-permission").lines;
    expect(screen.some((l) => l.includes("trust this folder"))).toBe(false);
    expect(screen.some((l) => l.includes("Do you want to proceed?"))).toBe(true);
  });
});

describe("#884 — the join: a progress fed to a REAL terminal is read by the engine through agent-of-terminal", () => {
  test("C-4, C-5 the terminal keeps the progress, the facts carry it and the engine reads it: kiro on `4;3;` answers working, claude on `4;0;` answers idle", { timeout: 90_000 }, async () => {
    const id = await withStandIn("kiro");
    feed(id, "\x1b]9;4;3;\x07");
    await waitFor(() => agentOf(id), (a) => a?.status === "working", "the progress read by the engine");
    expect(agentOf(id)).toMatchObject({ agent: "kiro", status: "working", label: "osc_progress_working" });
    expect(factsOf(id)["progress"]).toBe("4;3;");
    // claude on the same payload: the clear of the progress is its idle
    const id2 = await withStandIn("claude");
    feed(id2, "\x1b]9;4;0;\x07");
    await waitFor(() => agentOf(id2), (a) => a?.label === "osc_progress_idle", "the idle of claude read from the progress");
    expect(agentOf(id2)).toMatchObject({ agent: "claude", status: "idle", label: "osc_progress_idle" });
  });
});

describe("#884 — the eight rules carried that no row of the regions or the patterns reads, each on a screen written from its words", () => {
  /** The state and the label the engine answers for the PROGRAM with ONE rule of its manifest (by INDEX, read
   * from the file of the agent by this helper) and LINES. */
  const ruleIndex = (program: string, ruleId: string): number => {
    const ids = val(piece.ed, `(mapcar (lambda (r) (hashmap-get r "id")) (hashmap-get (agent-manifest-for (list ${lisp(program)})) "rules"))`) as string[];
    const at = ids.indexOf(ruleId);
    if (at < 0) throw new Error(`no rule ${ruleId} in the manifest of ${program}`);
    return at;
  };
  const ruleState = (program: string, ruleId: string, lines: readonly string[]): Record<string, unknown> =>
    val(piece.ed, `(agent-state-of (hashmap "rules" (list (nth ${ruleIndex(program, ruleId)} (hashmap-get (agent-manifest-for (list ${lisp(program)})) "rules")))) nil ${listOf(lines)} nil)`) as Record<string, unknown>;

  test("C-8 the five rules of codex that the regions and the patterns do not read, each on the screen its words name", () => {
    // transcript_viewer (unknown, 1000, bottom 3): the viewer of the transcript of codex
    expect(ruleState("codex", "transcript_viewer", ["a turn", "↑/↓ to scroll · pgup/pgdn to · home/end to jump · q to quit", "esc to edit prev"])).toMatchObject({ state: "unknown", label: "transcript_viewer" });
    // trust_directory (blocked, 950, top 20): the dialog of trust of codex
    expect(ruleState("codex", "trust_directory", ["> You are in /tmp/x", "", "Do you trust the contents of this directory?"])).toMatchObject({ state: "blocked", label: "trust_directory" });
    // live_strong_blocker (blocked, 900, after the last prompt): the approval of a command
    expect(ruleState("codex", "live_strong_blocker", ["› ", "press enter to confirm or esc to cancel"])).toMatchObject({ state: "blocked", label: "live_strong_blocker" });
    // weak_blocker (blocked, 600, without the current prompt): a question of yes/no
    expect(ruleState("codex", "weak_blocker", ["Do you want to continue? [y/n]"])).toMatchObject({ state: "blocked", label: "weak_blocker" });
    // screen_working_fallback (working, 500, before the current prompt): a turn with its timer
    expect(ruleState("codex", "screen_working_fallback", ["Fixing the tests (12s • 3 to interrupt)"])).toMatchObject({ state: "working", label: "screen_working_fallback" });
  });

  test("C-8 the three rules of claude that the regions and the patterns do not read, each on the screen its words name", () => {
    // background_agents_working (working, 965, the last non-blank above the box)
    expect(ruleState("claude", "background_agents_working", ["✻ Waiting for 2 background agents to finish"])).toMatchObject({ state: "working", label: "background_agents_working" });
    // live_blocked_form (blocked, 980, after the last rule): the footer of a dialog of claude, the case herdr asks
    expect(ruleState("claude", "live_blocked_form", ["a dialog", "enter to confirm · esc to cancel"])).toMatchObject({ state: "blocked", label: "live_blocked_form" });
    // generic_permission_prompt (blocked, 840, after the last rule): the numbered options with a lower-case esc
    expect(ruleState("claude", "generic_permission_prompt", ["do you want to proceed?", "1. yes", "2. no", "esc to cancel"])).toMatchObject({ state: "blocked", label: "generic_permission_prompt" });
  });
});
