import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #839, piece 3, item 2 — a search of the history at the prompt of the REPL through the REAL client: the daemon of
 * the test's own process on a private socket, the real terminal client in a pseudo-terminal, a private HOME made
 * BEFORE the editor. The REPL is opened by its keys (`SPC e z`), its history is made by keys, and the search is
 * asked by its key, `M-r` (Escape and `r` in one read). NOTHING is set by an eval: the key is measured as the editor
 * is built. The rows in the editor of the process are in `repl-history-839.test.ts`.
 */

const COLS = 100, ROWS = 30;
const POPUP_BG = "\x1b[48;2;26;58;106m";
const SEARCH = "History search: ";
const M_R = "\x1br";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());
const popupRows = (frame: ScreenFrame): number => frame.cells.filter((cells) => cells.some((cell) => cell.codes.includes(POPUP_BG))).length;
/** The list of the search as the screen shows it: the row of its prompt, the rows of the list under it (to the mode line), and the counter at the end of its prompt. */
function listOn(frame: ScreenFrame): { promptRow: number; rows: string[]; counter: string } {
  const rows = screenRows(frame);
  const promptRow = rows.findIndex((row) => row.startsWith(SEARCH));
  if (promptRow < 0) return { promptRow, rows: [], counter: "" };
  const modeRow = rows.findIndex((row, index) => index > promptRow && /^--\S+--/.test(row));
  const list = rows.slice(promptRow + 1, modeRow < 0 ? undefined : modeRow).map((row) => row.trim());
  return { promptRow, rows: list[list.length - 1] === "" ? list.slice(0, -1) : list, counter: (rows[promptRow]!.match(/(\d+\/\d+|No match)\s*$/) ?? [""])[0]!.trim() };
}
/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "rh839-home-";
const PRIVATE_VAULT = "rh839-vault-";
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

/** Three inputs for most rows, named from the newest: H0 is the last evaluated, H2 the first. */
const H2 = "(+ 1 2)", H1 = "(buffer-name)", H0 = "(zz-last)";

describe("#839 piece 3, item 2 — a search of the history at the prompt of the REPL, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";

  beforeEach(async () => {
    // the setup builds a daemon, opens a file and starts a real client: slower at the load of a suite of another
    // tab than on a quiet machine, so the hook carries a limit of its own (its last argument)
    home = mkdtempSync(join(tmpdir(), PRIVATE_HOME));
    vault = mkdtempSync(join(tmpdir(), PRIVATE_VAULT));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("repl-history-839"), true);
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
    /** What the eval of the daemon answers, as plain values: a list is a plain array on the wire (measured, the probe of the census), a hashmap a plain object. */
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
    await tui.takeKeys();
    tui.write(" ez");
    await tui.waitForFrame((f) => f.text.includes("TLISP> "), "the prompt of the REPL", tui.mark(), 20_000);
    expect(await evalIn("(buffer-current)")).toBe("*tlisp-repl*");
    expect(await evalIn("(major-mode-get)")).toBe("tlisp-repl-mode");
  }
  const lastLine = async (): Promise<string> => String(await evalIn("(buffer-line (- (buffer-line-count) 1))"));
  const line = async (n: number): Promise<string> => String(await evalIn(`(buffer-line ${n})`));
  const lineCount = async (): Promise<number> => Number(await evalIn("(buffer-line-count)"));
  const mode = async (): Promise<string> => String(await evalIn("(editor-mode)"));
  const cursor = async (): Promise<unknown[]> => (await evalIn("(list (cursor-line) (cursor-column))")) as unknown[];
  const status = async (): Promise<string> => String(await evalIn("(editor-status)"));
  const modeLine = (): string => (screenRows(tui!.frame()).at(-1) ?? "").trimEnd();
  const type = (text: string): void => { tui!.write(text); };
  /** The wait for the last line of the buffer to be TEXT: asked of the editor, which alone knows the draft (the screen keeps the forms evaluated). */
  const waitLastLine = async (text: string): Promise<void> => {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if ((await lastLine()) === text) return;
      await sleep(30);
    }
    throw new Error(`the last line of the buffer is not ${JSON.stringify(text)} after 15 s: ${JSON.stringify(await evalIn("(buffer-text)"))}`);
  };
  /** Types FORM at the prompt and evaluates it: the wait for the n-th line of the buffer to be a prompt. */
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
  /** Three inputs evaluated by keys: the buffer has seven lines and its prompt is empty. */
  const history = async (...forms: string[]): Promise<void> => {
    let lines = 1;
    for (const form of forms) { lines += 2; await evaluate(form, lines); }
    await sleep(300); // the pause of the trigger of the completion ends before the row goes on
  };
  /** M-r, then the wait for the search to be on the screen WHOLE: its line of prompt with its counter. The client
   *  draws a screen line by line and the rows read what was written so far: a wait for the line of the prompt alone
   *  returned once a half-drawn screen (`p3i2-round-1-rows.log`: no counter, no rows). */
  const openSearch = async (): Promise<void> => {
    tui!.write(M_R);
    await tui!.waitForFrame((f) => listOn(f).promptRow >= 0 && listOn(f).counter !== "", "the prompt of the search with its counter", tui!.mark(), 15_000);
    await sleep(200);
  };
  /** Escape leaves the search (or the insert state): the wait for the state STATE on the mode line. */
  const escapeTo = async (state: string): Promise<void> => {
    tui!.write("\x1b");
    await tui!.waitForFrame((f) => f.text.includes(`--${state}--`) && !screenRows(f).some((row) => row.startsWith(SEARCH)), state, tui!.mark(), 15_000);
    await sleep(200);
  };
  /** The counter of a list reads MATCHES/TOTAL: the inputs that match over the whole history (`vertico.tlisp`, "the badge of RFC-029"). */
  /** Enter in the search, and the wait for the prompt of the search to be gone with the editor in the insert state. */
  const enterTheSearch = async (): Promise<void> => {
    type("\r");
    await tui!.waitForFrame((f) => f.text.includes("--INSERT--") && !screenRows(f).some((row) => row.startsWith(SEARCH)), "the search closed by Enter", tui!.mark(), 15_000);
  };
  const waitCounter = async (counter: string): Promise<void> => {
    await tui!.waitForFrame((f) => listOn(f).counter === counter, `the counter ${counter}`, tui!.mark(), 15_000);
  };
  /** The wait for the row INDEX of the list to be the one selected, asked of the session of the prompt. */
  const waitSelection = async (index: number): Promise<void> => {
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if ((await evalIn("(hashmap-get (minibuffer-state-get) \"selection\")")) === index) return;
      await sleep(30);
    }
    throw new Error(`the selected row of the list is not ${index} after 15 s: ${JSON.stringify(await evalIn("(minibuffer-state-get)"))}`);
  };

  test("C-5 with a draft typed, M-r opens the search: its prompt on a line of its own, the list under it with the inputs newest first, the draft of the REPL intact", async () => {
    await openRepl();
    await history(H2, H1, H0);
    type("dra");
    await waitLastLine("TLISP> dra");
    await openSearch();
    const shown = listOn(tui!.frame());
    expect({ rows: shown.rows, counter: shown.counter, modeLine: modeLine() }).toEqual({ rows: [H0, H1, H2], counter: "3/3", modeLine: expect.stringContaining("--M-X--") });
    expect([await lastLine(), await lineCount()]).toEqual(["TLISP> dra", 7]); // the draft is intact under the search
  }, 60_000);

  test("C-5 zz typed leaves the inputs that hold it; C-n moves the selection down; Enter puts the input selected at the prompt of the REPL and nothing is evaluated", async () => {
    await openRepl();
    await history(H2, "(zz-first)", H1, H0);
    type("dra");
    await waitLastLine("TLISP> dra");
    await openSearch();
    type("zz");
    await waitCounter("2/4"); // the counter of a list reads MATCHES/TOTAL: the inputs that match over the whole history (read in vertico.tlisp)
    expect(listOn(tui!.frame()).rows).toEqual([H0, "(zz-first)"]);
    expect(await evalIn("(hashmap-get (minibuffer-state-get) \"selection\")")).toBe(0);
    type("\x0e");
    await waitSelection(1);
    await enterTheSearch();
    await waitLastLine("TLISP> (zz-first)");
    expect([await lineCount(), await mode()]).toEqual([9, "insert"]); // nothing evaluated: no line more
    expect(await line(0)).toBe("TLISP> (+ 1 2)");
  }, 60_000);

  test("C-5 Escape gives the draft back: the insert state, the cursor at the end of the draft, and a character typed joins the draft", async () => {
    await openRepl();
    await history(H2, H1, H0);
    type("dra");
    await waitLastLine("TLISP> dra");
    const cursorBefore = await cursor();
    await openSearch();
    type("zz");
    await waitCounter("1/3"); // one input matches, of three in the history
    await escapeTo("INSERT");
    // the mode line of the probe read `L7 C11` for this cursor: its line and its column are counted from one
    expect([await lastLine(), await lineCount(), await cursor(), cursorBefore]).toEqual(["TLISP> dra", 7, [6, "TLISP> dra".length], [6, "TLISP> dra".length]]);
    type("f");
    await waitLastLine("TLISP> draf");
  }, 60_000);

  test("C-5 with the popup of the completion open, M-r closes the popup and opens the search, the draft intact; Escape gives the draft back", async () => {
    await openRepl();
    await history(H2, H1, H0);
    type("buf");
    await tui!.waitForFrame((f) => popupRows(f) > 0, "the popup of the completion in the REPL", tui!.mark(), 15_000);
    await openSearch();
    expect([popupRows(tui!.frame()), await evalIn("(popup-at-point-open-p)"), await lastLine()]).toEqual([0, null, "TLISP> buf"]);
    // the search starts EMPTY (Q-J): `buf` at the prompt of the REPL is not taken for a string of the search
    expect([listOn(tui!.frame()).rows, listOn(tui!.frame()).counter]).toEqual([[H0, H1, H2], "3/3"]);
    await escapeTo("INSERT");
    expect([await lastLine(), await mode()]).toEqual(["TLISP> buf", "insert"]);
  }, 60_000);

  test("C-5 in the normal state of the REPL M-r opens no search: the state and the draft are as they were (as on main)", async () => {
    await openRepl();
    await history(H2, H1, H0);
    type("dra");
    await waitLastLine("TLISP> dra");
    await escapeTo("NORMAL");
    type(M_R);
    await sleep(800);
    expect([screenRows(tui!.frame()).some((row) => row.startsWith(SEARCH)), await mode(), await lastLine()]).toEqual([false, "normal", "TLISP> dra"]);
  }, 60_000);

  test("C-5 in a buffer of another mode M-r is unbound: it opens no search and types nothing (as on main)", async () => {
    await openRepl();
    await escapeTo("NORMAL");
    type("q"); // leaves the REPL for the file it was opened from
    await tui!.waitForFrame((f) => f.text.includes("(+ 1 2)") && f.text.includes("a.tlisp"), "the file buffer", tui!.mark(), 15_000);
    type("i");
    await tui!.waitForFrame((f) => f.text.includes("--INSERT--"), "the insert state in the file", tui!.mark(), 15_000);
    expect(String(await evalIn("(buffer-current)"))).toContain("a.tlisp"); // the row proves its own setup
    const textBefore = JSON.stringify(await evalIn("(buffer-text)"));
    await evalIn('(editor-set-status "")');
    type(M_R);
    await sleep(800);
    // the text of the buffer is compared with itself before the key: no `r` went in
    expect([screenRows(tui!.frame()).some((row) => row.startsWith(SEARCH)), JSON.stringify(await evalIn("(buffer-text)")) === textBefore, await status()]).toEqual([false, true, "Unbound key in insert mode: M-r"]); // the words of the message are the handler's, measured
  }, 60_000);

  test("C-5 after Enter, Up and Down go on from the input chosen: Up recalls the input evaluated before it, Down the one after, then the draft typed before the search", async () => {
    await openRepl();
    await history(H2, H1, H0);
    type("dra");
    await waitLastLine("TLISP> dra");
    await openSearch();
    type("name");
    await waitCounter("1/3");
    await enterTheSearch();
    await waitLastLine("TLISP> " + H1);
    expect(await cursor()).toEqual([6, ("TLISP> " + H1).length]); // the end of the input chosen, its length read by the row
    type("\x1b[A");
    await waitLastLine("TLISP> " + H2); // Up recalls the older input
    type("\x1b[B");
    await waitLastLine("TLISP> " + H1);
    type("\x1b[B");
    await waitLastLine("TLISP> " + H0); // Down the newer one
    type("\x1b[B");
    await waitLastLine("TLISP> dra"); // then the draft typed before the search
  }, 60_000);

  test("C-5 with an EMPTY prompt (no draft typed before M-r) Enter puts the input chosen at the empty prompt, the cursor at its end, and nothing is evaluated", async () => {
    await openRepl();
    await history(H2, H1, H0);
    expect(await lastLine()).toBe("TLISP> "); // the row proves its own setup: the prompt is empty
    await openSearch();
    type("name");
    await waitCounter("1/3");
    await enterTheSearch();
    await waitLastLine("TLISP> " + H1);
    expect([await lineCount(), await cursor(), await line(0)]).toEqual([7, [6, ("TLISP> " + H1).length], "TLISP> (+ 1 2)"]); // nothing evaluated: no line more
  }, 60_000);

  test("the removal of the private folders of this file refuses an operand that is not one: the temp folder of the run itself, and a folder of another name — both are kept", () => {
    // the row asserts its own intervention (docs/learnings.md): a guard that removes is read by what it refuses
    expect(() => removePrivate(tmpdir(), PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
    expect(existsSync(tmpdir())).toBe(true);
    const other = mkdtempSync(join(tmpdir(), "rh839-other-"));
    try {
      expect(() => removePrivate(other, PRIVATE_HOME)).toThrow("kept: not a private folder of this file");
      expect(existsSync(other)).toBe(true); // kept
    } finally {
      removePrivate(other, "rh839-other-"); // its own prefix: removed
    }
    expect(existsSync(other)).toBe(false);
  }, 30_000);
});
