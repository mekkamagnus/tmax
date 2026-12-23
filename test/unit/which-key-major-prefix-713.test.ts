import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { createStartedEditor, executeTlisp, setupMdEditor } from "../helpers/editor-fixture.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #713 — the popup of which-key after a prefix that belongs to the MAJOR mode of the buffer.
 * Before the change the handler of the normal mode set the prefix for such a key, gave which-key
 * the EMPTY list and never scheduled the popup: `,` in a Markdown buffer repainted the screen and
 * nothing else, although the mode binds twenty-one keys after its comma.
 *
 * Two halves. The first drives the path a user takes: the daemon of the test's own process on a
 * private socket (never the default socket of the machine), the real terminal client in a
 * pseudo-terminal, a private HOME made BEFORE the editor; the keys are written to the terminal of
 * the client and the screen is read. The second drives the editor of the process alone and reads
 * the popup of the model: its header and its rows.
 *
 * The rows the popup lists are read here from the SOURCE of the mode (`markdown-mode.tlisp`), never
 * from the table the lookup reads: a set that came from the table would be the answer compared with
 * itself.
 */

const REPO = join(import.meta.dir, "../..");
const MODE_SOURCE = join(REPO, "src/tlisp/core/modes/markdown-mode.tlisp");
const COLS = 100, ROWS = 30;
const TIMEOUT = 40;
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** How the popup names what a binding holds: a call by its head (`(markdown-toggle-bold)` and
 *  `(progn (…))` give `markdown-toggle-bold` and `progn`), and `..prefix..` (a key the sequence
 *  goes on through) as `prefix`. */
function shown(held: string): string {
  if (held === "..prefix..") return "prefix";
  const head = /^\((\S+?)[ )]/.exec(held);
  return head ? head[1]! : held;
}

/** What the source of the mode binds after the comma, as its rows hold it: each key of one
 *  character with what the binding holds, or `..prefix..` when the sequence goes on with a key
 *  the source binds alone (`, k` of `, k s`). A key that is both is a command: a press runs it. */
function commaKeysFromSource(): Map<string, string> {
  const source = readFileSync(MODE_SOURCE, "utf8");
  const keys = new Map<string, string>();
  for (const match of source.matchAll(/^\(key-bind ", ([^"]+)" "(.*)" "normal" "markdown"\)$/gm)) {
    const rest = match[1]!;
    const key = rest.slice(0, 1);
    if (rest.length > 1) { if (!keys.has(key)) keys.set(key, "..prefix.."); continue; }
    keys.set(key, match[2]!);
  }
  return keys;
}

/** The popup as the model holds it: its header and its rows, each (the key shown, the command shown). */
function popupOf(editor: Editor): { label: string; rows: [string, string][] } {
  const popup = editor.getState().whichKeyPopup;
  if (!popup) return { label: "", rows: [] };
  return { label: popup.prefixLabel, rows: popup.rows.flat().map((entry) => [entry.key, entry.command] as [string, string]) };
}

async function popupAfter(editor: Editor, ...keys: string[]): Promise<{ label: string; rows: [string, string][] }> {
  for (const key of keys) await editor.handleKey(key);
  const deadline = Date.now() + 3_000;
  while (!editor.getState().whichKeyActive && Date.now() < deadline) await sleep(10);
  return popupOf(editor);
}

/** A row of the popup as text: `b : markdown-toggle-bold`. */
const shows = (rows: [string, string][], key: string, command: string): boolean =>
  rows.some(([shownKey, shownCommand]) => shownKey === key && shownCommand === command);

describe("#713 — the popup of which-key after a prefix of the major mode, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "w713-home-"));
    vault = mkdtempSync(join(tmpdir(), "w713-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("which-key-713"), true);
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

  test("`,` in a Markdown buffer opens the popup with the keys the mode binds after its comma; `,` `k` opens it again; `,` `b` runs the bold", { timeout: 120_000 }, async () => {
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    writeFileSync(join(vault!, "note.md"), "Title\n\nSome plain text here.\n\n# two\n\nbody\n");
    let tui: ReturnType<typeof startTuiInPty> | undefined;
    try {
      // the buffer of the editor, by the socket, BEFORE the client starts (the way of #681): a frame
      // keeps the buffer it was connected on
      const observer = new RemoteEditor(sockPath);
      await observer.start();
      const evalIn = async (code: string): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });
      await evalIn(`(find-file "${join(vault!, "note.md")}")`);
      // the setup proves itself: the editor is on the file, in its major mode
      expect(String(await evalIn("(buffer-current)"))).toContain("note.md");
      expect(String(await evalIn("(major-mode-get)"))).toBe("markdown");
      tui = startTuiInPty(sockPath, home!, COLS, ROWS);
      const client = tui;
      const rowsOf = (frame: { text: string }): string[] => frame.text.split("\n").map((row) => row.trimEnd());
      let mark = client.mark();
      await client.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("Some plain text here."), "the file on the screen", mark, 40_000);
      await client.takeKeys();
      // the comma: the popup of the mode
      mark = client.mark();
      client.write(",");
      const comma = await client.waitForFrame((f) => f.text.includes("markdown-toggle-bold"), "the popup after the comma", mark, 20_000);
      const commaRows = rowsOf(comma);
      const text = commaRows.join("\n");
      // each key NEXT TO ITS OWN command: a popup with two commands swapped fails here
      for (const [key, command] of [["b", "markdown-toggle-bold"], ["i", "markdown-toggle-italic"], ["s", "markdown-toggle-strikethrough"], ["x", "markdown-toggle-code"]] as const) {
        expect(new RegExp(`(?<![A-Za-z0-9-])${key}\\s*:\\s*${command}(?![A-Za-z0-9-])`).test(text)).toBe(true);
      }
      expect(new RegExp(`(?<![A-Za-z0-9-])k\\s*:\\s*prefix(?![A-Za-z0-9-])`).test(text)).toBe(true);
      expect(commaRows.filter((row) => row.trim() === ",").length).toBe(1);
      expect(commaRows.at(-1)).toMatch(/--NORMAL--/);
      // the second level: `,` then `k`
      mark = client.mark();
      client.write("k");
      const second = await client.waitForFrame((f) => f.text.includes("markdown-kill-subtree") && f.text.includes("markdown-clear-results"), "the popup after `,` `k`", mark, 20_000);
      const secondRows = rowsOf(second);
      expect(secondRows.filter((row) => row.trim() === ", k").length).toBe(1);
      expect(secondRows.at(-1)).toMatch(/--NORMAL--/);
      expect(secondRows.some((row) => /(?<![A-Za-z0-9-])s\s*:\s*markdown-kill-subtree(?![A-Za-z0-9-])/.test(row))).toBe(true);
      // Escape closes it
      mark = client.mark();
      client.write("\x1b");
      await client.waitForFrame((f) => !f.text.includes("markdown-kill-subtree"), "the popup closed by Escape", mark, 20_000);
      // `,` `b` without a pause: the bold runs and no popup stays
      mark = client.mark();
      client.write(",");
      await sleep(30);
      client.write("b");
      await client.waitForFrame((f) => f.text.includes("**Title**"), "the bold applied", mark, 20_000);
      await sleep(1_500);
      expect(client.frame().text.includes("markdown-toggle")).toBe(false);
      expect(client.frame().text).not.toMatch(/Which-key/);
    } finally {
      await tui?.stop();
    }
  });

  test("in a plain text buffer `,` runs vim-repeat-find-reverse at once and no popup opens", { timeout: 120_000 }, async () => {
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    writeFileSync(join(vault!, "note.txt"), "Some plain text here.\n");
    let tui: ReturnType<typeof startTuiInPty> | undefined;
    try {
      const observer = new RemoteEditor(sockPath);
      await observer.start();
      const evalIn = async (code: string): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });
      await evalIn(`(find-file "${join(vault!, "note.txt")}")`);
      expect(String(await evalIn("(buffer-current)"))).toContain("note.txt");
      expect(String(await evalIn("(major-mode-get)"))).not.toBe("markdown");
      tui = startTuiInPty(sockPath, home!, COLS, ROWS);
      const client = tui;
      let mark = client.mark();
      await client.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("Some plain text here."), "the file on the screen", mark, 40_000);
      await client.takeKeys();
      mark = client.mark();
      client.write(",");
      // longer than the delay of the popup
      await sleep(2_000);
      const after = client.frame().text;
      expect(after).not.toMatch(/Which-key/);
      expect(after).toMatch(/No previous find/);
      expect(rowsPlain(after).some((row) => /^\s*[bix]\s*:/.test(row))).toBe(false);
      expect(rowsPlain(after).at(-1)).toMatch(/--NORMAL--/);
    } finally {
      await tui?.stop();
    }
  });
});

const rowsPlain = (text: string): string[] => text.split("\n").map((row) => row.trimEnd());

describe("#713 — the rows of the popup, in the editor of the process", () => {
  let editor: Editor;

  const mdEditor = async (content: string): Promise<Editor> => {
    const made = await setupMdEditor(content, "note-713.md");
    executeTlisp(made, '(major-mode-set "markdown")');
    made.getWhichKeyHandle().reset(TIMEOUT);
    return made;
  };
  const textEditor = async (content: string): Promise<Editor> => {
    const made = await createStartedEditor(content);
    executeTlisp(made, '(major-mode-set "text")');
    made.getWhichKeyHandle().reset(TIMEOUT);
    return made;
  };

  beforeEach(async () => {
    editor = await mdEditor("hello world\n");
  });

  afterEach(async () => {
    editor?.getWhichKeyHandle().reset(1000);
  });

  test("after `,` the popup is up: its header is `,`, it is the popup of the normal mode, and the buffer is unchanged", { timeout: 30_000 }, async () => {
    const popup = await popupAfter(editor, ",");
    expect(editor.getState().whichKeyActive).toBe(true);
    expect(editor.getState().whichKeyPrefix).toBe(",");
    expect(popup.label).toBe(",");
    expect(editor.getState().mode).toBe("normal");
    expect(editor.getState().whichKeyBindings ?? []).not.toEqual([]);
    expect(executeTlisp(editor, "(buffer-text)")?.value).toBe("hello world\n");
  });

  test("the rows after `,` are EVERY key the source of the mode binds after the comma, no more and no fewer", { timeout: 30_000 }, async () => {
    const popup = await popupAfter(editor, ",");
    const expected = [...commaKeysFromSource()].map(([key, held]): [string, string] => [key, shown(held)]).sort();
    // the source read by the test says what it should: twenty-one keys, and the four of them named
    expect(expected.length).toBe(21);
    expect([...popup.rows].sort()).toEqual(expected);
  });

  test("some rows after `,`, read one by one", { timeout: 30_000 }, async () => {
    const popup = await popupAfter(editor, ",");
    for (const [key, command] of [["b", "markdown-toggle-bold"], ["i", "markdown-toggle-italic"], ["s", "markdown-toggle-strikethrough"], ["x", "markdown-toggle-code"], ["X", "markdown-toggle-code-block"], ["k", "prefix"], ["c", "prefix"], ["N", "markdown-new-from-template"], ["f", "read-string"]] as const) {
      expect(shows(popup.rows, key, command)).toBe(true);
    }
    // #499: `, f` asks. Its form is ONE call of read-string, which the popup names by its head; the
    // command the key reaches is the accept function named by that call, not the head of the form.
    // (in the string of a key-bind the quotes of the form are escaped, as the source reads it)
    expect(commaKeysFromSource().get("f")?.replace(/\\"/g, '"').endsWith('"markdown-sparse-tree-regex")')).toBe(true);
    // every key shown is ONE key: no sequence of three keys is a row
    expect(popup.rows.every(([key]) => key.length === 1)).toBe(true);
  });

  test("the second levels: `, c`, `, d`, `, k` and `, p` open the popup with the keys bound under each (read from the source) and no other", { timeout: 30_000 }, async () => {
    const fromSource = readFileSync(MODE_SOURCE, "utf8");
    for (const [second, command] of [["c", "markdown-copy-subtree"], ["d", "markdown-demote-subtree"], ["k", "markdown-kill-subtree"], ["p", "markdown-promote-subtree"]] as const) {
      // every row of the source that is ", <second> <one key more>": the keys bound under this level
      const under = [...fromSource.matchAll(new RegExp(`^\\(key-bind ", ${second} (\\S)" ".*" "normal" "markdown"\\)$`, "gm"))].map((match) => match[1]!);
      expect(under.length).toBeGreaterThan(0);
      const popup = await popupAfter(editor, ",", second);
      expect(popup.label).toBe(`, ${second}`);
      expect(popup.rows.map(([key]) => key).sort()).toEqual(under.sort());
      expect(shows(popup.rows, second === "k" ? "s" : under[0]!, command)).toBe(true);
      expect(executeTlisp(editor, "(buffer-text)")?.value).toBe("hello world\n");
      await editor.handleKey("Escape");
      expect(editor.getState().whichKeyActive).toBe(false);
    }
  });

  test("a key both a command and the start of longer sequences is ONE row, and it names the command a press runs", { timeout: 30_000 }, async () => {
    const popup = await popupAfter(editor, ",");
    for (const [key, command] of [["x", "markdown-toggle-code"], ["t", "markdown-align-table"], ["m", "markdown-frontmatter-show"], ["N", "markdown-new-from-template"]] as const) {
      expect(popup.rows.filter(([shownKey]) => shownKey === key)).toEqual([[key, command]]);
    }
    // the press runs the command: `,` `x` marks the word as code
    await editor.handleKey("x");
    expect(String(executeTlisp(editor, "(buffer-text)")?.value)).toContain("`hello`");
    expect(editor.getState().whichKeyActive).toBe(false);
    expect(editor.getState().whichKeyPrefix).toBe("");
  });

  test("a level inner to the major mode that binds a sequence under the same comma takes the comma (the rule of #445): the comma is not a prefix of the mode then, the key runs the command of that level and no key of the mode is listed", { timeout: 30_000 }, async () => {
    executeTlisp(editor, '(progn (buffer-set-keymap (buffer-current) (keymap-init "t713-local")) (keymap-set-key (buffer-keymap (buffer-current)) ", b" "(editor-set-status \\"INNER-713\\")"))');
    await editor.handleKey(",");
    // the one function says which level took the comma: the keymap of the buffer, not the major mode
    expect(String(executeTlisp(editor, '(nth 0 (key-binding-resolve ","))')?.value)).toBe("buffer");
    // the popup IS up when its rows are read
    await popupAfter(editor);
    expect(editor.getState().whichKeyActive).toBe(true);
    expect(editor.getState().whichKeyPrefix).toBe(",");
    const popup = popupOf(editor);
    // no key of the mode is a row under its command of the mode: EVERY key the source binds after the
    // comma is looked for, and the one the inner level binds (`, b`) may be a row only with the command
    // of that level. (Today the popup after a prefix of an inner level lists the rows of the chain
    // alone, which hold none here: the finding "Out of this piece" of the spec.)
    expect(popup.rows.filter(([key, command]) => commaKeysFromSource().has(key) && command !== "editor-set-status")).toEqual([]);
    expect(popup.rows.filter(([key]) => key === "b").every(([, command]) => command === "editor-set-status")).toBe(true);
    await editor.handleKey("b");
    expect(editor.getState().statusMessage).toBe("INNER-713");
    expect(String(executeTlisp(editor, "(buffer-text)")?.value)).not.toContain("**");
  });

  test("a mode a user writes gets the same popup; a row of another mode under the same comma is no row here, and a key two modes bind is ONE row", { timeout: 30_000 }, async () => {
    // the table of the keys is that of ONE editor: each editor here is given the rows. `, b` is bound
    // by the mode "text" too: the key the mode markdown binds under the same name.
    const bind = (ed: Editor): unknown => executeTlisp(ed, '(progn (key-bind ", Z" "(editor-set-status \\"TEXT-713\\")" "normal" "text") (key-bind ", b" "(editor-set-status \\"TEXT-713-B\\")" "normal" "text"))');
    bind(editor);
    const inMarkdown = await popupAfter(editor, ",");
    // twenty-one rows still: `, b` once, with the command of markdown; `, Z` of the other mode is no row
    expect(inMarkdown.rows.length).toBe(21);
    expect(inMarkdown.rows.filter(([key]) => key === "Z")).toEqual([]);
    expect(inMarkdown.rows.filter(([key]) => key === "b")).toEqual([["b", "markdown-toggle-bold"]]);
    await editor.handleKey("Escape");
    const text = await textEditor("hello world\n");
    bind(text);
    const inText = await popupAfter(text, ",");
    expect(inText.label).toBe(",");
    // in the order of the table: the key, then its command
    expect(inText.rows.map(([key]) => key).sort()).toEqual(["Z", "b"]);
    expect(inText.rows.every(([, command]) => command === "editor-set-status")).toBe(true);
    await text.handleKey("Z");
    expect(text.getState().statusMessage).toBe("TEXT-713");
    expect(text.getState().whichKeyActive).toBe(false);
  });

  test("the press of a prefix of the major mode clears the status line at once", { timeout: 30_000 }, async () => {
    executeTlisp(editor, '(editor-set-status "A MESSAGE THAT STAYS OTHERWISE")');
    expect(editor.getState().statusMessage).toBe("A MESSAGE THAT STAYS OTHERWISE");
    await editor.handleKey(",");
    // read before the delay of the popup: the message is gone at the press, not when the popup fires
    expect(editor.getState().statusMessage).toBe("");
  });

  test("in a buffer whose mode binds no comma `,` runs at once: no prefix, no popup, no unbound key", { timeout: 30_000 }, async () => {
    const text = await textEditor("hello world\n");
    await text.handleKey(",");
    await sleep(TIMEOUT * 4);
    expect(text.getState().whichKeyActive).toBe(false);
    expect(text.getState().whichKeyPrefix).toBe("");
    expect(text.getState().whichKeyPopup ?? null).toBeNull();
    expect(text.getState().statusMessage ?? "").not.toMatch(/Unbound key/);
    expect(text.getState().statusMessage ?? "").not.toMatch(/Which-key/);
  });

  test("the popup closes: by the next key of a command, by Escape; an unbound key after the comma says so and closes it", { timeout: 30_000 }, async () => {
    await popupAfter(editor, ",");
    await editor.handleKey("Escape");
    expect(editor.getState().whichKeyActive).toBe(false);
    expect(editor.getState().whichKeyPrefix).toBe("");
    expect(editor.getState().whichKeyPopup ?? null).toBeNull();
    const again = await popupAfter(editor, ",");
    expect(again.rows.length).toBeGreaterThan(0);
    await editor.handleKey("q");
    expect(editor.getState().whichKeyActive).toBe(false);
    expect(editor.getState().statusMessage).toBe("Unbound key: , q");
  });

  test("`major-mode-prefix-bindings` changes nothing: with no press it moves no cursor, sets no prefix and opens no popup", { timeout: 30_000 }, async () => {
    const before = { cursor: editor.getState().cursorPosition, prefix: editor.getState().whichKeyPrefix, mode: editor.getState().mode, text: executeTlisp(editor, "(buffer-text)")?.value };
    const answer = executeTlisp(editor, '(major-mode-prefix-bindings ",")');
    const rows = (answer as { value: { value: { value: string }[] }[] }).value.map((row) => row.value.map((cell) => cell.value));
    expect(rows.length).toBe(21);
    expect(editor.getState().cursorPosition).toEqual(before.cursor);
    expect(editor.getState().whichKeyPrefix).toBe(before.prefix);
    expect(editor.getState().whichKeyActive).toBe(false);
    expect(editor.getState().mode).toBe(before.mode);
    expect(executeTlisp(editor, "(buffer-text)")?.value).toBe(before.text);
    // and the popup lists what the function answers
    const popup = await popupAfter(editor, ",");
    // the popup shows each row as the screen shows it: the key without the comma; the command by
    // its name (without its parentheses) and a row that goes on as `prefix`
    expect(popup.rows.map(([key]) => key)).toEqual(rows.map(([key]) => String(key).slice(2)));
    expect(popup.rows.map(([, command]) => command)).toEqual(rows.map(([, command]) => shown(String(command))));
  });
});

describe("#713 — the manual", () => {
  test("the section \"Which-Key Popup\" says that a prefix of the major mode opens the popup too, with its keys; the .info is built from the source", () => {
    const sentence = "A prefix that belongs to the major mode of the buffer opens the popup too, with the keys the mode binds after it";
    const source = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8");
    const section = source.slice(source.indexOf("@section Which-Key Popup"));
    const paragraph = section.slice(0, section.indexOf("@node"));
    expect(paragraph).toContain("@kbd{,} lists @kbd{b} (@code{markdown-toggle-bold}), @kbd{i}, @kbd{s},");
    expect(paragraph).toContain("a row shown as @code{prefix} (@kbd{,} then\n@kbd{k})");
    // the sentence itself is in the SOURCE, read with its lines joined
    expect(paragraph.replace(/\s+/g, " ").includes(sentence)).toBe(true);
    // the built file says the same, read with its lines joined and without the quotes it puts
    // around each key and each code
    const info = readFileSync(join(REPO, "docs/tmax/tmax.info"), "utf8");
    const joined = info.replace(/[‘’]/g, "").split("\n").map((row) => row.replace(/^\* .*: .*$/, "")).join(" ").replace(/\s+/g, " ");
    for (const said of [sentence, "buffer , lists b (markdown-toggle-bold), i, s, x and the others", "a row shown as prefix (, then k) goes on with at least one more key"]) {
      expect(joined.includes(said)).toBe(true);
    }
  });
});
