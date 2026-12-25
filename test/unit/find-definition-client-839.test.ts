import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #839, piece 3, item 6 — going to the definition of a name at point, and what a macro call becomes, through the REAL client:
 * the daemon of the test's own process on a private socket, the real terminal client in a pseudo-terminal of 100 columns and
 * 30 rows, a private HOME made BEFORE the editor. `M-.` is typed as the two bytes the terminal sends, `ESC` and `.` (C-9 a, b, c);
 * `SPC l m` shows the expansion in the buffer `*Macroexpand*` (C-9 d); the door in a daemon: a buffer that keeps a change not
 * saved is shown as it is (C-4). The rows in the editor of the process are in `find-definition-839.test.ts`.
 */

const COLS = 100, ROWS = 30;
const NL = String.fromCharCode(10);
const REPO = join(import.meta.dir, "../..");
const DESCRIBE = join(REPO, "src/tlisp/core/commands/describe.tlisp");
const HELP_FOLLOW = readFileSync(DESCRIBE, "utf8").split(NL).findIndex((line) => line.startsWith("(defun help-follow ("));
const MACROEXPAND = "*Macroexpand*";
const META_DOT = "\x1b.";
const PUSH_LINE = "(let ((#:G 1)) (if (null lst) (set! lst (list #:G)) (set! lst (cons #:G lst))) lst)";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const gensyms = (text: string): string => text.replace(/#:G\d+/g, "#:G");
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").replace(/\x1b\][^\x07]*\x07/g, "").trimEnd());
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "fd839c-home-";
const PRIVATE_VAULT = "fd839c-vault-";
/**
 * Removes a private folder this file made — after READING its operand (docs/learnings.md: a removal never runs
 * on a path that was computed). The operand must be a folder under the temp folder of the run whose name begins
 * with PREFIX and goes on after it; anything else is kept and said, never removed. Both paths are compared as
 * the folders they name (`/tmp` and `/private/tmp` are one on macOS).
 */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}
/** A file a person is writing: a call of a function of a module on its second line, a call of a macro on its third. */
const FILE = ["(defun zz-client-839 ()", "  (when t (help-follow)))", "(push 1 lst)", ""].join(NL);

describe("#839 piece 3, item 6 — through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";
  let socket: string | undefined;

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("find-def-839"), true);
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

  /** The file of the rows is open and the client is up in the normal state. The setup proves itself: the file is on the screen. */
  async function openFile(): Promise<void> {
    writeFileSync(join(vault!, "a.tlisp"), FILE);
    socket = (server as unknown as { socketPath: string }).socketPath;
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
    await evalIn(`(find-file "${join(vault!, "a.tlisp")}")`);
    tui = startTuiInPty(socket, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(defun zz-client-839 ()"), "the file on the screen", tui!.mark(), 40_000);
    await sleep(800); // the client attaches its listener of keys after its first frame: a key written before is lost
    expect([await evalIn("(buffer-current)"), await evalIn("(major-mode-get)")]).toEqual([join(vault!, "a.tlisp"), "lisp"]);
  }
  /** The REPL is opened by its keys from the buffer shown; the cursor is at the end of the prompt, in the insert state. */
  async function openRepl(): Promise<void> {
    tui!.write(" ez");
    await tui!.waitForFrame((f) => f.text.includes("TLISP> "), "the prompt of the REPL", tui!.mark(), 20_000);
    await sleep(500);
    expect([await evalIn("(buffer-current)"), await evalIn("(editor-mode)")]).toEqual(["*tlisp-repl*", "insert"]);
  }
  const where = async (): Promise<unknown> => evalIn("(list (buffer-current) (cursor-line) (cursor-column) (viewport-top-get) (editor-mode))");
  const theRows = (): string[] => screenRows(tui!.frame());
  /** Waits for a row of the screen to hold TEXT; answers the rows then. */
  const waitRow = async (text: string): Promise<string[]> => {
    await tui!.waitForFrame((f) => screenRows(f).some((row) => row.includes(text)), `a row with ${JSON.stringify(text)}`, tui!.mark(), 20_000);
    await sleep(200);
    return theRows();
  };
  /** CODE read with the buffer of the REPL current; the buffer that was current is current again after the reading. */
  const inRepl = async (code: string): Promise<unknown> => {
    const back = String(await evalIn("(buffer-current)"));
    const answer = await evalIn(`(progn (buffer-switch "*tlisp-repl*") ${code})`);
    await evalIn(`(buffer-switch ${JSON.stringify(back)})`);
    return answer;
  };

  test("C-9 (a) M-. typed in the terminal in a buffer of T-Lisp: the file of the module is the buffer shown, the normal state, the cursor on the line of the form and that line the first row of the window", async () => {
    await openFile();
    expect(await evalIn("(cursor-line)")).toBe(0);
    tui!.write("j14l"); // the second line, the cursor inside help-follow
    await sleep(300);
    expect(await evalIn("(list (cursor-line) (cursor-column) (major-mode-get) (editor-mode))")).toEqual([1, 14, "lisp", "normal"]); // the row proves its own setup
    tui!.write(META_DOT);
    const rows = await waitRow("(defun help-follow ()");
    expect([await where(), HELP_FOLLOW]).toEqual([[DESCRIBE, HELP_FOLLOW, 0, HELP_FOLLOW, "normal"], HELP_FOLLOW]);
    expect(rows.filter((row) => row.includes("(defun help-follow ()")).length).toBe(1);
    // the row of the definition is the first row of the text, under the gutter: no row of the text stands above it
    const at = rows.findIndex((row) => row.includes("(defun help-follow ()"));
    const numbered = rows.findIndex((row) => /^\s*\d+/.test(row));
    expect(at - numbered).toBe(0);
  }, 60_000);

  test("C-9 (b) in the REPL, at the prompt, a name typed by keys and M-.: the file opens in the normal state, the draft stays at the prompt, and SPC e z shows the prompt again with the cursor at its end", async () => {
    await openFile();
    await openRepl();
    tui!.write("help-follow");
    await tui!.waitForFrame((f) => f.text.includes("TLISP> help-follow"), "the name typed at the prompt", tui!.mark(), 20_000);
    await sleep(300);
    tui!.write(META_DOT);
    await waitRow("(defun help-follow ()");
    expect(await where()).toEqual([DESCRIBE, HELP_FOLLOW, 0, HELP_FOLLOW, "normal"]);
    expect(await inRepl("(buffer-line (- (buffer-line-count) 1))")).toBe("TLISP> help-follow");
    tui!.write(" ez");
    await waitRow("TLISP> help-follow");
    expect([await where(), await evalIn("(list (cursor-line) (cursor-column))")]).toEqual([["*tlisp-repl*", 0, "TLISP> help-follow".length, 0, "insert"], [0, "TLISP> help-follow".length]]);
  }, 60_000);

  test("C-9 (c) in the REPL after Escape, in the normal state: M-. is bound to nothing, and the buffer and the cursor stay", async () => {
    await openFile();
    await openRepl();
    tui!.write("help-follow");
    await tui!.waitForFrame((f) => f.text.includes("TLISP> help-follow"), "the name typed at the prompt", tui!.mark(), 20_000);
    await sleep(300);
    tui!.write("\x1b"); // Escape: the normal state, the cursor right after the name
    await sleep(300);
    expect(await evalIn("(list (editor-mode) (cursor-line) (cursor-column))")).toEqual(["normal", 0, "TLISP> help-follow".length]); // the row proves its own setup
    tui!.write(META_DOT);
    await sleep(700);
    expect([await where(), await evalIn("(editor-status)")]).toEqual([["*tlisp-repl*", 0, "TLISP> help-follow".length, 0, "normal"], "Unbound key: M-."]);
  }, 60_000);

  test("C-9 (d) SPC l m with the cursor in a call of push: the buffer *Macroexpand* is shown, read-only (a key says so and changes nothing), in the major mode lisp; the status row says the step", async () => {
    await openFile();
    tui!.write("jj4l"); // the third line, the cursor inside push
    await sleep(300);
    expect(await evalIn("(list (cursor-line) (cursor-column) (editor-mode))")).toEqual([2, 4, "normal"]); // the row proves its own setup
    tui!.write(" lm");
    const rows = await waitRow("(let ((#:G");
    expect([await evalIn("(list (buffer-current) (major-mode-get) (buffer-read-only-p) (editor-mode) (cursor-line) (cursor-column))")]).toEqual([[MACROEXPAND, "lisp", true, "normal", 0, 0]]);
    expect(gensyms(rows.join("\n"))).toContain(gensyms(PUSH_LINE));
    // the status line is the row above the mode line (the last row)
    expect(gensyms(rows.at(-2) ?? "")).toContain("(let ((#:G 1))");
    tui!.write("x");
    await tui!.waitForFrame((f) => screenRows(f).some((row) => row.includes("Buffer is read-only")), "the note of the read-only buffer", tui!.mark(), 20_000);
    expect([gensyms(String(await evalIn("(buffer-text)"))), await evalIn("(buffer-read-only-p)")]).toEqual([PUSH_LINE, true]);
  }, 60_000);

  test("C-4 in a daemon: a buffer that holds the file of the definition and keeps a change not saved is shown as it is, with nothing said; the cursor is on the line of the text that was loaded", async () => {
    await openFile();
    await evalIn(`(progn (find-file-open "${DESCRIBE}") (cursor-move 0 0) (buffer-insert ";; A CHANGE NOT SAVED\\n") (buffer-switch "${join(vault!, "a.tlisp")}") (editor-set-mode "normal") (cursor-move 1 14) (editor-set-status "BEFORE-839"))`);
    await sleep(300);
    tui!.write(META_DOT);
    const rows = await waitRow("(defun help-follow ()");
    expect([await where(), await evalIn("(list (buffer-line 0) (editor-status))")]).toEqual([[DESCRIBE, HELP_FOLLOW, 0, HELP_FOLLOW, "normal"], [";; A CHANGE NOT SAVED", "BEFORE-839"]]);
    expect(rows.some((row) => row.includes(";; A CHANGE NOT SAVED"))).toBe(false); // the line of the form is the first row: the change is above the window
    expect(await evalIn(`(buffer-line ${HELP_FOLLOW + 1})`)).toBe("(defun help-follow ()"); // the form is one line lower in the buffer than in the text that was loaded
  }, 60_000);
});
