import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, realpathSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #839, piece 3, item 5 — a long value printed over several lines, through the REAL client: the daemon of the test's own
 * process on a private socket, the real terminal client in a pseudo-terminal of 100 columns, a private HOME made BEFORE
 * the editor. (a) A value wider than the window on the rows of the screen (C-12 a); (b) `C-l` after it (C-12 b); (c)
 * what the workspace saves and what a NEW daemon brings back (C-12 c); (d) the switch turned by its command (C-12 d).
 * The rows in the editor of the process are in `repl-long-value-839.test.ts`.
 */

const COLS = 100, ROWS = 30;
const NL = String.fromCharCode(10);
const nums = (from: number, to: number): string => Array.from({ length: to - from + 1 }, (_, i) => from + i).join(" ");
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "rlv839c-home-";
const PRIVATE_VAULT = "rlv839c-vault-";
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

describe("#839 piece 3, item 5 — a long value printed over several lines in the REPL, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";
  let session: number;

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    session = 1;
    server = new TmaxServer(testSocketPath("repl-long-value-839"), true);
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

  /** A file is open, the client is up, and the REPL is opened by its keys. The setup proves itself: the prompt is on the screen, the buffer is the one of the REPL and its major mode is the one of the REPL. */
  async function openRepl(): Promise<void> {
    writeFileSync(join(vault!, "a.tlisp"), "(+ 1 2)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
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
    tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(+ 1 2)"), "the file on the screen", tui.mark(), 40_000);
    await sleep(800); // the client attaches its listener of keys after its first frame: a key written before is lost (the first row of the file lost ` ez` there)
    tui.write(" ez");
    await tui.waitForFrame((f) => f.text.includes("TLISP> "), "the prompt of the REPL", tui.mark(), 20_000);
    expect([await evalIn("(buffer-current)"), await evalIn("(major-mode-get)")]).toEqual(["*tlisp-repl*", "tlisp-repl-mode"]);
  }
  /** Session 2: the daemon of session 1 ends (its workspace is saved at its end), a NEW daemon answers on another socket and a NEW client opens the REPL by its keys. */
  async function secondSession(): Promise<void> {
    await tui!.stop(); tui = undefined;
    await (server as unknown as { shutdown: () => Promise<void> }).shutdown();
    session = 2;
    server = new TmaxServer(testSocketPath("repl-long-value-839-s2"), true);
    await server.start();
    await openRepl();
  }
  const lastLine = async (): Promise<string> => String(await evalIn("(buffer-line (- (buffer-line-count) 1))"));
  const lineCount = async (): Promise<number> => Number(await evalIn("(buffer-line-count)"));
  const type = (text: string): void => { tui!.write(text); };
  const waitLastLine = async (text: string): Promise<void> => {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if ((await lastLine()) === text) return;
      await sleep(30);
    }
    throw new Error(`the last line of the buffer is not ${JSON.stringify(text)} after 15 s: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };
  /** Types FORM at an empty prompt and evaluates it: the wait for the n-th line of the buffer to be a prompt. */
  const evaluate = async (form: string, bufferLinesAfter: number): Promise<void> => {
    expect(await lastLine()).toBe("TLISP> "); // the row proves its own setup: the prompt is empty
    type(form);
    await sleep(150);
    tui!.write("\r");
    await tui!.waitForFrame(() => true, "Enter taken", tui!.mark(), 15_000);
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if ((await lineCount()) === bufferLinesAfter && (await lastLine()).startsWith("TLISP> ")) return;
      await sleep(30);
    }
    throw new Error(`after Enter the buffer has not ${bufferLinesAfter} lines with a prompt on the last: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };

  /** Ctrl-L in the terminal (the byte a terminal sends), then the frame the key made. */
  const pressClear = async (): Promise<void> => {
    tui!.write("\x0c");
    await tui!.waitForFrame(() => true, "C-l taken", tui!.mark(), 15_000);
    await sleep(400);
  };
  /** The rows of the text of the screen, without the gutter: what stands right of its bar. */
  const textRows = (): string[] => screenRows(tui!.frame()).slice(0, ROWS).map((row) => row.slice(row.indexOf("│") + 1));
  /** The command of the toggle, by the socket. */
  const toggle = async (): Promise<void> => { await evalIn("(editor/commands/tlisp-repl/tlisp-repl-pretty-print-toggle)"); };
  const LONG = `(list ${nums(1000, 1039)})`;
  /** What the value of LONG is on the screen of 100 columns: 93 cells of text after the marker, eighteen numbers of four digits on a line. */
  const BROKEN = [`=> (${nums(1000, 1017)}`, `    ${nums(1018, 1035)}`, `    ${nums(1036, 1039)})`]; // four cells in: the margin of the marker and the indentation of the value

  test("C-12 a a list whose line has 204 cells is written over three rows of the screen, each element under the first character of the value; the new prompt is on the row after them, the cursor of the terminal at its end, the insert state", async () => {
    await openRepl();
    expect(await evalIn("(window-text-width)")).toBe(96); // the row proves its own setup: 100 columns less the gutter
    await evaluate(LONG, 5);
    expect((String(await evalIn("(buffer-text)")).split(NL)).slice(1, 4)).toEqual(BROKEN);
    await tui!.waitForFrame((f) => f.text.includes("L5 C8") && f.text.includes("--INSERT--"), "the mode line after the long value", tui!.mark(), 15_000);
    const rows = textRows();
    const inputRow = ("TLISP> " + LONG).slice(0, 96); // the row of the input is cut at the edge of the window, as every long line is
    expect([rows.slice(0, 5), tui!.cursor()]).toEqual([[inputRow, ...BROKEN, "TLISP>"], { row: 5, col: 12 }]);
    for (const row of BROKEN) expect(row.length).toBeLessThanOrEqual(96);
  }, 120_000);

  test("C-12 b C-l typed in the terminal removes the lines of the value with the rest of the transcript", async () => {
    await openRepl();
    await evaluate(LONG, 5);
    await pressClear();
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline && (await lineCount()) !== 1) await sleep(30);
    expect([await lineCount(), await evalIn("(buffer-text)"), textRows()[0]]).toEqual([1, "TLISP> ", "TLISP>"]);
  }, 120_000);

  test("C-12 c the workspace holds the lines of the value; in a NEW daemon and a NEW client the buffer comes back with them, its prompt protected, and an input typed by keys prints under them", async () => {
    await openRepl();
    await evaluate(LONG, 5);
    await evaluate("(+ 3 4)", 7);
    expect(await evalIn("(buffer-modified-p)")).toBe(false); // a print leaves the buffer as it was
    await evalIn("(workspace-save)");
    await sleep(1000);
    const saved = JSON.parse(readFileSync(join(home!, ".config", "tmax", "workspaces", "default.json"), "utf8")) as { buffers: { name?: string; content?: string; modified?: boolean; fixedLines?: number; fixedPrefixColumns?: number }[] };
    const entry = saved.buffers.find((one) => one.name === "*tlisp-repl*");
    expect(entry === undefined ? "no entry" : [entry.content, entry.modified, entry.fixedLines, entry.fixedPrefixColumns]).toEqual([["TLISP> " + LONG, ...BROKEN, "TLISP> (+ 3 4)", "=> 7", "TLISP> "].join(NL), false, 6, 7]);
    const before = await evalIn("(buffer-text)");
    await secondSession();
    expect([await evalIn("(buffer-text)"), await evalIn("(buffer-fixed-lines)")]).toEqual([before, 6]);
    // the prompt is PROTECTED in the new session: an insert at its start is refused
    const atStart = String(await evalIn('(condition-case nil (progn (buffer-insert-at-position 0 0 "X") "WENT IN") (error (the-message) (concat "REFUSED: " the-message)))'));
    expect([atStart, await evalIn("(buffer-text)")]).toEqual([expect.stringMatching(/^REFUSED: /), before]);
    await evaluate("(+ 5 6)", 9);
    expect((String(await evalIn("(buffer-text)")).split(NL)).slice(-3)).toEqual(["TLISP> (+ 5 6)", "=> 11", "TLISP> "]);
    expect(session).toBe(2);
  }, 180_000);

  test("C-12 d after the command that turns the switch, the next long value is on one line and its row is cut at the edge of the window, as before the piece; turned again, it is broken", async () => {
    await openRepl();
    await toggle();
    expect(await evalIn("editor/commands/tlisp-repl/tlisp-repl-pretty-print")).toBe(false); // the row proves its own setup: the switch is off
    await evaluate(LONG, 3);
    expect(await evalIn("(buffer-line-count)")).toBe(3);
    await tui!.waitForFrame((f) => f.text.includes("L3 C8"), "the mode line of the value on one line", tui!.mark(), 15_000);
    const cut = textRows();
    expect([cut[1]!.length, cut[1], cut[2]]).toEqual([96, `=> (${nums(1000, 1017)} 10`, "TLISP>"]); // the row of the value is cut at the edge of the window, the row of the prompt is trimmed of its blanks
    expect(String(await evalIn("(buffer-line 1)")).length).toBe(204); // and the line of the buffer is whole
    await toggle();
    await evaluate(LONG, 7);
    expect((String(await evalIn("(buffer-text)")).split(NL)).slice(-5, -1)).toEqual(["TLISP> " + LONG, ...BROKEN]);
  }, 120_000);
});
