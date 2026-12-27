import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { executeTlisp, setupMdEditor } from "../helpers/editor-fixture.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #690, piece 1 — `g O` picks a heading: the list.
 * Before the change `g O` wrote every heading on the status line as ONE message (`Headings: 1: # Top | …`)
 * and nothing could be picked. After it `g O` opens the list of the headings from the index of the buffer
 * (`buffer-index`, #691) in the completion stack: one row by heading, indented by its level; typing narrows;
 * Enter puts the cursor on the heading; `C-g` leaves the cursor and the viewport as they were.
 *
 * Two halves. The first drives the path a user takes: the daemon of the test's own process on a private
 * socket (never the default socket of the machine), the real terminal client in a pseudo-terminal, a private
 * HOME made BEFORE the editor; the keys are written to the terminal of the client. The second drives the
 * editor of the process alone and reads the session of the prompt.
 */

const REPO = join(import.meta.dir, "../..");
const MANUAL = join(REPO, "docs/tmax/tmax.texinfo");
const INFO = join(REPO, "docs/tmax/tmax.info");
const ROADMAP = join(REPO, "docs/ROADMAP.md");
const COLS = 100, ROWS = 30;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const CTRL_G = "\x07";

/** A T-Lisp value as plain JavaScript (a list is an array, a hashmap an object). */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
interface Entry { name: string; line: number; column: number; level: number; children?: Entry[] }
const flat = (tree: Entry[], out: Entry[] = []): Entry[] => { for (const entry of tree) { out.push(entry); flat(entry.children ?? [], out); } return out; };

interface Row { value: string; display: string; annotation: string }
/** The rows of the prompt that is open, as the session holds them. */
function rowsOfPrompt(editor: Editor): Row[] {
  const session = executeTlisp(editor, "(minibuffer-state-get)") as unknown as { value: Map<string, unknown> } | null;
  if (!session || !(session.value instanceof Map)) return [];
  const matches = session.value.get("matches") as { value: { value: Map<string, unknown> }[] } | undefined;
  return (matches?.value ?? []).map((match) => {
    const map = match.value;
    const text = (key: string): string => String(plain(map.get(key)) ?? "");
    return { value: text("value"), display: text("display"), annotation: text("annotation") };
  });
}
const open = async (editor: Editor, ...keys: string[]): Promise<Row[]> => {
  for (const key of keys) await editor.handleKey(key);
  await sleep(20);
  return rowsOfPrompt(editor);
};
/** A Markdown buffer whose lines are known to the rows: four headings, one line shaped like a heading inside a fence. */
const SHORT = ["# Top", "intro", "## Second", "body", "### Third deep", "```sh", "# not a heading", "```", "## Fourth", "end", ""].join("\n");

describe("#690 piece 1 — `g O` picks a heading, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "p690-home-"));
    vault = mkdtempSync(join(tmpdir(), "p690-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("pick-a-heading-690"), true);
    await server.start();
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
      if (home) rmSync(home, { recursive: true, force: true });
      if (vault) rmSync(vault, { recursive: true, force: true });
    }
  });

  /** The editor on a file, the client up, the buffer on the screen; what the rows need to talk to it. */
  async function clientOn(name: string, text: string) {
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    writeFileSync(join(vault!, name), text);
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const evalIn = async (code: string): Promise<string> => String(plain(await (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code })) ?? "");
    await evalIn(`(find-file "${join(vault!, name)}")`);
    // the setup proves itself: the editor is on the file, in its major mode
    expect(await evalIn("(buffer-current)")).toContain(name);
    expect(await evalIn("(major-mode-get)")).toBe("markdown");
    const tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    const rowsOf = (frame: { text: string }): string[] => frame.text.split("\n").map((row) => row.trimEnd());
    /** The message of the status line, read in the editor of the daemon (while a prompt is open the client draws the prompt in the row of the message: the screen cannot show it). */
    const status = async (): Promise<string> => await evalIn("(editor-status)");
    /** The rows of the list as the screen shows them: those under the row of the prompt, the mode line left out. */
    const listed = (frame: { text: string }): string[] => {
      const promptAt = rowsOf(frame).findIndex((row) => row.startsWith("Heading:"));
      return promptAt < 0 ? [] : rowsOf(frame).slice(promptAt + 1, -1).map((row) => row.trimEnd());
    };
    let mark = tui.mark();
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("intro"), "the file on the screen", mark, 40_000);
    await tui.takeKeys();
    const type = async (text: string): Promise<void> => { for (const ch of text) { tui.write(ch); await sleep(40); } };
    /** Where the cursor and the viewport are: the three facts C-g must give back. */
    const place = async (): Promise<string> => await evalIn("(concat (number-to-string (cursor-line)) \":\" (number-to-string (cursor-column)) \":\" (number-to-string (viewport-top-get)))");
    return { tui, rowsOf, status, listed, type, place, evalIn };
  }

  test("`g O` opens the list of the headings indented by level; typing narrows; Enter puts the cursor on the heading picked; nothing is written on the status line", { timeout: 120_000 }, async () => {
    const c = await clientOn("short.md", SHORT);
    try {
      let mark = c.tui.mark();
      const statusBefore = await c.status();
      await c.type("gO");
      const list = await c.tui.waitForFrame((f) => f.text.includes("Heading:") && f.text.includes("Third deep") && /\b4\/4\b/.test(f.text), "the list of the four headings after g O", mark, 20_000);
      // the four rows in the order of the buffer, each indented two cells by level after the first, each with
      // the number of its line beside it; the line of the fence that is shaped like a heading is no row (4/4)
      expect(c.listed(list)).toEqual(["Top  1", "  Second  3", "    Third deep  5", "  Fourth  9"]);
      expect(list.text).toMatch(/\b4\/4\b/);
      // nothing is written on the status line: the message is what it was before the key, while the list is open
      // (a prompt takes the row of the message on the screen, so the message is read in the editor)
      expect({ statusBefore, statusOpen: await c.status() }).toEqual({ statusBefore, statusOpen: statusBefore });
      expect(statusBefore).not.toMatch(/Headings:/);
      // typing narrows: "se" keeps the one heading that holds it
      mark = c.tui.mark();
      await c.type("se");
      const narrowed = await c.tui.waitForFrame((f) => /\b1\/4\b/.test(f.text), "the list narrowed to one heading", mark, 20_000);
      expect(c.listed(narrowed)).toEqual(["  Second  3"]);
      // Backspace twice, Down, Enter: the second heading of the buffer is on the third line of the file
      c.tui.write("\x7f");
      c.tui.write("\x7f");
      await sleep(300);
      c.tui.write("\x1b[B");
      await sleep(300);
      mark = c.tui.mark();
      c.tui.write("\r");
      const after = await c.tui.waitForFrame((f) => f.text.includes("--NORMAL--") && !f.text.includes("Heading:"), "the normal state after Enter", mark, 20_000);
      expect(c.rowsOf(after).at(-1)).toMatch(/L3 C1/);
      expect(await c.place()).toBe("2:0:0");
      // and after Enter the message of the status line is still what it was before the key
      expect(await c.status()).toBe(statusBefore);
    } finally {
      await c.tui.stop();
    }
  });

  test("`C-g` leaves the cursor where it was, and the top the editor holds is the one the screen draws from", { timeout: 120_000 }, async () => {
    const long = [...SHORT.split("\n"), ...Array.from({ length: 150 }, (_, i) => `line of body ${i}`), ""].join("\n");
    const c = await clientOn("long.md", long);
    try {
      // the cursor far from the top of the viewport: the top does not follow a cursor moved by a command
      // in an editor of the process (RECORD-690, M-3), so the top is set beside the cursor
      await c.evalIn("(progn (cursor-move 120 5) (viewport-top-set 80))");
      let mark = c.tui.mark();
      await c.tui.waitForFrame((f) => /L121 C6/.test(f.text), "the cursor far down the buffer", mark, 20_000);
      const before = await c.place();
      expect(before).toMatch(/^120:5:/);
      expect(Number(before.split(":")[2])).toBeGreaterThan(0);
      await c.type("gO");
      mark = c.tui.mark();
      await c.tui.waitForFrame((f) => f.text.includes("Heading:") && f.text.includes("Third deep"), "the list after g O", mark, 20_000);
      mark = c.tui.mark();
      c.tui.write(CTRL_G);
      await c.tui.waitForFrame((f) => f.text.includes("--NORMAL--") && !f.text.includes("Heading:"), "the normal state after C-g", mark, 20_000);
      // the line and the column are those of before `g O`. The top is the one the screen draws from (#912: after a key
      // the editor holds the top a renderer draws from): the cursor on the last of the twenty-nine rows of the frame.
      // Before, the editor still read the 80 the command set beside a cursor no key had followed
      expect((await c.place()).split(":").slice(0, 2).join(":")).toBe(before.split(":").slice(0, 2).join(":"));
      expect(await c.place()).toBe("120:5:92");
    } finally {
      await c.tui.stop();
    }
  });
});

describe("#690 piece 1 — the rows of the list, in the editor of the process", () => {
  let editor: Editor;

  const md = async (content: string, name = "note-690.md"): Promise<Editor> => {
    const made = await setupMdEditor(content, name);
    executeTlisp(made, '(major-mode-set "markdown")');
    return made;
  };
  const status = (ed: Editor): string => String(ed.getState().statusMessage ?? "");

  beforeEach(async () => {
    editor = await md(SHORT);
  });

  test("the rows are the index: every heading once, in the order of the buffer, with its line; a line shaped like a heading inside a fence is no row", { timeout: 30_000 }, async () => {
    const index = flat(plain(executeTlisp(editor, "(buffer-index)")) as Entry[]);
    const rows = await open(editor, "g", "O");
    expect(index.map((entry) => entry.name)).toEqual(["Top", "Second", "Third deep", "Fourth"]);
    // the value of a row is the place of its entry in the buffer, from 1: two rows never share one
    expect(rows.map((row) => row.value)).toEqual(["1:1", "3:1", "5:1", "9:1"]);
    expect(rows.map((row) => row.display.trim())).toEqual(["Top  1", "Second  3", "Third deep  5", "Fourth  9"]);
    expect(rows.map((row) => row.display.length - row.display.trimStart().length)).toEqual([0, 2, 4, 2]);
    expect(rows.some((row) => row.display.includes("not a heading"))).toBe(false);
  });

  test("on a real file of the repository (docs/ROADMAP.md) the rows are the entries of its index, in order", { timeout: 30_000 }, async () => {
    const text = readFileSync(ROADMAP, "utf8");
    const ed = await md(text, "ROADMAP.md");
    const index = flat(plain(executeTlisp(ed, "(buffer-index)")) as Entry[]);
    expect(index.length).toBeGreaterThan(20);
    const rows = await open(ed, "g", "O");
    expect(rows.length).toBe(index.length);
    expect(rows.map((row) => row.value)).toEqual(index.map((entry) => `${entry.line + 1}:${entry.column + 1}`));
    expect(rows.map((row) => row.display.trim())).toEqual(index.map((entry) => `${entry.name}  ${entry.line + 1}`));
  });

  test("the rows are built ONCE, at the opening: on a key the table is asked for them and the index is not read again", { timeout: 30_000 }, async () => {
    // the intervention asserts itself: the index is read exactly once, at the opening. The function of the mode
    // that `buffer-index` asks is the one replaced: a defun of the top level is seen by `funcall` by name
    executeTlisp(editor, '(progn (defvar t690-calls 0) (defun markdown-index () (setq t690-calls (+ t690-calls 1)) (markdown-headings)))');
    await open(editor, "g", "O");
    expect(executeTlisp(editor, "t690-calls")?.value).toBe(1);
    for (const key of ["e", "c", "o", "n", "\x7f", "\x7f", "\x7f", "\x7f", "Down", "Down", "Up"]) await editor.handleKey(key);
    expect(rowsOfPrompt(editor).length).toBe(4);
    expect(executeTlisp(editor, "t690-calls")?.value).toBe(1);
  });

  test("a buffer with no heading answers a message and opens no prompt", { timeout: 30_000 }, async () => {
    const none = await md("just text\n\nno heading here\n");
    await none.handleKey("g");
    await none.handleKey("O");
    expect(status(none)).toMatch(/No headings/);
    expect(executeTlisp(none, "(minibuffer-state-get)")?.type).toMatch(/nil/);
    expect(none.getState().mode).toBe("normal");
    expect(executeTlisp(none, "(buffer-text)")?.value).toBe("just text\n\nno heading here\n");
  });

  test("a buffer of a mode with no index function answers the same message and opens no prompt", { timeout: 30_000 }, async () => {
    // the branch of `buffer-index` that answers nil when no function `<mode>-index` is bound
    const ed = await md("alpha\nbeta\n", "plain.t690x");
    executeTlisp(ed, '(progn (major-mode-register "t690x-mode" (quote (".t690x")) nil) (major-mode-set "t690x-mode"))');
    // the setup proves itself: the mode has no index
    expect(executeTlisp(ed, "(buffer-index)")?.type).toMatch(/nil/);
    const rows = await open(ed, "g", "O");
    expect({ status: status(ed), prompt: executeTlisp(ed, "(minibuffer-state-get)")?.type, mode: ed.getState().mode, rows: rows.length }).toEqual({ status: expect.stringMatching(/No headings/), prompt: expect.stringMatching(/nil/), mode: "normal", rows: 0 });
  });

  test("in a buffer with headings `g O` writes no message: the status line keeps its message while the list is open and after Enter", { timeout: 30_000 }, async () => {
    const before = status(editor);
    expect(before).not.toMatch(/Headings:/);
    await open(editor, "g", "O");
    expect([status(editor), rowsOfPrompt(editor).length]).toEqual([before, 4]);
    await editor.handleKey("Down");
    await editor.handleKey("Enter");
    expect([status(editor), editor.getState().mode]).toEqual([before, "normal"]);
  });

  test("in a buffer of another major mode the rows are the entries of the index of that mode, and Enter goes to the line and the column of the entry", { timeout: 30_000 }, async () => {
    const ed = await md("alpha\nbeta\ngamma\n", "thing.t690");
    executeTlisp(ed, '(progn (major-mode-register "t690-mode" (quote (".t690")) nil) (defun t690-mode-index () (list (hashmap "name" "Alpha" "line" 0 "column" 0 "level" 1 "children" (list)) (hashmap "name" "Gamma" "line" 2 "column" 2 "level" 2 "children" (list)))) (major-mode-set "t690-mode"))');
    const rows = await open(ed, "g", "O");
    expect(rows.map((row) => row.display.trim())).toEqual(["Alpha  1", "Gamma  3"]);
    await ed.handleKey("Down");
    await ed.handleKey("Enter");
    expect([executeTlisp(ed, "(cursor-line)")?.value, executeTlisp(ed, "(cursor-column)")?.value]).toEqual([2, 2]);
    expect(ed.getState().mode).toBe("normal");
  });

  test("Enter on an input that no row matches leaves the list open and is no answer; C-g then leaves the editor in the normal state with the cursor where it was", { timeout: 30_000 }, async () => {
    await open(editor, "g", "O");
    for (const key of ["x", "q", "q"]) await editor.handleKey(key);
    expect(rowsOfPrompt(editor)).toEqual([]);
    await editor.handleKey("Enter");
    // the list is still open, with the input as it was typed: the prompt takes a row, never free text
    expect([editor.getState().mode, plain(executeTlisp(editor, '(hashmap-get (minibuffer-state-get) "input")'))]).toEqual(["mx", "xqq"]);
    await editor.handleKey("C-g");
    expect([editor.getState().mode, executeTlisp(editor, "(cursor-line)")?.value, executeTlisp(editor, "(cursor-column)")?.value]).toEqual(["normal", 0, 0]);
  });

  test("what it costs at 500 headings: the opening and a key each take under a second in an editor of the process (the least of three; the bound is loose on purpose, the numbers measured alone are in the record)", { timeout: 60_000 }, async () => {
    const out: string[] = ["# Top"];
    for (let i = 0; i < 499; i++) { const level = (i % 3) + 1; out.push("", `${"#".repeat(level)} Heading ${i}`, "", "body of the heading."); }
    const ed = await md(out.join("\n") + "\n", "five-hundred.md");
    const openings: number[] = [];
    const keys: number[] = [];
    for (let round = 0; round < 3; round++) {
      let started = performance.now();
      await ed.handleKey("g");
      await ed.handleKey("O");
      openings.push(performance.now() - started);
      expect(rowsOfPrompt(ed).length).toBe(500);
      started = performance.now();
      await ed.handleKey("4");
      await ed.handleKey("9");
      keys.push(performance.now() - started);
      expect(rowsOfPrompt(ed).length).toBeGreaterThan(0);
      await ed.handleKey("C-g");
      expect(ed.getState().mode).toBe("normal");
    }
    // the numbers are printed, so that the log of the run holds them (RECORD-690, M-9, has the measure alone)
    const least = { opening: Math.round(Math.min(...openings)), key: Math.round(Math.min(...keys)) };
    console.log(`#690 at 500 headings in an editor of the process, the least of three: the opening ${least.opening} ms, the keys 4 and 9 ${least.key} ms`);
    expect(least.opening).toBeLessThan(1000);
    expect(least.key).toBeLessThan(1000);
  });

  test("the command by name does what `g O` does: M-x markdown-heading-outline opens the list", { timeout: 30_000 }, async () => {
    await editor.handleKey(" ");
    await editor.handleKey(";");
    expect(editor.getState().mode).toBe("mx");
    for (const ch of "markdown-heading-outline") await editor.handleKey(ch);
    await editor.handleKey("Enter");
    await sleep(30);
    const session = executeTlisp(editor, "(minibuffer-state-get)") as unknown as { value: Map<string, unknown> } | null;
    expect(plain(session?.value.get("prompt"))).toBe("Heading: ");
    expect(rowsOfPrompt(editor).length).toBe(4);
  });

  test("the manual says what `g O` does at its two items and no longer says that the headings are written on the status line; the .info is built from it", () => {
    const source = readFileSync(MANUAL, "utf8");
    const items = [...source.matchAll(/@item @kbd\{g O\}\n([\s\S]*?)(?=\n@item|\n@end table)/g)].map((match) => match[1]!.replace(/\s+/g, " "));
    expect(items.length).toBe(2);
    for (const item of items) {
      expect(item).toMatch(/picks? a heading/i);
      expect(item).not.toMatch(/status line/);
    }
    expect(source).not.toMatch(/Write the headings on the status line/);
    const info = readFileSync(INFO, "utf8").replace(/[‘’]/g, "").split("\n").map((row) => row.replace(/^\* .*: .*$/, "")).join(" ").replace(/\s+/g, " ");
    expect(info).not.toMatch(/Write the headings on the status line/);
    expect((info.match(/picks? a heading/gi) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});
