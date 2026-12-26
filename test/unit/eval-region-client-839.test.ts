import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #839, piece 3, item 7 — evaluate a region (`eval-region`, on `Z` in the visual state), and load a file that is not open
 * (`load-file`, on `SPC l f`), through the REAL client: the daemon of the test's own process on a private socket, the real
 * terminal client in a pseudo-terminal of 100 columns and 30 rows, a private HOME made BEFORE the editor. `Z` typed in a
 * selection of a buffer of T-Lisp and of a buffer of `markdown` (C-6); `SPC l f` with its prompt, and `(load …)` typed at the
 * prompt of the REPL (C-11). The rows in the editor of the process are in `eval-region-839.test.ts`.
 */

const COLS = 100, ROWS = 30;
const NL = String.fromCharCode(10);
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").replace(/\x1b\][^\x07]*\x07/g, "").trimEnd());
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "er839c-home-";
const PRIVATE_VAULT = "er839c-vault-";
const REPL = "*tlisp-repl*";
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}
/** A file a person is writing: a defun, two forms, then a line that holds a form and one that fails (two blanks before the parenthesis). */
const FILE = ["(defun zz-client-839 ()", "  (when t (+ 40 2)))", "(+ 40 2) (* 2 5)", "(+ 1 1)", "(+ 2 2)", "  (+ 1 1) ; and a comment", "  (undefined-name-839)", ""].join(NL);
const NOTES = ["# Title", "", "(+ 40 2)", "", "Some text.", ""].join(NL);
const LOADED = ["(defvar zz-loaded-839 1)", "(defun zz-from-load-839 () (+ 40 2))", ""].join(NL);
const BAD = ["(defvar zz-bad-839 1)", "(undefined-name-839)", ""].join(NL);

describe("#839 piece 3, item 7 — through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("eval-region-839"), true);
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
      if (envBefore.shell === undefined) delete process.env.SHELL; else process.env.SHELL = envBefore.shell;
      removePrivate(home, PRIVATE_HOME);
      removePrivate(vault, PRIVATE_VAULT);
      home = undefined;
      vault = undefined;
    }
  });

  /** The files of the rows are in the vault; the file NAME is open and the client is up in the normal state. The setup proves itself. */
  async function openFile(name: string, content: string, mode: string): Promise<string> {
    const path = join(vault!, name);
    writeFileSync(path, content);
    writeFileSync(join(vault!, "loaded.tlisp"), LOADED);
    writeFileSync(join(vault!, "bad.tlisp"), BAD);
    const socket = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(socket);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    /** What the eval of the daemon answers, as plain values: a list is a plain array on the wire, a hashmap a plain object. */
    const plain = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(plain);
      if (value instanceof Map) return Object.fromEntries([...value.entries()].map(([k, x]) => [k, plain(x)]));
      const v = value as { type?: string; value?: unknown } | null;
      if (!v || typeof v !== "object") return value;
      if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
      if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
      return v.value;
    };
    evalIn = async (code: string): Promise<unknown> => plain(await send("eval", { code }));
    await evalIn(`(find-file "${path}")`);
    tui = startTuiInPty(socket, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes(content.split(NL)[0]!), "the file on the screen", tui!.mark(), 40_000);
    await sleep(800); // the client attaches its listener of keys after its first frame: a key written before is lost
    expect([await evalIn("(buffer-current)"), await evalIn("(major-mode-get)")]).toEqual([path, mode]); // the row proves its own setup
    return path;
  }
  /** The buffer, the cursor, the selection and the state, read by a form that switches no buffer (nothing is typed after a switch). */
  const where = async (): Promise<unknown> => evalIn("(list (editor-mode) (buffer-current) (cursor-line) (cursor-column) (visual-get-selection))");
  const status = async (): Promise<unknown> => evalIn("(editor-status)");
  const theRows = (): string[] => screenRows(tui!.frame());
  /** Waits for the message line (the row above the mode line, the last row of the screen) to hold TEXT; answers the rows then. */
  const waitStatus = async (text: string): Promise<string[]> => {
    await tui!.waitForFrame((f) => screenRows(f).at(-2)?.includes(text) === true, `the message line with ${JSON.stringify(text)}`, tui!.mark(), 20_000);
    await sleep(250);
    return theRows();
  };
  const type = async (keys: string, ms = 400): Promise<void> => { tui!.write(keys); await sleep(ms); };
  /**
   * Waits for the prompt of the file to be open on the screen: the state M-x in the mode line, and the NAME of the folder of the files of the row
   * among the rows (the input of the prompt begins with the folder of the current buffer: the name of the folder is read, for under a long temp
   * folder the beginning of the path is scrolled out of the row, and the daemon names the same folder by its real path). The TEXT of the prompt is
   * on the screen only when the folder is short enough for the row: under a long temp folder (the full unit suite: 125 bytes) the input scrolls
   * it out of the row (the chain i7l2: two rows red by that, green alone; seen red alone too under `LONG_TMP=1`,
   * `p3i7-long-tmp-red-before-1.log`).
   */
  const waitFilePrompt = async (): Promise<void> => {
    const vaultName = vault!.split("/").pop()!;
    await tui!.waitForFrame((f) => f.text.includes("--M-X--") && screenRows(f).some((row) => row.includes(vaultName)), "the prompt of the file", tui!.mark(), 20_000);
    expect(await evalIn("(editor-mode)")).toBe("mx"); // the row proves its own setup: the prompt of the file is the state M-x
  };

  test("C-6 (a) v j j $ then Z in a buffer of T-Lisp: the status line says the value of the last form, the selection is the same three lines, the editor stays in the visual state", async () => {
    const path = (await openFile("a.tlisp", FILE, "lisp"))!;
    await type("2j");
    await type("v", 300);
    await type("jj", 300);
    await type("$", 300); // the third line to its end: the selection is three whole lines
    expect(await where()).toEqual(["visual", path, 4, 6, [2, 0, 4, 6, "char"]]); // the row proves its own setup: three lines
    await type("Z", 700);
    const rows = await waitStatus("=> 4");
    expect(rows.at(-2)).toContain("=> 4"); // (+ 40 2) (* 2 5), (+ 1 1), (+ 2 2): the value of the last
    expect(await status()).toBe("=> 4");
    expect(await where()).toEqual(["visual", path, 4, 6, [2, 0, 4, 6, "char"]]);
  }, 110_000);

  test("C-6 (b) V j then Z on a form that fails: the status line says the error and the place in the buffer", async () => {
    const path = (await openFile("a.tlisp", FILE, "lisp"))!;
    await type("5j");
    await type("Vj", 300);
    expect(await where()).toEqual(["visual", path, 6, 0, [5, 0, 6, 0, "line"]]); // the row proves its own setup
    await type("Z", 700);
    await waitStatus("eval-region: Undefined symbol");
    expect(await status()).toBe(`eval-region: Undefined symbol: undefined-name-839 at ${path}:7:4`);
    expect(await where()).toEqual(["visual", path, 6, 0, [5, 0, 6, 0, "line"]]);
  }, 110_000);

  test("C-6 (c) in a buffer of markdown, 2j v then seven times l, and Z: the selection holds the one form of its line, and the value is said", async () => {
    const path = (await openFile("notes.md", NOTES, "markdown"))!;
    await type("2j");
    await type("v", 300);
    await type("lllllll", 350); // (+ 40 2) has eight columns
    expect(await where()).toEqual(["visual", path, 2, 7, [2, 0, 2, 7, "char"]]); // the row proves its own setup
    await type("Z", 700);
    expect(await status()).toBe("=> 42");
    expect(await where()).toEqual(["visual", path, 2, 7, [2, 0, 2, 7, "char"]]);
  }, 110_000);

  test("C-11 (a) SPC l f in the normal state: the prompt is on the screen; a relative path and Enter load the file, no buffer of it is opened", async () => {
    await openFile("a.tlisp", FILE, "lisp");
    const loaded = join(vault!, "loaded.tlisp"); // a path typed is made absolute against the folder of the current buffer, as the buffer holds it
    expect(await evalIn("(if (fboundp 'zz-from-load-839) 1 0)")).toBe(0); // the row proves its own setup: nothing is loaded before
    await type(" lf", 700);
    await waitFilePrompt();
    const buffersBefore = await evalIn("(buffer-list)");
    await type("loaded.tlisp", 300);
    await type("\r", 900);
    await waitStatus("load-file: ");
    expect(await status()).toBe(`load-file: ${loaded} loaded`);
    expect(await evalIn("(zz-from-load-839)")).toBe(42);
    expect(await evalIn("(buffer-list)")).toEqual(buffersBefore); // no buffer of the file is opened
  }, 110_000);

  test("C-11 (b) in the buffer of the REPL, in the normal state, SPC l f asks for the file and loads it; (c) at the prompt, (load …) of a file that fails says the file, the line and the column", async () => {
    const bad = join(vault!, "bad.tlisp");
    await openFile("a.tlisp", FILE, "lisp");
    // the folder of the buffer of the REPL is the folder of the process, as it really is
    const loaded = realpathSync(join(vault!, "loaded.tlisp"));

    await type(" ez", 700); // SPC e z: the buffer of the REPL, at its prompt
    await tui!.waitForFrame((f) => f.text.includes("TLISP> "), "the prompt of the REPL", tui!.mark(), 20_000);
    await sleep(600);
    expect([await evalIn("(buffer-current)"), await evalIn("(editor-mode)")]).toEqual([REPL, "insert"]); // the row proves its own setup
    await type("\x1b", 700); // Escape: the normal state of the buffer of the REPL
    expect(await evalIn("(editor-mode)")).toBe("normal"); // the row proves its own setup
    const buffersBefore = await evalIn("(buffer-list)");
    await type(" lf", 700);
    await waitFilePrompt();
    await type("loaded.tlisp", 300);
    await type("\r", 900);
    await waitStatus("load-file: ");
    expect(await status()).toBe(`load-file: ${loaded} loaded`);
    expect([await evalIn("(zz-from-load-839)"), await evalIn("(buffer-list)"), await evalIn("(buffer-current)")]).toEqual([42, buffersBefore, REPL]);
    // the buffer of the REPL is SHOWN again: its prompt is on the screen and the prompt of the file is gone
    // the frame is read as it stands (the screen was already drawn again when the status line came): no new frame may come
    const shown = tui!.frame().text; // the prompt keeps its space in the text of the frame (the rows are trimmed)
    expect([shown.includes("TLISP> "), shown.includes("Load file: ")]).toEqual([true, false]);
    // (c) at the prompt of the REPL: a file that fails on its second line, asked by its name in the folder of the process
    await type("A", 700); // the prompt again, at its end
    expect(await evalIn("(editor-mode)")).toBe("insert"); // the row proves its own setup
    await type(`(load "bad.tlisp")`, 500);
    await type("\r", 1200);
    await tui!.waitForFrame((f) => screenRows(f).some((row) => row.includes("Undefined symbol")), "the error in the transcript", tui!.mark(), 20_000);
    // read at the END of the row: the reading switches the buffer that is current and puts it back
    const text = String(await evalIn(`(progn (buffer-switch "${REPL}") (buffer-text))`));
    const lines = text.split(NL);
    // the place names the path of the file: its absolute path (the folder of the process is the vault, as it really is)
    expect(lines.slice(-4)).toEqual([`TLISP> (load "bad.tlisp")`, "Error: Undefined symbol: undefined-name-839", `   at ${realpathSync(bad)}:2:2`, "TLISP> "]);
  }, 110_000);
});
