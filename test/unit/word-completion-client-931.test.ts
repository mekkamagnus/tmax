import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #931 — the word completion through the REAL client: the daemon of the test's own process on a private
 * socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the editor. In a file of
 * Markdown or of text, `C-/` completes the word typed with the words of the file; in a file of T-Lisp it
 * offers the callables, in the same daemon. The rows write BYTES to the client, as a terminal sends them.
 *
 * `Tab` is the key that takes the word (the popup names it; an earlier order of this piece named `Enter`,
 * which puts a newline in the buffer in the insert state).
 */

const COLS = 100, ROWS = 30;
const BAR = "│";
const POPUP_BG = "\x1b[48;2;26;58;106m";
const ACCENT = "\x1b[38;2;240;136;62m";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const onPopup = (cell: { codes: string[] }): boolean => cell.codes.includes(POPUP_BG);
const screenRows = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd());
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};

/** Where the popup is on a screen: the rows that hold its bar, what each shows from its bar, and the row selected. */
function popupOn(frame: ScreenFrame): { rows: number[]; texts: string[]; selected: number } {
  const rows: number[] = [];
  const texts: string[] = [];
  const lines = screenRows(frame);
  frame.cells.forEach((cells, index) => {
    if (!cells.some((cell) => cell.text === BAR && onPopup(cell))) return;
    rows.push(index);
    const bar = cells.findIndex((cell) => cell.text === BAR && onPopup(cell));
    texts.push(lines[index]!.slice(bar));
  });
  const selected = rows.findIndex((row) => frame.cells[row]!.some((cell) => cell.text === BAR && cell.codes.includes(ACCENT)));
  return { rows, texts, selected };
}

/** The private folders this file makes under the temp folder of the run, by the prefix of their names. */
const PRIVATE_HOME = "wc931-home-";
const PRIVATE_VAULT = "wc931-vault-";
/**
 * Removes a private folder this file made — after READING its operand (docs/learnings.md: a removal never runs
 * on a path that was computed). The operand must be a folder under the temp folder of the run whose name begins
 * with PREFIX and goes on after it; anything else is kept and said, never removed.
 */
function removePrivate(path: string | undefined, prefix: string): void {
  if (path === undefined) return;
  const real = realpathSync(path);
  const expected = join(realpathSync(tmpdir()), prefix);
  if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${path}`);
  rmSync(real, { recursive: true, force: true });
}

describe("#931 — the word completion through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";
  let evalIn2: (frameId: string, code: string) => Promise<unknown> = async () => "";
  /** The id of the frame of the client (the reader's frame is made before it: the last frame at the end of open). */
  let frameId = "";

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
    server = new TmaxServer(testSocketPath("word-completion-931"), true);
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

  /** Opens FILE (of TEXT) and starts the client. The setup proves itself: the file is on the screen and the client took a key. The trigger is off for the whole row. */
  async function open(file: string, text: string): Promise<void> {
    writeFileSync(join(vault!, file), text);
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    evalIn = async (code: string): Promise<unknown> => plain(await send("eval", { code }));
    evalIn2 = async (frame: string, code: string): Promise<unknown> => plain(await send("eval", { code, frameId: frame }));
    await evalIn(`(find-file ${JSON.stringify(join(vault!, file))})`);
    await evalIn("(completion-at-point-trigger-set nil)");
    tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes(text.split("\n")[0]!), "the file on the screen", tui.mark(), 40_000);
    // The client attaches its key listener AFTER it draws its first frame: a key written in the milliseconds
    // between is dropped. `l` moves the cursor one cell right and is read on the mode line (`L1 C2`), as the
    // helper's takeKeys does (a wait on a state read, never a fixed sleep: green alone and in a suite alike).
    let took = false;
    for (let attempt = 0; attempt < 20 && !took; attempt++) {
      const mark = tui.mark();
      tui.write("l");
      took = await tui.waitForFrame((f) => f.text.includes("L1 C2"), "the cursor one cell right", mark, 1_500).then(() => true, () => false);
    }
    if (!took) throw new Error("the client of the test never took a key");
    frameId = [...(server as unknown as { frames: Map<string, { id: string }> }).frames.values()].at(-1)!.id;
  }
  /** Polls until PREDICATE holds; throws past MS with WHAT (a wait on a state read, never a fixed sleep). */
  const until = async (predicate: () => boolean | Promise<boolean>, what: string, ms: number): Promise<void> => {
    const start = Date.now();
    while (!(await predicate())) {
      if (Date.now() - start > ms) throw new Error(`timed out waiting for ${what}`);
      await sleep(25);
    }
  };
  /** The editor in the frame of the client: the insert state, on LINE at COLUMN, the status line cleared; returns when the client's screen shows the insert state. */
  const insertAt = async (line: number, column: number): Promise<void> => {
    await evalIn2(frameId, `(progn (editor-set-mode "normal") (cursor-move ${line} ${column}) (editor-set-status "") (editor-set-mode "insert"))`);
    await until(() => tui!.frame().text.includes("--INSERT--"), "the mode line of the insert state on the client's screen", 20_000);
  };
  /** Types TEXT key by key, as a terminal sends it, and returns when the client drew a frame after the last key. */
  const type = async (text: string): Promise<void> => {
    const mark = tui!.mark();
    tui!.write(text);
    await until(() => tui!.outputSince(mark).length > 0, "the client's frame after the keys", 20_000);
    await sleep(150);
  };
  const line = async (n: number): Promise<string> => String(await evalIn(`(buffer-line ${n})`));
  const waitPopup = (what: string): Promise<ScreenFrame> => tui!.waitForFrame((f) => popupOn(f).rows.length > 0, what, tui!.mark(), 15_000);
  const waitNoPopup = (what: string): Promise<ScreenFrame> => tui!.waitForFrame((f) => popupOn(f).rows.length === 0 && /--(?:INSERT|NORMAL)--/.test(f.text), what, tui!.mark(), 15_000);

  test("in a file of Markdown: alph typed, C-/, C-n and Tab put the word alphabet in the file; the rows were the words of the file", { timeout: 120_000 }, async () => {
    await open("note.md", "# a note\nalpha beta alphabet\n");
    expect(await evalIn("(major-mode-get)")).toBe("markdown"); // the row proves its own setup: the file is of Markdown
    await insertAt(2, 0);
    await type("alph");
    expect(await line(2)).toBe("alph");
    tui!.write("\x1f");
    await waitPopup("the popup on the word typed");
    const shown = popupOn(tui!.frame());
    expect(shown.selected).toBe(0);
    expect(shown.texts.map((text) => text.replace(BAR, "").trim())).toEqual(["alpha", "alphabet"]);
    tui!.write("\x0e");
    await tui!.waitForFrame((f) => popupOn(f).selected === 1, "the second row selected", tui!.mark(), 15_000);
    tui!.write("\x09");
    await waitNoPopup("the popup closed by the accept");
    expect(await line(2)).toBe("alphabet");
    expect(await evalIn("(editor-mode)")).toBe("insert");
  });

  test("in a file of Markdown a new word offers nothing: C-/ opens no popup and the status line says so; the word typed is whole", { timeout: 120_000 }, async () => {
    await open("note.md", "# a note\nalpha beta alphabet\n");
    await insertAt(2, 0);
    await type("zzq");
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => f.text.includes("nothing matches zzq"), "the status line", tui!.mark(), 15_000);
    expect(popupOn(tui!.frame()).rows.length).toBe(0);
    expect(await evalIn("(popup-at-point-open-p)")).toBe(null);
    expect(await line(2)).toBe("zzq");
  });

  test("in a file of text the popup offers the WORDS of the file and no name of T-Lisp: buff typed under buffer-notes", { timeout: 120_000 }, async () => {
    await open("list.txt", "buffer-notes\nalpha\n\n");
    expect(await evalIn("(major-mode-get)")).toBe("text"); // the row proves its own setup
    await insertAt(2, 0);
    await type("buff");
    tui!.write("\x1f");
    await waitPopup("the popup on the word typed");
    const texts = popupOn(tui!.frame()).texts.map((text) => text.replace(BAR, "").trim());
    expect(texts).toEqual(["buffer"]); // the file holds `buffer-notes`: two words. No name of T-Lisp (buffer-append, …) is offered
    tui!.write("\x09");
    await waitNoPopup("the popup closed by the accept");
    expect(await line(2)).toBe("buffer");
  });

  test("in the same daemon: a file of T-Lisp offers the callables after the file of Markdown was completed, and the file of Markdown offers its words again", { timeout: 180_000 }, async () => {
    await open("note.md", "# a note\nalpha beta alphabet\n\n");
    await insertAt(3, 0);
    await type("alp");
    tui!.write("\x1f");
    await waitPopup("the popup of the words");
    tui!.write("\x09");
    await waitNoPopup("the word accepted");
    expect(await line(3)).toBe("alpha");
    writeFileSync(join(vault!, "x.tlisp"), "(buffer-lin 0)\n");
    await evalIn(`(find-file ${JSON.stringify(join(vault!, "x.tlisp"))})`);
    expect(await evalIn("(major-mode-get)")).toBe("lisp"); // the row proves its own setup
    await insertAt(0, 11);
    tui!.write("\x1f");
    await waitPopup("the popup of the callables");
    expect(popupOn(tui!.frame()).texts[0]!.replace(BAR, "").trim()).toBe("buffer-line");
    tui!.write("\x1f");
    await waitNoPopup("the popup closed by its key");
    expect(await line(0)).toBe("(buffer-lin 0)");
    await evalIn(`(find-file ${JSON.stringify(join(vault!, "note.md"))})`);
    expect(await evalIn("(major-mode-get)")).toBe("markdown");
    await evalIn('(buffer-replace-range 3 0 3 99 "al")'); // the line of the word accepted reads `al` now
    await insertAt(3, 2);
    tui!.write("\x1f");
    await waitPopup("the popup of the words again");
    expect(popupOn(tui!.frame()).texts.map((text) => text.replace(BAR, "").trim())).toEqual(["alpha", "alphabet"]);
    tui!.write("\x0e");
    await tui!.waitForFrame((f) => popupOn(f).selected === 1, "the second row selected", tui!.mark(), 15_000);
    tui!.write("\x09");
    await waitNoPopup("the word accepted");
    expect(await line(3)).toBe("alphabet");
  });
});
