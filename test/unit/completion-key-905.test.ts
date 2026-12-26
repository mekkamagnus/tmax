import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { keyToPtyBytes } from "../../src/editor/handlers/terminal-handler.ts";
import { parseKeySequence, parseSingleKey } from "../../src/client/rpc-client.ts";

/**
 * #905 — the completion key: `C-/` replaces `M-/` in the insert state. On an iPad in Blink, `M-/` types a
 * character (Option is a character key on Apple keyboards) and the key never arrives; a terminal sends ONE
 * control byte for `C-/`, `0x1F`, and needs no setting. The key handler names the byte; the binding of the
 * popup moves; `M-/` is bound in no state; the tokenizers know `<C-/>`; the texts say `C-/`.
 *
 * The rows of the real client (the daemon of the test's own process on a private socket, the terminal client
 * in a pseudo-terminal) write BYTES to the client, never a name: a key is measured as a terminal sends it.
 */

const REPO = join(import.meta.dir, "../..");
const q = (text: string): string => JSON.stringify(text);
/** A key as a literal of T-Lisp, written for the reading of a string: a control character is written as it is. */
const lit = (key: string): string => `"${key}"`;
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const ev = (editor: Editor, code: string): unknown => plain(executeTlisp(editor, code));
const read = (rel: string): string => readFileSync(join(REPO, rel), "utf8");
const linesOf = (rel: string): string[] => read(rel).split("\n");
/** The lines of a section of a manual of texinfo: from its heading to the next heading of the same level. */
const section = (lines: string[], heading: string): string[] => {
  const at = lines.indexOf(heading);
  if (at < 0) throw new Error(`no line ${JSON.stringify(heading)}`);
  const level = heading.slice(0, heading.indexOf(" "));
  let end = at + 1;
  while (end < lines.length && !lines[end]!.startsWith(`${level} `)) end++;
  return lines.slice(at, end);
};
/** Every file under a folder of the tree whose name ends with SUFFIX. */
const filesUnder = (rel: string, suffix: string): string[] => {
  const out: string[] = [];
  const walk = (folder: string): void => {
    for (const entry of readdirSync(join(REPO, folder), { withFileTypes: true })) {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(suffix)) out.push(path);
    }
  };
  walk(rel);
  return out;
};
const linesHolding = (needle: string, files: string[]): string[] =>
  files.flatMap((file) => read(file).split("\n").flatMap((line, i) => (line.includes(needle) ? [`${file}:${i + 1}`] : [])));
const FORM = "(completion-at-point)";
const INIT_LINE = '(key-bind "M-/" "(completion-at-point)" "insert")';

describe("#905 — the name of the byte and the binding, in an editor of the process", () => {
  let fixture: EditorFixture;
  let editor: Editor;

  beforeEach(async () => {
    fixture = await createEditorFixture({ initialContent: "(buffer-lin 0)\nalpha beta\n" });
    editor = fixture.editor;
    executeTlisp(editor, "(require-module editor/completion/at-point)");
  });
  afterEach(async () => {
    await fixture?.dispose();
  });
  /** The name the key handler gives a raw key (`Editor.normalizeKey`, the table the handler asks). */
  const handlerName = (raw: string): string => (editor as unknown as { normalizeKey: (key: string) => string }).normalizeKey(raw);
  const pressName = (key: string): unknown => ev(editor, `(key-press-name-p ${lit(key)})`);
  const binding = (key: string, state: string): unknown => ev(editor, `(key-binding ${q(key)} ${q(state)})`);
  /** The editor in the insert state, in a buffer of lisp (the names of T-Lisp are what the popup offers there), on the line 0, right after the word `buffer-lin`; the status line cleared. */
  const atTheWord = (): void => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 0 11) (editor-set-status "") (completion-at-point-trigger-set nil) (editor-set-mode "insert"))');
  };
  const popup = (): unknown => editor.getState().atPointPopup;
  const keysOf = (): [string, string][] => (editor.getState().atPointPopup?.keys ?? []) as [string, string][];

  test("C-1 the key handler names the byte 0x1F C-/ (normalizeKey); C-/ is a name a press of one key can carry, is its own one name on a page, and the raw character is no name", () => {
    expect(handlerName("\x1f")).toBe("C-/");
    expect(pressName("C-/")).toBe(true);
    expect(ev(editor, '(key-handler-name "C-/")')).toBe("C-/");
    expect(pressName("\x1f")).toBe(false);
  });

  test("C-1 the names of the other control bytes around it are as they were: 0x1C is C-\\, 0x1D is C-], 0x1E keeps its character, ESC then / is M-/, ESC alone is Escape", () => {
    expect(handlerName("\x1c")).toBe("C-\\");
    expect(handlerName("\x1d")).toBe("C-]");
    expect(handlerName("\x1e")).toBe("\x1e");
    expect(handlerName("\x1b/")).toBe("M-/");
    expect(handlerName("\x1b")).toBe("Escape");
  });

  test("C-2 (key-binding \"C-/\" \"insert\") answers the form of the completion; (key-binding \"C-/\") answers nil in the normal, visual, command and mx states", () => {
    expect(binding("C-/", "insert")).toEqual([FORM, "source", "insert"]);
    for (const state of ["normal", "visual", "command", "mx"]) expect(binding("C-/", state), state).toBe(null);
  });

  test("C-2 (key-binding \"M-/\") answers nil in the insert, normal, visual, command and mx states", () => {
    for (const state of ["insert", "normal", "visual", "command", "mx"]) expect(binding("M-/", state), state).toBe(null);
  });

  test("C-2 no file under src/tlisp names the key M-/, C-_ or C-7 between quotes, wherever it stands on its line and whatever the form that binds it, and no file under src, whatever its suffix, names M-/ : the search gives no line", () => {
    const tlisp = filesUnder("src/tlisp", ".tlisp");
    expect(tlisp.length).toBeGreaterThan(100);
    const every = filesUnder("src", "");
    // the search reads the kinds of file it claims: sources of T-Lisp, of TypeScript, and the pages of Markdown
    expect([".tlisp", ".ts", ".md"].every((suffix) => every.some((file) => file.endsWith(suffix)))).toBe(true);
    expect(every.length).toBeGreaterThan(tlisp.length);
    const quoted = /"(M-\/|C-_|C-7)"/;
    expect(tlisp.flatMap((file) => read(file).split("\n").flatMap((line, i) => (quoted.test(line) ? [`${file}:${i + 1}`] : [])))).toEqual([]);
    expect(linesHolding("M-/", every)).toEqual([]);
  });

  test("C-2 in the insert state, on a word, the byte 0x1F opens the popup whose keys are C-n, C-p, Tab and C-/ with the form of the session; the byte again closes it", async () => {
    atTheWord();
    expect(popup()).toBeFalsy();
    await editor.handleKey("\x1f");
    expect(popup()).toBeTruthy();
    expect(keysOf().map(([name]) => name)).toEqual(["C-n", "C-p", "Tab", "C-/"]);
    expect(keysOf()[3]![1]).toMatch(/^\(cap-hide \d+\)$/);
    expect(String(ev(editor, "(editor-status)"))).toBe("");
    await editor.handleKey("\x1f");
    expect(popup()).toBeFalsy();
  });

  test("C-2 the table of the keys the levels hold (keymap-all-keys) holds C-/ and does not hold M-/", () => {
    const keys = ev(editor, "(editor/keymaps/keymap-all-keys)") as string[];
    expect(keys.length).toBeGreaterThan(100);
    expect(keys.includes("C-/"), "C-/ in the table").toBe(true);
    expect(keys.includes("M-/"), "M-/ in the table").toBe(false);
  });

  test("C-4 tmaxclient: parseKeySequence(\"<C-/>\") gives the byte 0x1F and parseSingleKey(\"<C-/>\") gives the byte", () => {
    expect(parseKeySequence("<C-/>")).toEqual(["\x1f"]);
    expect(parseKeySequence("i<C-/>")).toEqual(["i", "\x1f"]);
    expect(parseSingleKey("<C-/>")).toBe("\x1f");
  });

  test("C-6 a terminal of the editor sends nothing to its program for the byte: keyToPtyBytes answers null for the name the handler gives it", () => {
    expect(keyToPtyBytes(handlerName("\x1f"), "\x1f")).toBeNull();
  });

  // ── the texts (C-5) ────────────────────────────────────────────────────────────────────────────────────
  test("C-5 the manual of the editor: the table of the insert state has the item C-/ that names completion-at-point and says that Ctrl+_ and Ctrl+7 are the same key; the section Completion at Point says that C-/ opens the popup and closes it, and never that M-/ opens it", () => {
    const manual = linesOf("docs/tmax/tmax.texinfo");
    const insert = section(manual, "@section Insert Mode Key Bindings");
    const at = insert.indexOf("@item C-/");
    expect(at, "the item C-/ in the table of the insert state").toBeGreaterThan(0);
    // the item: its line and what follows it up to the next item or the end of the table
    let end = at + 1;
    while (end < insert.length && !/^@item/.test(insert[end]!) && !/^@end table/.test(insert[end]!)) end++;
    const item = insert.slice(at, end).join("\n");
    expect(item).toContain("@code{completion-at-point}");
    expect(item).toContain("Ctrl+_");
    expect(item).toContain("Ctrl+7");
    expect(insert.some((line) => line.startsWith("@item M-/"))).toBe(false);
    const completion = section(manual, "@section Completion at Point").join("\n").replace(/\s+/g, " ");
    expect(completion).toContain("@kbd{C-/} opens the popup for the symbol before the cursor (@code{completion-at-point}), and pressing @kbd{C-/} again closes it.");
    expect(completion).not.toContain("@kbd{M-/} opens");
  });

  test("C-5 M-/ is named TWICE in the manual of the editor, TWICE in the reference and TWICE in each of their builds: once as the key before, once in the line of an init file that gives it back, the two in one paragraph", () => {
    for (const file of ["docs/tmax/tmax.texinfo", "docs/tmax/tlisp.texinfo", "docs/tmax/tmax.info", "docs/tmax/tlisp.info"]) {
      const text = read(file);
      const at = [...text.matchAll(/M-\//g)].map((match) => match.index!);
      expect(at.length, `${file}: the times M-/ is named`).toBe(2);
      // the two names are close: the sentence that says the key was bound before, and the line of the init file
      const fromFirstToTheEndOfTheInitLine = text.slice(at[0]!, at[1]! + INIT_LINE.length);
      expect(fromFirstToTheEndOfTheInitLine, file).toContain(INIT_LINE);
      expect(at[1]! - at[0]!, file).toBeLessThan(400);
      expect(text.slice(0, at[0]!), `${file}: before the first name`).not.toContain("C-M-/");
    }
  });

  test("C-5 the entry of the command in the reference names C-/ as its key in the insert state and says that Ctrl+_ and Ctrl+7 are the same key", () => {
    const reference = linesOf("docs/tmax/tlisp.texinfo");
    const at = reference.indexOf("@deffn Command completion-at-point");
    expect(at).toBeGreaterThan(0);
    const entry: string[] = [];
    for (const line of reference.slice(at + 1)) {
      if (line.startsWith("@end deffn")) break;
      entry.push(line);
    }
    expect(entry.join("\n")).toContain("@kbd{C-/}");
    expect(entry.join("\n")).toContain("Ctrl+_");
    expect(entry.join("\n")).toContain("Ctrl+7");
  });

  test("C-5 the two built Info files say C-/: the item of the insert state, the sentence of Ctrl+_ and Ctrl+7, the section of the completion, and the entry of the command carry the new text", () => {
    const manual = read("docs/tmax/tmax.info");
    expect(manual).toContain("‘C-/’");
    expect(manual).toContain("Ctrl+_ and Ctrl+7 send the same byte as Ctrl+/, so they");
    expect(manual).toContain("setting of the terminal.  Before it the popup was opened by ‘M-/’, which");
    const reference = read("docs/tmax/tlisp.info");
    expect(reference).toContain("‘C-/’ in the insert state is bound to it (Ctrl+_ and Ctrl+7 send");
    expect(reference).toContain("with ‘(key-bind \"M-/\" \"(completion-at-point)\" \"insert\")’.");
  });

  test("C-5 the module of the completion and the comment of the module that requires it name C-/: the key of the popup, the docstring of cap-hide, the binding; and the two comments of the tests that name the key of the module", () => {
    const module = read("src/tlisp/core/completion/at-point.tlisp");
    expect(module).toContain('(list "C-/" (concat "(cap-hide "');
    expect(module).toContain('(key-bind "C-/" "(completion-at-point)" "insert")');
    const capHide = module.slice(module.indexOf("(defun cap-hide (session)"));
    expect(capHide.slice(0, capHide.indexOf("\n\n"))).toContain("the key C-/ of the popup");
    expect(read("src/tlisp/core/bindings/normal.tlisp")).toContain("the key C-/ in the insert state");
    for (const file of ["test/unit/help-text-424.test.ts", "test/unit/variable-page-425.test.ts"]) {
      expect(read(file), file).toContain("it binds C-/ in the");
      expect(read(file), file).not.toContain("(it binds M-/");
    }
  });
});

// ── through the REAL client ─────────────────────────────────────────────────────────────────────────────────
const COLS = 100, ROWS = 30;
const BAR = "│";
const POPUP_BG = "\x1b[48;2;26;58;106m";
const ACCENT = "\x1b[38;2;240;136;62m";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const onPopup = (cell: { codes: string[] }): boolean => cell.codes.includes(POPUP_BG);
/** The rows of the screen where the popup stands (a bar on its background). */
function popupRows(frame: ScreenFrame): number[] {
  const rows: number[] = [];
  frame.cells.forEach((cells, index) => {
    if (cells.some((cell) => cell.text === BAR && onPopup(cell))) rows.push(index);
  });
  return rows;
}
/** The index within the popup rows of the one selected (its cells hold the accent of the bar), or -1. */
function selectedOf(frame: ScreenFrame): number {
  return popupRows(frame).findIndex((row) => frame.cells[row]!.some((cell) => cell.codes.includes(ACCENT)));
}

describe("#905 — the key through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "key905-home-"));
    vault = mkdtempSync(join(tmpdir(), "key905-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("completion-key-905"), true);
    await server.start();
  }, 60_000);

  afterEach(async () => {
    await tui?.stop(); tui = undefined;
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

  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";
  let evalIn2: (frameId: string, code: string) => Promise<unknown> = async () => "";
  /** The id of the frame of the client (the reader's frame is made before it: the last frame at the end of open). */
  let frameId = "";

  /** Opens a file of TEXT (the word `(buffer-lin` on its first line) and starts the client. The setup proves itself:
   *  the file is on the screen. The trigger is off for the whole row: only the KEY opens the popup. */
  async function open(file: string): Promise<void> {
    // the three files of the rows are on the disk before the client starts (a file that is not there opens a question)
    // the files of Markdown and of text hold a WORD that completes the one the cursor stands on: outside T-Lisp the popup offers the words of the buffer
    for (const name of [file, "key.md", "key.txt"]) writeFileSync(join(vault!, name), name === "key.tlisp" ? "(buffer-lin 0)\n" : "(buffer-lin 0)\nlinx\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    evalIn = async (code: string): Promise<unknown> => plain(await send("eval", { code }));
    evalIn2 = async (frame: string, code: string): Promise<unknown> => plain(await send("eval", { code, frameId: frame }));
    await evalIn(`(find-file ${q(join(vault!, file))})`);
    await evalIn("(completion-at-point-trigger-set nil)");
    tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(buffer-lin 0)"), "the file on the screen", tui.mark(), 40_000);
    // The client attaches its key listener AFTER it draws its first frame: a key written in the milliseconds
    // between is dropped. `l` moves the cursor one cell right and is read on the mode line (`L1 C2`), as the
    // helper's takeKeys does; the cursor needs not come back by a key here (every row moves it through the
    // socket). The helper's wait for the return was the one red of this file in the full suite of the landing:
    // a setup wait of ten seconds under the load of the suite.
    let took = false;
    for (let attempt = 0; attempt < 20 && !took; attempt++) {
      const mark = tui.mark();
      tui.write("l");
      took = await tui.waitForFrame((f) => f.text.includes("L1 C2"), "the cursor one cell right", mark, 1_500).then(() => true, () => false);
    }
    if (!took) throw new Error("the client of the test never took a key");
    frameId = [...(server as unknown as { frames: Map<string, { id: string }> }).frames.values()].at(-1)!.id;
  }
  const firstLine = async (): Promise<string> => String(await evalIn("(buffer-line 0)"));
  /** The name of a state on the mode line of the client. */
  const MODE_LINE_OF: Record<string, string> = { normal: "--NORMAL--", insert: "--INSERT--", visual: "--VISUAL--", command: "--COMMAND--", mx: "--M-X--" };
  /** Polls until PREDICATE holds; throws past MS with WHAT (a wait on a state read, never a fixed sleep: a fixed
   *  sleep is red in a full suite under a load and green alone). */
  const until = async (predicate: () => boolean | Promise<boolean>, what: string, ms: number): Promise<void> => {
    const start = Date.now();
    while (!(await predicate())) {
      if (Date.now() - start > ms) throw new Error(`timed out waiting for ${what}`);
      await sleep(25);
    }
  };
  /** The editor in the frame of the client: the STATE asked, on the first line at the end of the word; the status
   *  line cleared. It returns when the client's screen shows the mode line of the state (the frame of the client
   *  holds the state a key will be read in). */
  const inState = async (state: string): Promise<void> => {
    await evalIn2(frameId, `(progn (editor-set-mode "normal") (cursor-move 0 11) (editor-set-status "") (editor-set-mode ${q(state)}))`);
    await until(() => tui!.frame().text.includes(MODE_LINE_OF[state]!), `the mode line of the ${state} state on the client's screen`, 20_000);
  };
  /** Writes BYTES to the client and returns when the client took them (it writes a frame after each key it takes). */
  const press = async (bytes: string): Promise<void> => {
    const mark = tui!.mark();
    tui!.write(bytes);
    await until(() => tui!.outputSince(mark).length > 0, "the client's frame after the key", 20_000);
    await sleep(150);
  };
  const status = async (): Promise<string> => String(await evalIn("(editor-status)"));
  /** Waits until the status line says something (a state that reports an unbound key). */
  const saidSomething = (): Promise<string> => {
    let read = "";
    return until(async () => (read = await status()) !== "", "a word on the status line", 20_000).then(() => read);
  };

  test("C-3 in the insert state the byte 0x1F opens the popup on the word before the cursor with its first row selected, and the byte again closes it", { timeout: 90_000 }, async () => {
    await open("key.tlisp");
    await inState("insert");
    expect(popupRows(tui!.frame())).toEqual([]);
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupRows(f).length > 0, "the popup open", tui!.mark(), 15_000);
    expect(selectedOf(tui!.frame())).toBe(0);
    expect(tui!.frame().text).toContain("buffer-line");
    expect(await evalIn("(editor-mode)")).toBe("insert");
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupRows(f).length === 0, "the popup closed", tui!.mark(), 15_000);
    expect(await evalIn("(popup-at-point-open-p)")).toBe(null);
    expect(await firstLine()).toBe("(buffer-lin 0)");
  });

  test("C-3 the byte 0x1F opens the popup in a buffer of each major mode probed: lisp, markdown, text and lisp-interaction", { timeout: 120_000 }, async () => {
    await open("key.tlisp");
    const modes: string[] = [];
    for (const file of ["key.tlisp", "key.md", "key.txt", "*scratch*"]) {
      if (file === "*scratch*") await evalIn(`(progn (switch-to-buffer "*scratch*") (buffer-replace-range 0 0 0 99 ${q("(buffer-lin 0)")}))`);
      else await evalIn(`(find-file ${q(join(vault!, file))})`);
      modes.push(String(await evalIn("(major-mode-get)")));
      await inState("insert");
      tui!.write("\x1f");
      await tui!.waitForFrame((f) => popupRows(f).length > 0, `the popup open in ${file}`, tui!.mark(), 15_000);
      expect(await evalIn("(popup-at-point-open-p)")).toBe("t");
      expect(await firstLine()).toBe("(buffer-lin 0)");
      tui!.write("\x1f");
      await tui!.waitForFrame((f) => popupRows(f).length === 0, `the popup closed in ${file}`, tui!.mark(), 15_000);
    }
    expect(modes).toEqual(["lisp", "markdown", "text", "lisp-interaction"]);
  });

  test("C-3 ESC then / delivered as ONE key in the insert state opens no popup, changes no character of the line and says Unbound key: M-/ on the status line", { timeout: 90_000 }, async () => {
    await open("key.tlisp");
    await inState("insert");
    await press("\x1b/");
    expect(await saidSomething()).toBe("Unbound key: M-/");
    expect(popupRows(tui!.frame())).toEqual([]);
    expect(await evalIn("(popup-at-point-open-p)")).toBe(null);
    expect(await firstLine()).toBe("(buffer-lin 0)");
    expect(await evalIn("(editor-mode)")).toBe("insert");
  });

  test("C-6 the byte 0x1F in the normal, visual, command and mx states leaves the first line as it was and the state as it was, and names itself where the state reports an unbound key: Unbound key: C-/ in the normal state, Unbound key in visual mode: C-/ in the visual state, Unbound key in command mode: C-/ in the command state; the mx state says nothing", { timeout: 120_000 }, async () => {
    await open("key.tlisp");
    const said: Record<string, string> = {};
    for (const state of ["normal", "visual", "command", "mx"]) {
      await inState(state);
      await press("\x1f");
      // the mx state says nothing on the status line for the byte: its word is read once the client took the key
      said[state] = state === "mx" ? await status() : await saidSomething();
      expect(await evalIn("(editor-mode)"), state).toBe(state);
      expect(await firstLine(), state).toBe("(buffer-lin 0)");
      expect(await evalIn("(popup-at-point-open-p)"), state).toBe(null);
    }
    expect(said["visual"]).toBe("Unbound key in visual mode: C-/");
    expect(said["command"]).toBe("Unbound key in command mode: C-/");
    expect(said["normal"]).toBe("Unbound key: C-/");
    expect(said["mx"]).toBe("");
  });
});
