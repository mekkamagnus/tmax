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
 * #690, piece 3 — the narrowing by a level.
 * In the list of the headings of `g O` one digit typed at the HEAD of the input keeps the rows of that level
 * alone (`3` or `3 ` lists the headings of the third level); what is typed after narrows them as it narrows
 * the list (`3 Folds`). The digit is matched against nothing: not the text of a row, not the number of its
 * line (before the piece a digit typed matched the numbers of the lines). No key is bound.
 *
 * Two halves. The first drives the editor of the process alone and reads the session of the prompt. The
 * second drives the path a user takes: the daemon of the test's own process on a private socket (never the
 * default socket of the machine), the real terminal client in a pseudo-terminal, a private HOME made
 * BEFORE the editor; the keys are written to the terminal of the client.
 */

const REPO = join(import.meta.dir, "../..");
const MANUAL = join(REPO, "docs/tmax/tmax.texinfo");
const MANUAL_INFO = join(REPO, "docs/tmax/tmax.info");
const REFERENCE = join(REPO, "docs/tmax/tlisp.texinfo");
const REFERENCE_INFO = join(REPO, "docs/tmax/tlisp.info");
const COLS = 100, ROWS = 30;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A T-Lisp value as plain JavaScript (a list is an array, a hashmap an object). */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};

/**
 * A Markdown buffer whose lines are known to the rows: seven headings (line, level) — (1, 1), (3, 2),
 * (5, 3), (9, 2), (11, 3), (12, 2), (13, 2) — and one line shaped like a heading inside a fence.
 * The numbers of the lines hold the digits 1, 2 and 3 in rows of OTHER levels (11, 12 and 13 hold 1; 12
 * holds 2; 3 holds 3), and two headings hold a digit in their text (`Top 3`, `Version 3 changes`,
 * `Heading 30`): a digit that matched a line or a text would list a row of another level.
 */
const SHORT = ["# Top 3", "intro", "## Second", "body", "### Third deep", "```sh", "# not a heading", "```", "## Fourth", "end", "### Fifth deep", "## Version 3 changes", "## Heading 30", ""].join("\n");
const TOP = "Top 3  1", SECOND = "  Second  3", THIRD = "    Third deep  5", FOURTH = "  Fourth  9", FIFTH = "    Fifth deep  11", VERSION = "  Version 3 changes  12", THIRTY = "  Heading 30  13";
const ALL = [TOP, SECOND, THIRD, FOURTH, FIFTH, VERSION, THIRTY];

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
const displays = (editor: Editor): string[] => rowsOfPrompt(editor).map((row) => row.display);
/** Open the list (`g O`), type KEYS and answer the rows that are listed. */
const typed = async (editor: Editor, ...keys: string[]): Promise<string[]> => {
  // a prompt left open by the call before is closed first, so that `g O` opens the list again
  if (executeTlisp(editor, "(minibuffer-state-get)")?.type !== "nil") executeTlisp(editor, "(minibuffer-cancel)");
  await editor.handleKey("g");
  await editor.handleKey("O");
  for (const key of keys) await editor.handleKey(key);
  await sleep(20);
  return displays(editor);
};
/** The line and the column of the cursor, both from 0, as LINE:COLUMN. */
const cursor = (editor: Editor): string => String(plain(executeTlisp(editor, '(concat (number-to-string (cursor-line)) ":" (number-to-string (cursor-column)))')));
const place = (editor: Editor): string => String(plain(executeTlisp(editor, '(concat (number-to-string (cursor-line)) ":" (number-to-string (cursor-column)) ":" (number-to-string (viewport-top-get)))')));
/** The editor on SHORT, the cursor and the top of its viewport away from 0. */
const onShort = async (): Promise<Editor> => {
  const ed = await setupMdEditor(SHORT, "short-690p3.md");
  executeTlisp(ed, '(major-mode-set "markdown")');
  executeTlisp(ed, "(progn (cursor-move 9 2) (viewport-top-set 3))");
  return ed;
};

describe("#690 piece 3 — the narrowing by a level, in the editor of the process", () => {
  test("C-1 one digit at the head of the input keeps the rows of that level alone: 3 and `3 ` the third level, `2 ` the second, `1 ` the first", async () => {
    const ed = await onShort();
    try {
      expect(await typed(ed, "3", " ")).toEqual([THIRD, FIFTH]);
      expect(await typed(ed, "3")).toEqual([THIRD, FIFTH]);
      expect(await typed(ed, "2", " ")).toEqual([SECOND, FOURTH, VERSION, THIRTY]);
      expect(await typed(ed, "1", " ")).toEqual([TOP]);
    } finally { await ed.handleKey("C-g"); }
  });

  test("C-2 the rest of the input narrows the rows of the level, and the digit is matched against no text and no line", async () => {
    const ed = await onShort();
    try {
      expect(await typed(ed, "2", " ", "f")).toEqual([FOURTH]);
      expect(await typed(ed, "3", " ", "d", "e", "e", "p")).toEqual([THIRD, FIFTH]);
      // the rest of the input is matched against the rows of the level: here against the text `Top 3`
      expect(await typed(ed, "1", " ", "3")).toEqual([TOP]);
      expect(await typed(ed, "1", " ", "t", "o", "p")).toEqual([TOP]);
    } finally { await ed.handleKey("C-g"); }
  });

  test("C-3 without a digit at the head of the input the list is as before: every row; a digit inside the input and two digits at the head match the text and the line", async () => {
    const ed = await onShort();
    try {
      expect(await typed(ed)).toEqual(ALL);
      expect(await typed(ed, "v", "e", "r", "s", "i", "o", "n", " ", "3")).toEqual([VERSION]);
      expect(await typed(ed, "3", "0", " ")).toEqual([THIRTY]);
      // a single letter followed by a blank is a word of the filter: it is not a level
      expect(await typed(ed, "o", " ")).toEqual([TOP, SECOND, FOURTH, VERSION]);
    } finally { await ed.handleKey("C-g"); }
  });

  test("C-4 a level the buffer does not have lists no row: Enter keeps the prompt open and C-g gives the cursor and the top back; Backspace takes the digit away and the whole list is back", async () => {
    const ed = await onShort();
    const before = place(ed);
    try {
      expect(await typed(ed, "6", " ")).toEqual([]);
      // no row is selected: the cursor and the top are those of the opening (the preview puts them back)
      expect(place(ed)).toBe(before);
      // Enter on an input that no row matches keeps the list open: it asks for a match
      await ed.handleKey("Enter");
      expect(executeTlisp(ed, "(minibuffer-state-get)")?.type).toMatch(/hashmap/);
      await ed.handleKey("C-g");
      expect(executeTlisp(ed, "(minibuffer-state-get)")?.type).toMatch(/nil/);
      expect(place(ed)).toBe(before);
      expect(await typed(ed, "3", " ", "Backspace", "Backspace")).toEqual(ALL);
    } finally { await ed.handleKey("C-g"); }
    expect(place(ed)).toBe(before);
  });

  test("C-5 on a narrowed list Down shows the next heading of the level, Enter puts the cursor on the heading picked and C-g gives the place back", async () => {
    const ed = await onShort();
    const before = place(ed);
    try {
      expect(await typed(ed, "3", " ")).toEqual([THIRD, FIFTH]);
      // the preview moves the cursor to the heading under it: Third deep is the fifth line (4 from 0), Fifth deep the eleventh (10 from 0)
      expect(cursor(ed)).toBe("4:0");
      await ed.handleKey("Down");
      expect(cursor(ed)).toBe("10:0");
      await ed.handleKey("C-g");
      expect(place(ed)).toBe(before);
      expect(await typed(ed, "3", " ")).toEqual([THIRD, FIFTH]);
      await ed.handleKey("Enter");
      expect(executeTlisp(ed, "(minibuffer-state-get)")?.type).toMatch(/nil/);
      expect(cursor(ed)).toBe("4:0");
      expect(String(plain(executeTlisp(ed, "(editor-mode)")))).toBe("normal");
    } finally { await ed.handleKey("C-g"); }
  });

  test("C-6 the rows of a level are had at the opening: narrowing and widening ask the index of the buffer no more", async () => {
    const ed = await setupMdEditor(SHORT, "once-690p3.md");
    executeTlisp(ed, '(major-mode-set "markdown")');
    executeTlisp(ed, '(progn (defvar t690p3-calls 0) (defun markdown-index () (setq t690p3-calls (+ t690p3-calls 1)) (markdown-headings)))');
    try {
      expect(await typed(ed, "3", " ", "d", "Backspace", "Backspace", "Backspace", "1")).toEqual([TOP]);
      expect(plain(executeTlisp(ed, "t690p3-calls"))).toBe(1);
    } finally { await ed.handleKey("C-g"); }
  });

  test("C-7 in a buffer of another major mode the rows of the index of that mode are narrowed by their level the same way", async () => {
    const ed = await setupMdEditor("line one\nline two\nline three\nline four\nline five\nline six\nline seven\nline eight\nline nine\n", "other-690p3.md");
    executeTlisp(ed, '(major-mode-set "markdown")');
    executeTlisp(ed, '(defun markdown-index () (list (hashmap "name" "alpha" "line" 0 "column" 0 "level" 1 "children" (list)) (hashmap "name" "beta" "line" 4 "column" 0 "level" 2 "children" (list)) (hashmap "name" "gamma" "line" 8 "column" 0 "level" 2 "children" (list))))');
    try {
      expect(await typed(ed)).toEqual(["alpha  1", "  beta  5", "  gamma  9"]);
      expect(await typed(ed, "2", " ")).toEqual(["  beta  5", "  gamma  9"]);
      expect(await typed(ed, "1", " ")).toEqual(["alpha  1"]);
    } finally { await ed.handleKey("C-g"); }
  });

  test("C-7 another table of the completion stack is not narrowed by a digit: the list of the tags keeps the row whose line holds it", async () => {
    const ed = await setupMdEditor("\n".repeat(10) + "see #beta here\n", "tags-690p3.md");
    executeTlisp(ed, '(major-mode-set "markdown")');
    await ed.handleKey(" ");
    await ed.handleKey(";");
    for (const ch of "markdown-tag-list") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    await sleep(30);
    try {
      expect(displays(ed)).toEqual(["#beta  11"]);
      for (const key of ["1", " "]) await ed.handleKey(key);
      expect(displays(ed)).toEqual(["#beta  11"]);
    } finally { await ed.handleKey("C-g"); }
  });
});

/** A file of 500 headings in the shape of a manual: 10 chapters, 5 sections by chapter, 3 subsections by section, two sub-subsections by subsection, cut at 500 (the last chapter is cut in its subsections). Every heading takes the next phrase of 20, so each phrase is the text of 25 headings at every level. */
const PHRASES = ["Overview", "Installation", "Configuration", "Keys", "Commands", "Modes", "Buffers", "Windows", "Search", "Completion", "Macros", "Registers", "Folds", "Outline", "Modules", "Hooks", "Syntax", "Terminal", "Daemons", "Help"];
function fiveHundred(): { text: string; headings: { phrase: string; level: number; line: number }[] } {
  const out: string[] = [];
  const headings: { phrase: string; level: number; line: number }[] = [];
  const add = (level: number): void => {
    if (headings.length >= 500) return;
    const phrase = PHRASES[headings.length % 20]!;
    headings.push({ phrase, level, line: out.length });
    out.push("#".repeat(level) + " " + phrase, "Body of the heading " + headings.length + ".", "");
  };
  for (let chapter = 0; chapter < 10; chapter++) {
    add(1);
    for (let section = 0; section < 5; section++) {
      add(2);
      for (let sub = 0; sub < 3; sub++) { add(3); for (let leaf = 0; leaf < 2; leaf++) add(4); }
    }
  }
  return { text: out.join("\n") + "\n", headings };
}
const selected = (ed: Editor): string => rowsOfPrompt(ed).length > 0 ? rowsOfPrompt(ed)[Number(plain(executeTlisp(ed, '(hashmap-get (minibuffer-state-get) "selection")')))]?.value ?? "" : "";

describe("#690 piece 3 — the keys and the cost, in the editor of the process", () => {
  test("the class in the stack: a category that names ONE style and asks for a row it does not have answers no row — the stack does not fall through to a style that is not there", async () => {
    const ed = await onShort();
    // before the piece the tail of a list of one style (the empty list, truthy) was read as a next style: the stack threw on every key
    expect(plain(executeTlisp(ed, '(completion-apply-styles "6 zzz" "buffer-index" (list))'))).toEqual([]);
    expect(plain(executeTlisp(ed, '(completion-apply-styles "6 zzz" "buffer-index" (list (hashmap "value" "a" "display" "a" "level" 1)))'))).toEqual([]);
    // an input whose rest a row holds keeps it
    expect(plain(executeTlisp(ed, '(completion-apply-styles "6 a" "buffer-index" (list (hashmap "value" "a" "display" "a" "level" 1)))'))).toHaveLength(1);
  });

  test("C-9 the keys to reach a heading of the third level in a file of 500 headings, each way driven: the word alone; the level typed before the word; moving only from the whole list and from the rows of the level", { timeout: 60_000 }, async () => {
    const file = fiveHundred();
    const ed = await setupMdEditor(file.text, "five-hundred-690p3.md");
    executeTlisp(ed, '(major-mode-set "markdown")');
    const third = file.headings.filter((heading) => heading.level === 3);
    expect(third.length).toBe(147);
    const targets = [third[0]!, third[75]!, third.at(-1)!];
    const ways: { name: string; keys: (phrase: string) => string; level: boolean }[] = [
      { name: "A the word alone", keys: (phrase) => phrase, level: false },
      { name: "B the level typed before the word", keys: (phrase) => "3 " + phrase, level: true },
      { name: "C no word typed, moving only from the whole list", keys: () => "", level: false },
      { name: "D no word typed, the level typed and moving only from the rows of the level", keys: () => "3 ", level: true },
    ];
    const lines: string[] = [];
    for (const target of targets) {
      const value = String(target.line + 1) + ":1";
      for (const way of ways) {
        await ed.handleKey("g");
        await ed.handleKey("O");
        const typedKeys = way.keys(target.phrase);
        for (const ch of typedKeys) await ed.handleKey(ch);
        let rows = rowsOfPrompt(ed);
        const afterTyping = rows.length;
        const levels = [...new Set(rows.map((row) => row.display.length - row.display.trimStart().length))];
        const index = rows.findIndex((row) => row.value === value);
        let moves = 0;
        while (selected(ed) !== value && moves < 600) {
          const selection = Number(plain(executeTlisp(ed, '(hashmap-get (minibuffer-state-get) "selection")')));
          await ed.handleKey(index - selection >= 10 ? "PageDown" : "Down");
          moves++;
        }
        const reached = selected(ed) === value;
        lines.push(`C-9 ${target.phrase} at line ${target.line + 1} (the heading of level 3 number ${third.indexOf(target) + 1} of ${third.length}) — ${way.name}: typed ${typedKeys.length} keys; rows after the typing ${afterTyping} (indentations ${levels.join(",")}); its place among them ${index + 1}; moves ${moves}; KEYS after g O: ${reached ? typedKeys.length + moves + 1 : "NOT REACHED"} (with Enter)`);
        expect(reached, lines.at(-1)).toBe(true);
        // with the level typed every row listed is of the third level (its indentation is four cells)
        if (way.level) expect(levels).toEqual([4]);
        await ed.handleKey("C-g");
      }
    }
    console.log(lines.join("\n"));
  });

  test("C-10 what it costs at 500 headings: the opening and a key typed after the digit, the least of three, under a second on purpose under load", { timeout: 60_000 }, async () => {
    const ed = await setupMdEditor(fiveHundred().text, "cost-690p3.md");
    executeTlisp(ed, '(major-mode-set "markdown")');
    const openings: number[] = [], digits: number[] = [], keys: number[] = [];
    for (let round = 0; round < 3; round++) {
      await ed.handleKey("g");
      let start = performance.now();
      await ed.handleKey("O");
      openings.push(performance.now() - start);
      start = performance.now();
      await ed.handleKey("3");
      digits.push(performance.now() - start);
      start = performance.now();
      await ed.handleKey(" ");
      keys.push(performance.now() - start);
      await ed.handleKey("C-g");
    }
    const least = (xs: number[]): number => Math.min(...xs);
    console.log(`C-10 at 500 headings: the opening ${least(openings).toFixed(1)} ms; the key 3 ${least(digits).toFixed(1)} ms; the key after it ${least(keys).toFixed(1)} ms (the least of three; the load of the machine ${Bun.spawnSync(["/usr/bin/uptime"]).stdout.toString().match(/load averages?: ([\d.]+)/)?.[1]})`);
    expect(least(openings)).toBeLessThan(1000);
    expect(least(digits)).toBeLessThan(1000);
    expect(least(keys)).toBeLessThan(1000);
  });
});

describe("#690 piece 3 — the manual and the reference", () => {
  test("C-11 the manual says at its two items g O that a digit typed first keeps the headings of that level; the reference says it at buffer-index-pick and describes the style; the .info files are built from them", () => {
    const source = readFileSync(MANUAL, "utf8");
    const items = [...source.matchAll(/@item @kbd\{g O\}\n([\s\S]*?)(?=\n@item|\n@end table)/g)].map((match) => match[1]!.replace(/\s+/g, " "));
    expect(items.length).toBe(2);
    for (const item of items) expect(item).toMatch(/A digit typed first keeps the headings of that level alone/);
    const manual = readFileSync(MANUAL_INFO, "utf8").replace(/[‘’]/g, "").replace(/\s+/g, " ");
    expect((manual.match(/A digit typed first keeps the headings of that level alone/g) ?? []).length).toBeGreaterThanOrEqual(2);
    const referenceSource = readFileSync(REFERENCE, "utf8");
    const entry = /@deffn Command buffer-index-pick\n([\s\S]*?)\n@end deffn/.exec(referenceSource)?.[1]?.replace(/\s+/g, " ") ?? "";
    expect(entry).toMatch(/A digit typed at the head of the input/);
    expect(entry).toMatch(/buffer-index-style/);
    // the docstring of the command says it too
    expect(/\(defun buffer-index-pick \(\)\n  "([^"]*)"/.exec(readFileSync(join(REPO, "src/tlisp/core/commands/buffers.tlisp"), "utf8"))?.[1]).toMatch(/a digit typed first keeps the entries of that level alone/);
    const style = /@deffn Function buffer-index-style input candidates\n([\s\S]*?)\n@end deffn/.exec(referenceSource)?.[1]?.replace(/\s+/g, " ") ?? "";
    expect(style).toMatch(/orderless/);
    const reference = readFileSync(REFERENCE_INFO, "utf8").replace(/[‘’]/g, "").replace(/\s+/g, " ");
    expect(reference).toMatch(/A digit typed at the head of the input/);
    expect(reference).toMatch(/buffer-index-style/);
  });
});

describe("#690 piece 3 — the narrowing by a level, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "p690p3-home-"));
    vault = mkdtempSync(join(tmpdir(), "p690p3-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("narrow-by-a-level-690"), true);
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

  test("C-8 after g O a 3 typed lists the two headings of the third level alone, two against the seven of the buffer; the blank after it changes nothing; Enter puts the cursor on the first of them", { timeout: 120_000 }, async () => {
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    writeFileSync(join(vault!, "short.md"), SHORT);
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const evalIn = async (code: string): Promise<string> => String(plain(await (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code })) ?? "");
    await evalIn(`(find-file "${join(vault!, "short.md")}")`);
    // the setup proves itself: the editor is on the file, in its major mode
    expect(await evalIn("(buffer-current)")).toContain("short.md");
    expect(await evalIn("(major-mode-get)")).toBe("markdown");
    const tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    try {
      const rowsOf = (frame: { text: string }): string[] => frame.text.split("\n").map((row) => row.trimEnd());
      /** The rows of the list as the screen shows them: those under the row of the prompt, the mode line left out. */
      const listed = (frame: { text: string }): string[] => {
        const promptAt = rowsOf(frame).findIndex((row) => row.startsWith("Heading:"));
        return promptAt < 0 ? [] : rowsOf(frame).slice(promptAt + 1, -1).map((row) => row.trimEnd());
      };
      const type = async (text: string): Promise<void> => { for (const ch of text) { tui.write(ch); await sleep(40); } };
      const cursor = async (): Promise<string> => await evalIn('(concat (number-to-string (cursor-line)) ":" (number-to-string (cursor-column)))');
      await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("intro"), "the file on the screen", tui.mark(), 40_000);
      await tui.takeKeys();
      await type("gO");
      await tui.waitForFrame((f) => f.text.includes("Heading:") && /\b7\/7\b/.test(f.text), "the whole list after g O", tui.mark(), 20_000);
      // 3 typed: the rows of the third level alone, two against the seven of the buffer
      await type("3");
      const narrowed = await tui.waitForFrame((f) => f.text.includes("Heading: 3") && /\b2\/7\b/.test(f.text), "the list narrowed to the third level", tui.mark(), 20_000);
      expect(listed(narrowed)).toEqual(["    Third deep  5", "    Fifth deep  11"]);
      // the blank after the digit changes nothing
      await type(" ");
      const afterBlank = await tui.waitForFrame((f) => f.text.includes("Heading: 3 ") && /\b2\/7\b/.test(f.text), "the blank after the digit", tui.mark(), 20_000);
      expect(listed(afterBlank)).toEqual(["    Third deep  5", "    Fifth deep  11"]);
      // Enter: the cursor on the third-level heading picked (the fifth line of the file: 4 from 0), the prompt closed
      tui.write("\r");
      await tui.waitForFrame((f) => !f.text.includes("Heading:"), "the list closed", tui.mark(), 20_000);
      expect(await cursor()).toBe("4:0");
      expect(await evalIn("(editor-mode)")).toBe("normal");
    } finally { await tui.stop(); }
  });
});
