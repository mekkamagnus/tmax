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
 * #690, piece 2 — the preview of a list: while the selection moves, the buffer shows the row under it.
 * The hook is in the completion stack (the issue, point 6): a table that answers `"preview"` in its metadata names
 * a function, which the stack asks with the value of the selected row on every change of the selection. When no row
 * is selected and when the prompt closes, the stack puts the cursor and the top of the viewport where they were at
 * the opening. The list of the headings of `g O` declares it (point 3), and so does one other list: the unique tags
 * of a Markdown buffer. `SPEC-690-preview-of-a-list.md`.
 *
 * Two halves, as the file of piece 1 (`pick-a-heading-690.test.ts`). The first drives the path a user takes: the
 * daemon of the test's own process on a private socket (never the default socket of the machine), the real terminal
 * client in a pseudo-terminal, a private HOME made BEFORE the editor; the keys are written to the terminal of the
 * client. The second drives the editor of the process alone and reads the session of the prompt.
 */

const REPO = join(import.meta.dir, "../..");
const MANUAL = join(REPO, "docs/tmax/tmax.texinfo");
const MANUAL_INFO = join(REPO, "docs/tmax/tmax.info");
const REFERENCE = join(REPO, "docs/tmax/tlisp.texinfo");
const REFERENCE_INFO = join(REPO, "docs/tmax/tlisp.info");
const COLS = 100, ROWS = 30;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const CTRL_G = "\x07";
const DOWN = "\x1b[B";

/** A T-Lisp value as plain JavaScript (a list is an array, a hashmap an object). */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
/** Three facts of an editor, as one string: the line of the cursor, its column and the top of the viewport (each from 0). */
const PLACE = '(concat (number-to-string (cursor-line)) ":" (number-to-string (cursor-column)) ":" (number-to-string (viewport-top-get)))';
const ERASE = "\u001b[2J";
/** One screen of the output of the client, as the tests build it: an erase of the display, then the first row of the buffer with its number of the gutter. */
const screenOf = (line: number): string => `${ERASE}\u001b[1;1H${String(line).padStart(3)} │the line ${line} of the buffer`;
/** The first line of the buffer that a screen of the output of the client shows (-1 when it shows none). */
const firstLineOf = (screen: string): number => Number(/(?:^|\n) *(\d+) │/.exec(screen.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, ""))?.[1] ?? -1);
/**
 * The screens of a stretch of the output of the client, read the way the row of the keys reads them. The client
 * draws the whole screen at each poll of 200 ms, with or without a key (RECORD-690-preview-of-a-list, M-5), so the
 * screens at the HEAD of the window that still show the state before the key are the idle cadence and are left
 * out. What is refused is a screen AFTER the first one of the key whose first line is another: a state in between.
 */
function readScreens(output: string, lineBefore: number): { screens: number[]; inBetween: number[] } {
  const all = output.split(ERASE).slice(1).map(firstLineOf);
  const start = all.findIndex((first) => first !== lineBefore);
  const screens = start < 0 ? [] : all.slice(start);
  const inBetween = screens.filter((first) => first !== screens[0]);
  return { screens, inBetween };
}

/** A Markdown buffer whose lines are known to the rows: four headings, one line shaped like a heading inside a fence. */
const SHORT = ["# Top", "intro", "## Second", "body", "### Third deep", "```sh", "# not a heading", "```", "## Fourth", "end", ""].join("\n");
const LONG = [...SHORT.split("\n"), ...Array.from({ length: 150 }, (_, i) => `line of body ${i}`), ""].join("\n");
/** A Markdown buffer with two tags, one of them twice: the first occurrence of each is on line 6 and on line 8 (from 1). */
const TAGS = ["---", "tags: [important, review]", "priority: high", "---", "", "# Important note #important", "", "This needs #review", "Again #important here", "tail one", "tail two", ""].join("\n");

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
const placeOf = (editor: Editor): string => String(plain(executeTlisp(editor, PLACE)));
/** The editor on a Markdown buffer, with the cursor and the top of the viewport away from 0: the line 120, the column 5, the top 80. */
async function mdAway(content: string, name: string): Promise<Editor> {
  const made = await setupMdEditor(content, name);
  executeTlisp(made, '(major-mode-set "markdown")');
  executeTlisp(made, "(progn (cursor-move 120 5) (viewport-top-set 80))");
  return made;
}
/** Open the list of the tags by its name, as `M-x markdown-tag-list` does. */
async function tagsByName(editor: Editor): Promise<void> {
  await editor.handleKey(" ");
  await editor.handleKey(";");
  for (const ch of "markdown-tag-list") await editor.handleKey(ch);
  await editor.handleKey("Enter");
  await sleep(30);
}

describe("#690 piece 2 — the preview of the list of the headings, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "p690p2-home-"));
    vault = mkdtempSync(join(tmpdir(), "p690p2-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("preview-of-a-list-690"), true);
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

  /** The editor on a file, the client up, the buffer on the screen (once MARKER, a word of the file, is drawn); what the rows need to talk to it. */
  async function clientOn(name: string, text: string, marker = "intro") {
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
    /** The first row of the buffer on the screen (the first row that carries a number of the gutter). */
    const firstRow = (frame: { text: string }): string => rowsOf(frame).find((row) => /^ *\d+ │/.test(row)) ?? "";
    /** The rows of the list as the screen shows them: those under the row of the prompt, the mode line left out. */
    const listed = (frame: { text: string }, prompt: string): string[] => {
      const promptAt = rowsOf(frame).findIndex((row) => row.startsWith(prompt));
      return promptAt < 0 ? [] : rowsOf(frame).slice(promptAt + 1, -1);
    };
    let mark = tui.mark();
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes(marker), "the file on the screen", mark, 40_000);
    await tui.takeKeys();
    const type = async (text: string): Promise<void> => { for (const ch of text) { tui.write(ch); await sleep(40); } };
    const place = async (): Promise<string> => await evalIn(PLACE);
    /** The editor on its file with the cursor and the top of the viewport away from 0, and the screen that follows. */
    const cursorAway = async (): Promise<void> => {
      await evalIn("(progn (cursor-move 120 5) (viewport-top-set 80))");
      mark = tui.mark();
      await tui.waitForFrame((f) => /L121 C6/.test(f.text), "the cursor far down the buffer", mark, 20_000);
    };
    /** Open the list of the headings; the frame once it is on the screen. */
    const openHeadings = async (): Promise<{ text: string }> => {
      await type("gO");
      mark = tui.mark();
      return await tui.waitForFrame((f) => f.text.includes("Heading:") && f.text.includes("Third deep"), "the list after g O", mark, 20_000);
    };
    return { tui, rowsOf, firstRow, listed, type, place, evalIn, cursorAway, openHeadings };
  }

  test("while the selection moves the screen shows the heading under the cursor, on the first row of the window; C-g gives the line, the column and the screen back, and the top the screen draws from", { timeout: 120_000 }, async () => {
    const c = await clientOn("long.md", LONG);
    try {
      await c.cursorAway();
      const before = { place: await c.place(), firstRow: c.firstRow(c.tui.frame()) };
      expect(before.place).toMatch(/^120:5:/);
      expect(before.firstRow).toMatch(/^ *93 │/);
      // the opening: the first heading (the first line of the file) is on the first row of the window
      await c.openHeadings();
      await c.tui.waitForFrame((f) => /^ *1 │# Top/.test(c.firstRow(f)), "the first heading on the first row", c.tui.mark(), 20_000);
      // Down: the second heading (the third line of the file)
      c.tui.write(DOWN);
      await c.tui.waitForFrame((f) => /^ *3 │## Second/.test(c.firstRow(f)), "the second heading on the first row", c.tui.mark(), 20_000);
      // Down again: the third heading (the fifth line of the file), and the cursor is on it
      c.tui.write(DOWN);
      const third = await c.tui.waitForFrame((f) => /^ *5 │### Third deep/.test(c.firstRow(f)), "the third heading on the first row", c.tui.mark(), 20_000);
      expect(await c.place()).toBe("4:0:4");
      expect(c.listed(third, "Heading:")).toEqual(["Top  1", "  Second  3", "    Third deep  5", "  Fourth  9"]);
      // C-g: the line, the column and the first row of the screen are those of before g O. The top the editor holds is
      // the one the screen draws from (#912: after a key the editor holds the top a renderer draws from): before g O it
      // still read 80, a top set by a command beside a cursor no key had followed, and the screen began at the line 93
      let mark = c.tui.mark();
      c.tui.write(CTRL_G);
      const closed = await c.tui.waitForFrame((f) => f.text.includes("--NORMAL--") && !f.text.includes("Heading:"), "the normal state after C-g", mark, 20_000);
      const closedPlace = (await c.place()).split(":");
      expect({ line: closedPlace[0], column: closedPlace[1], firstRow: c.firstRow(closed) }).toEqual({ line: "120", column: "5", firstRow: before.firstRow });
      expect(closedPlace[2]).toBe(String(Number(/\d+/.exec(before.firstRow)![0]) - 1));
    } finally {
      await c.tui.stop();
    }
  });

  test("Enter puts the cursor on the heading picked, and the top of the viewport after Enter is its row, the first of the window", { timeout: 120_000 }, async () => {
    const c = await clientOn("long.md", LONG);
    try {
      await c.cursorAway();
      const before = await c.place();
      expect(before.split(":").slice(0, 2).join(":")).toBe("120:5"); // the cursor far down the buffer, as cursorAway left it
      await c.openHeadings();
      c.tui.write(DOWN);
      // the read waits for the frame that shows the second heading, never a fixed sleep: a key under the load of
      // another tab is handled late, and a read of the place before it is handled is a red that is false (round 1, MEMBER-2)
      await c.tui.waitForFrame((f) => /^ *3 │## Second/.test(c.firstRow(f)), "the second heading on the first row", c.tui.mark(), 20_000);
      // the preview has moved the cursor and the top: the second heading is on the first row of the window
      expect(await c.place()).toBe("2:0:2");
      const mark = c.tui.mark();
      c.tui.write("\r");
      const after = await c.tui.waitForFrame((f) => f.text.includes("--NORMAL--") && !f.text.includes("Heading:"), "the normal state after Enter", mark, 20_000);
      // the cursor is on the heading picked (the third line of the file, read from 0: 2), and the top the editor holds is
      // the first row of the window (#912). Before, the editor kept the top of the opening, 80, while the screen began
      // at the heading
      expect(await c.place()).toBe("2:0:2");
      // and the screen keeps the heading in view, as after Enter in piece 1
      expect(c.firstRow(after)).toMatch(/^ *3 │## Second/);
    } finally {
      await c.tui.stop();
    }
  });

  test("after one key of the list every screen the client draws from the first sign of the key shows the heading under the cursor: no screen shows a state in between (it prints its counts)", { timeout: 120_000 }, async () => {
    const c = await clientOn("long.md", LONG);
    try {
      await c.cursorAway();
      await c.openHeadings();
      // a screen is one erase of the display (`ESC [ 2 J`) in the output of the client since the mark; the client
      // draws again at each poll of 200 ms, with or without a key (RECORD-690, M-5), so the window begins at the
      // FIRST SIGN of the key: the screens that still show the state before it are the idle cadence and are left
      // out (readScreens); what is refused is a screen after the first one of the key whose first line is another
      for (const [name, key, line] of [["Down", DOWN, 3], ["Down again", DOWN, 5], ["Up", "\x1b[A", 3]] as const) {
        const lineBefore = firstLineOf(c.firstRow(c.tui.frame()).replace(/^/, "\n"));
        const mark = c.tui.mark();
        c.tui.write(key);
        // the window ends when the key is SEEN, never a fixed sleep from the write: a key handled late under the
        // load of another tab drew fewer than two screens of the key inside a window of 800 ms (round 2, finding 1)
        await c.tui.waitForFrame((f) => firstLineOf(c.firstRow(f).replace(/^/, "\n")) === line, `the first screen of ${name}`, mark, 20_000);
        await sleep(400);
        const read = readScreens(c.tui.outputSince(mark), lineBefore);
        console.log(`#690 piece 2 on the real path: after ${name}, ${read.screens.length} screens from the first of the key, their first lines ${JSON.stringify(read.screens)}, ${read.inBetween.length} in between`);
        expect(read.screens.length).toBeGreaterThanOrEqual(2);
        expect(read.screens[0]).toBe(line);
        expect(read.inBetween).toEqual([]);
      }
    } finally {
      await c.tui.stop();
    }
  });

  test("the one other list: M-x markdown-tag-list opens the unique tags; the screen shows the occurrence under the cursor; Enter goes to it", { timeout: 120_000 }, async () => {
    const c = await clientOn("tags.md", TAGS, "This needs");
    try {
      await c.type(" ;");
      await c.type("markdown-tag-list");
      let mark = c.tui.mark();
      c.tui.write("\r");
      const opened = await c.tui.waitForFrame((f) => f.text.includes("Tag:") && f.text.includes("#review"), "the list of the tags", mark, 20_000);
      // one row by tag, in the order of its first occurrence, with the number of that line; the tag that is twice is one row
      expect(c.listed(opened, "Tag:")).toEqual(["#important  6", "#review  8"]);
      // the opening shows the first occurrence of the first tag (the sixth line of the file)
      await c.tui.waitForFrame((f) => /^ *6 │# Important note/.test(c.firstRow(f)), "the first tag on the first row", c.tui.mark(), 20_000);
      // Down: the second tag (the eighth line of the file)
      c.tui.write(DOWN);
      await c.tui.waitForFrame((f) => /^ *8 │This needs #review/.test(c.firstRow(f)), "the second tag on the first row", c.tui.mark(), 20_000);
      // Enter: the cursor on that occurrence (its line, read from 0: 7; the first letter of the name of the tag)
      mark = c.tui.mark();
      c.tui.write("\r");
      const after = await c.tui.waitForFrame((f) => f.text.includes("--NORMAL--") && !f.text.includes("Tag:"), "the normal state after Enter", mark, 20_000);
      expect([await c.place(), c.rowsOf(after).at(-1)]).toEqual(["7:12:0", expect.stringMatching(/L8 C13/)]);
    } finally {
      await c.tui.stop();
    }
  });
});

describe("#690 piece 2 — the hook in the completion stack, in the editor of the process", () => {
  let editor: Editor;

  const md = async (content: string, name = "note-690p2.md"): Promise<Editor> => {
    const made = await setupMdEditor(content, name);
    executeTlisp(made, '(major-mode-set "markdown")');
    return made;
  };
  /** A table and a preview made for the rows: three rows; an input `t` keeps the third, `z` none; the preview records the value it is asked with. */
  const TABLE = (withPreview: boolean): string => `(progn
    (defvar t690p2-asked (list))
    (defun t690p2-table (input action)
      (if (string= action "metadata")
        (hashmap "category" "plain"${withPreview ? ' "preview" "t690p2-preview"' : ""})
        (if (string= input "z")
          (list)
          (if (string= input "t")
            (list (hashmap "value" "three" "display" "three" "annotation" ""))
            (list (hashmap "value" "one" "display" "one" "annotation" "") (hashmap "value" "two" "display" "two" "annotation" "") (hashmap "value" "three" "display" "three" "annotation" ""))))))
    (defun t690p2-preview (value) (setq t690p2-asked (append t690p2-asked (list value))))
    (defun t690p2-accept (value) nil)
    (editor/completion/minibuffer/completing-read "Thing: " "t690p2-table" nil t "" "t690p2-history" "t690p2-accept"))`;
  const asked = (ed: Editor): unknown => plain(executeTlisp(ed, "t690p2-asked"));
  const sessionKey = (ed: Editor, key: string): unknown => plain(executeTlisp(ed, `(hashmap-get (minibuffer-state-get) ${JSON.stringify(key)})`));

  beforeEach(async () => {
    editor = await md(SHORT);
  });

  test("readScreens reads a window of the output of the client: the screens of the state before the key at the head are the idle cadence; a screen of the old line after the first of the key is a state in between", () => {
    // one screen of the line before the key (the idle cadence), then three of the line of the key: no state in between
    const first = readScreens(screenOf(93) + screenOf(3) + screenOf(3) + screenOf(3), 93);
    expect({ screens: first.screens, inBetween: first.inBetween }).toEqual({ screens: [3, 3, 3], inBetween: [] });
    // one screen of the new line, then one of the old, then one of the new: the old one after the first of the key is in between
    const bounced = readScreens(screenOf(3) + screenOf(93) + screenOf(3), 93);
    expect({ screens: bounced.screens, inBetween: bounced.inBetween }).toEqual({ screens: [3, 93, 3], inBetween: [93] });
    // a window where the key never shows: nothing is counted
    const none = readScreens(screenOf(93) + screenOf(93), 93);
    expect(none.screens).toEqual([]);
  });

  test("a table that declares a preview is asked with the VALUE of the selected row on every change of the selection: at the opening, on Down, on Up, after typing; and not when no row is selected", { timeout: 30_000 }, async () => {
    executeTlisp(editor, TABLE(true));
    expect(editor.getState().mode).toBe("mx");
    // the session names the preview function, as it names the table and the accept function
    expect(sessionKey(editor, "preview-function")).toBe("t690p2-preview");
    expect(asked(editor)).toEqual(["one"]);
    await editor.handleKey("Down");
    expect(asked(editor)).toEqual(["one", "two"]);
    await editor.handleKey("Up");
    expect(asked(editor)).toEqual(["one", "two", "one"]);
    // typing `t` keeps one row, the third: the selection is on it
    await editor.handleKey("t");
    expect(asked(editor)).toEqual(["one", "two", "one", "three"]);
    // typing `z` keeps no row: the preview is not asked
    await editor.handleKey("z");
    expect(rowsOfPrompt(editor)).toEqual([]);
    expect(asked(editor)).toEqual(["one", "two", "one", "three"]);
  });

  test("with the list of the headings: the opening and each move of the selection put the cursor and the top of the viewport on the heading; an input that no row matches puts them back", { timeout: 30_000 }, async () => {
    const ed = await mdAway(LONG, "long-690p2.md");
    const before = placeOf(ed);
    expect(before).toBe("120:5:80");
    await ed.handleKey("g");
    await ed.handleKey("O");
    expect(placeOf(ed)).toBe("0:0:0");
    await ed.handleKey("Down");
    expect(placeOf(ed)).toBe("2:0:2");
    // no row is selected: the cursor is that of the opening, and the top the one a frame draws from while the prompt
    // is open (#912): the cursor on the last of the twenty-two rows left under the prompt of a terminal of twenty-four
    for (const key of ["x", "q", "q"]) await ed.handleKey(key);
    expect([rowsOfPrompt(ed).length, placeOf(ed).split(":").slice(0, 2).join(":")]).toEqual([0, before.split(":").slice(0, 2).join(":")]);
    expect(placeOf(ed)).toBe("120:5:99");
    // Backspace brings the rows back, and the selection (the first row) with its heading
    for (const key of ["\x7f", "\x7f", "\x7f"]) await ed.handleKey(key);
    expect(placeOf(ed)).toBe("0:0:0");
  });

  test("C-g and Escape each give the line, the column and the top back after the preview moved the cursor", { timeout: 30_000 }, async () => {
    for (const key of ["C-g", "Escape"]) {
      const ed = await mdAway(LONG, "long-690p2.md");
      await ed.handleKey("g");
      await ed.handleKey("O");
      await ed.handleKey("Down");
      // the preview moved the cursor to the second heading and the top with it
      expect(placeOf(ed)).toBe("2:0:2");
      await ed.handleKey(key);
      // the top is the one the preview gave back, as the first key had made it (#912): the cursor on the last of the
      // twenty-three rows of a terminal of twenty-four. Before, it read the 80 set beside the cursor by the fixture
      expect({ key, place: placeOf(ed), mode: ed.getState().mode, prompt: executeTlisp(ed, "(minibuffer-state-get)")?.type }).toEqual({ key, place: "120:5:98", mode: "normal", prompt: expect.stringMatching(/nil/) });
    }
  });

  test("a prompt WITHOUT a preview is as before: its session names no preview; the cursor does not move on Down; a cursor moved by a command while it is open stays moved after C-g", { timeout: 30_000 }, async () => {
    const ed = await mdAway(LONG, "long-690p2.md");
    executeTlisp(ed, TABLE(false));
    // a hashmap answers nil for a key it does not hold: the session of this prompt holds neither
    expect([sessionKey(ed, "preview-function"), sessionKey(ed, "preview-return")]).toEqual([null, null]);
    // the cursor does not move on Down; the top is the one a frame draws from under the prompt (#912): the cursor on
    // the last of the twenty-two rows left. Before, the editor kept the 80 set beside the cursor by the fixture
    await ed.handleKey("Down");
    expect(placeOf(ed)).toBe("120:5:99");
    executeTlisp(ed, "(cursor-move 7 2)");
    await ed.handleKey("C-g");
    // as today: nothing gives the cursor back when the prompt declared no preview. The top follows the cursor the
    // command moved, as the screen did: its line on the first row of the window
    expect([placeOf(ed), ed.getState().mode]).toEqual(["7:2:7", "normal"]);
  });

  test("a prompt without a preview opened over a previewed one gives the place back at its opening", { timeout: 30_000 }, async () => {
    const ed = await mdAway(LONG, "long-690p2.md");
    await ed.handleKey("g");
    await ed.handleKey("O");
    await ed.handleKey("Down");
    expect(placeOf(ed)).toBe("2:0:2");
    // the raw prompt replaces the session of the list, as another prompt does; it declares no preview
    executeTlisp(ed, '(editor/completion/minibuffer/completing-read "Name: " "minibuffer-empty-table" nil nil "" "t690p2-history" "t690p2-accept")');
    // the place given back is that of the opening as the first key had made its top (#912): the cursor on the last of
    // the twenty-three rows. Before, the editor read the 80 the fixture set beside the cursor
    expect([plain(executeTlisp(ed, '(hashmap-get (minibuffer-state-get) "prompt")')), placeOf(ed)]).toEqual(["Name: ", "120:5:98"]);
    await ed.handleKey("C-g");
    // under the prompt (twenty-two rows) the follow before the key moved the view by a row, and after the prompt
    // closed (twenty-three) the view stayed there: the cursor on the twenty-second row
    expect(placeOf(ed)).toBe("120:5:99");
  });

  test("the one other list: M-x markdown-tag-list opens one row by unique tag with the line of its first occurrence; the cursor and the top follow the selection; Enter goes there and C-g gives the place back", { timeout: 30_000 }, async () => {
    const ed = await setupMdEditor(TAGS, "tags-690p2.md");
    executeTlisp(ed, '(major-mode-set "markdown")');
    executeTlisp(ed, "(progn (cursor-move 10 1) (viewport-top-set 4))");
    await tagsByName(ed);
    // a prompt is open (today the command writes one message and opens none)
    expect(executeTlisp(ed, "(minibuffer-state-get)")?.type).toMatch(/hashmap/);
    expect(plain(executeTlisp(ed, '(hashmap-get (minibuffer-state-get) "prompt")'))).toBe("Tag: ");
    const rows = rowsOfPrompt(ed);
    // the value of a row is the place of the first occurrence of the tag (its line and the column of the first
    // letter of its name, both from 1); the tag that is twice in the buffer is one row
    expect(rows.map((row) => [row.value, row.display])).toEqual([["6:19", "#important  6"], ["8:13", "#review  8"]]);
    // the opening: the cursor and the top on the first occurrence of the first tag
    expect(placeOf(ed)).toBe("5:18:5");
    await ed.handleKey("Down");
    expect(placeOf(ed)).toBe("7:12:7");
    // Enter: the cursor stays on the occurrence picked; the top is that of the opening
    await ed.handleKey("Enter");
    expect([placeOf(ed), ed.getState().mode]).toEqual(["7:12:4", "normal"]);
    // C-g from another opening: the line, the column and the top of the opening
    const other = await setupMdEditor(TAGS, "tags-690p2-b.md");
    executeTlisp(other, '(major-mode-set "markdown")');
    executeTlisp(other, "(progn (cursor-move 10 1) (viewport-top-set 4))");
    await tagsByName(other);
    await other.handleKey("Down");
    expect(placeOf(other)).toBe("7:12:7");
    await other.handleKey("C-g");
    expect([placeOf(other), other.getState().mode]).toEqual(["10:1:4", "normal"]);
    // narrowing: `rev` keeps the one tag that holds it
    await tagsByName(other);
    for (const ch of "rev") await other.handleKey(ch);
    expect(rowsOfPrompt(other).map((row) => row.display)).toEqual(["#review  8"]);
    // the prompt takes a row, never free text: Enter on an input that no tag row matches leaves the list open
    // with the input as typed, and C-g then gives the line, the column and the top of the opening back
    for (const ch of "zz") await other.handleKey(ch);
    expect(rowsOfPrompt(other)).toEqual([]);
    await other.handleKey("Enter");
    expect([other.getState().mode, plain(executeTlisp(other, '(hashmap-get (minibuffer-state-get) "input")'))]).toEqual(["mx", "revzz"]);
    await other.handleKey("C-g");
    expect([placeOf(other), other.getState().mode]).toEqual(["10:1:4", "normal"]);
  });

  test("a buffer with no tag: the message `No tags found` and no prompt", { timeout: 30_000 }, async () => {
    const none = await md("no tag at all\n\njust words\n", "notags-690p2.md");
    await tagsByName(none);
    expect(String(none.getState().statusMessage ?? "")).toMatch(/No tags found/);
    expect(executeTlisp(none, "(minibuffer-state-get)")?.type).toMatch(/nil/);
    expect(none.getState().mode).toBe("normal");
  });

  test("the manual says at its two items g O that the buffer shows the heading under the cursor; the reference says it at buffer-index-pick and names the hook; the .info files are built from them", () => {
    const source = readFileSync(MANUAL, "utf8");
    const items = [...source.matchAll(/@item @kbd\{g O\}\n([\s\S]*?)(?=\n@item|\n@end table)/g)].map((match) => match[1]!.replace(/\s+/g, " "));
    expect(items.length).toBe(2);
    for (const item of items) expect(item).toMatch(/buffer shows the heading under the cursor/);
    const manual = readFileSync(MANUAL_INFO, "utf8").replace(/[‘’]/g, "").replace(/\s+/g, " ");
    expect((manual.match(/buffer shows the heading under the cursor/g) ?? []).length).toBeGreaterThanOrEqual(2);
    const entry = /@deffn Command buffer-index-pick\n([\s\S]*?)\n@end deffn/.exec(readFileSync(REFERENCE, "utf8"))?.[1]?.replace(/\s+/g, " ") ?? "";
    expect(entry).toMatch(/buffer shows the entry under the cursor/);
    expect(entry).toMatch(/@code\{"preview"\}/);
    const reference = readFileSync(REFERENCE_INFO, "utf8").replace(/[‘’]/g, "").replace(/\s+/g, " ");
    expect(reference).toMatch(/buffer shows the entry under the cursor/);
    expect(reference).toMatch(/"preview"/);
  });
});
