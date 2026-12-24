import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, realpathSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #839, piece 3, item 4 — a command that clears the REPL, through the REAL client: the daemon of the test's own
 * process on a private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the editor.
 * (a) A transcript longer than the window and `C-l` typed in the terminal (C-10 a); (b) with the popup of the
 * completion open (C-10 b); (c) what the workspace saves after a clear and what a NEW daemon brings back (C-10 c).
 * The rows in the editor of the process are in `repl-clear-839.test.ts`.
 */

const COLS = 100, ROWS = 30;
const POPUP_BG = "\x1b[48;2;26;58;106m";
const NL = String.fromCharCode(10);
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());
const popupRows = (frame: ScreenFrame): number => frame.cells.filter((cells) => cells.some((cell) => cell.codes.includes(POPUP_BG))).length;
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "rc839c-home-";
const PRIVATE_VAULT = "rc839c-vault-";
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

/** Three inputs of session 1, named from the newest: H0 is the last evaluated, H2 the first. */
const H2 = "(+ 1 2)", H1 = "(buffer-name)", H0 = "(zz-last)";
const hex = (text: string): string => Buffer.from(text, "utf8").toString("hex");
const fileOf = (...inputs: string[]): string => inputs.map((input) => hex(input) + NL).join("");
/** What the buffer of the REPL holds as the workspace brings it back after a clear: the prompt alone, protected as in a fresh REPL. */
const CLEARED = ["TLISP> ", 0, [], [[0, 0, 0, 7, "help-link"]]];

describe("#839 piece 3, item 4 — a command that clears the REPL, through the real client", () => {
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
    server = new TmaxServer(testSocketPath("repl-clear-839"), true);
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
    server = new TmaxServer(testSocketPath("repl-clear-839-s2"), true);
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
  /** Inputs evaluated by keys, then the pause of the trigger of the completion left behind. */
  const history = async (...forms: string[]): Promise<void> => {
    let lines = 1;
    for (const form of forms) { lines += 2; await evaluate(form, lines); }
    await sleep(300);
  };
  /** Ctrl-L in the terminal (the byte a terminal sends), then the frame the key made. */
  const pressClear = async (): Promise<void> => {
    tui!.write("\x0c");
    await tui!.waitForFrame(() => true, "C-l taken", tui!.mark(), 15_000);
    await sleep(400);
  };
  const file = (): string => join(home!, ".config", "tmax", "tlisp-repl-history");

  test("C-10 a transcript longer than the window: C-l typed in the terminal clears the REPL — the prompt is on the first row of the screen, the cursor of the terminal at the end of the prompt, the insert state — and an input typed then prints as in a fresh REPL", async () => {
    await openRepl();
    await history(...Array.from({ length: 15 }, (_, i) => `(zz-number-${i})`));
    expect(await lineCount()).toBe(31); // the row proves its own setup: 31 lines in a window of 30 rows
    await tui!.waitForFrame((f) => f.text.includes("L31 C8"), "the mode line of the long transcript", tui!.mark(), 15_000);
    await pressClear();
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline && (await lineCount()) !== 1) await sleep(30);
    expect(await evalIn("(list (buffer-text) (buffer-fixed-lines) (buffer-line-count))")).toEqual(["TLISP> ", 0, 1]);
    await tui!.waitForFrame((f) => /L1 C8/.test(f.text) && /--INSERT--/.test(f.text), "the mode line of the cleared REPL, drawn whole", tui!.mark(), 15_000);
    const rows = screenRows(tui!.frame());
    expect([rows[0], rows.slice(0, ROWS).some((row) => row.includes("=>") || row.includes("zz-number")), tui!.cursor()]).toEqual([expect.stringMatching(/^\s*1 .TLISP>$/), false, { row: 1, col: 12 }]);
    await evaluate("(+ 40 41)", 3);
    expect(await evalIn("(buffer-text)")).toBe("TLISP> (+ 40 41)\n=> 81\nTLISP> ");
  }, 120_000);

  test("C-10 with the popup of the completion open, C-l closes the popup and clears; the draft typed at the prompt is intact", async () => {
    await openRepl();
    await history(H2, H1, H0);
    type("buf");
    await tui!.waitForFrame((f) => popupRows(f) > 0, "the popup of the completion in the REPL", tui!.mark(), 15_000);
    expect([await evalIn("(popup-at-point-open-p)"), await lineCount()]).toEqual(["t", 7]); // the row proves its own setup: the popup is open over a transcript of three inputs
    await pressClear();
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline && (await lineCount()) !== 1) await sleep(30);
    expect([await evalIn("(buffer-text)"), popupRows(tui!.frame()), await evalIn("(editor-mode)")]).toEqual(["TLISP> buf", 0, "insert"]);
  }, 120_000);

  test("C-10 the workspace after a clear holds the prompt alone, not modified; in a NEW daemon and a NEW client the buffer comes back so, an input typed by keys prints as in a fresh REPL and Up gives the newest input evaluated before the clear", async () => {
    await openRepl();
    await history(H2, H1, H0);
    expect(await evalIn(`(read-file-content "${file()}")`)).toBe(fileOf(H2, H1, H0)); // the row proves its own setup: three inputs in the file of the history
    await pressClear();
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline && (await lineCount()) !== 1) await sleep(30);
    expect(await evalIn("(buffer-modified-p)")).toBe(false); // the clear left the buffer as a print leaves it
    expect(await evalIn(`(read-file-content "${file()}")`)).toBe(fileOf(H2, H1, H0)); // the history is not touched
    await evalIn("(workspace-save)");
    await sleep(1000);
    const saved = JSON.parse(readFileSync(join(home!, ".config", "tmax", "workspaces", "default.json"), "utf8")) as { buffers: { name?: string; content?: string; modified?: boolean; fixedLines?: number; fixedPrefixColumns?: number; faces?: unknown[]; languages?: unknown[] }[] };
    const entry = saved.buffers.find((one) => one.name === "*tlisp-repl*");
    expect(entry === undefined ? "no entry" : [entry.content, entry.modified, entry.fixedLines, entry.fixedPrefixColumns, entry.faces, entry.languages]).toEqual(["TLISP> ", false, 0, 7, [{ start: { line: 0, column: 0 }, end: { line: 0, column: 7 }, face: "help-link" }], []]);
    await secondSession();
    expect(await evalIn("(list (buffer-text) (buffer-fixed-lines) (buffer-languages) (buffer-faces) (editor-mode))")).toEqual([...CLEARED, "insert"]);
    // the prompt is PROTECTED in the new session, as the prompt of a fresh REPL is: an insert at its start is refused
    const atStart = String(await evalIn('(condition-case nil (progn (buffer-insert-at-position 0 0 "X") "WENT IN") (error (the-message) (concat "REFUSED: " the-message)))'));
    expect([atStart, await evalIn("(buffer-text)")]).toEqual([expect.stringMatching(/^REFUSED: /), "TLISP> "]);
    // Up gives the newest input evaluated before the clear: it is asked BEFORE an input is typed in this session
    tui!.write("\x1b[A"); // the key Up, as a terminal sends it
    await waitLastLine("TLISP> " + H0);
    tui!.write("\x1b[B"); // Down past the newest input: the empty draft
    await waitLastLine("TLISP> ");
    await evaluate("(+ 40 41)", 3);
    expect(await evalIn("(buffer-text)")).toBe("TLISP> (+ 40 41)\n=> 81\nTLISP> ");
    expect(await evalIn(`(read-file-content "${file()}")`)).toBe(fileOf(H2, H1, H0, "(+ 40 41)"));
    expect(session).toBe(2);
  }, 180_000);
});
