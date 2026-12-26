import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #807, piece 2 — the completion at point through the REAL client: the daemon of the test's own process on a
 * private socket, the real terminal client in a pseudo-terminal, a private HOME made BEFORE the editor. The
 * keys of the popup (`C-/`, `C-n`, `C-p`, `Tab`), the accept, the trigger (the popup opens with no key but the
 * typed character), its guards and its pause, the budget of the issue at 500 rows, and the session of a popup
 * across two frames.
 */

const COLS = 100, ROWS = 30;
const BAR = "│";
const POPUP_BG = "\x1b[48;2;26;58;106m";
const ACCENT = "\x1b[38;2;240;136;62m";
const strip = (row: string): string => row.replace(/\x1b\[[0-9;]*m/g, "");
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const onPopup = (cell: { codes: string[] }): boolean => cell.codes.includes(POPUP_BG);

/** Where the popup is on a screen: the rows that hold its bar, and what each of its rows holds from its bar. */
function popupOn(frame: ScreenFrame): { rows: number[]; texts: string[] } {
  const rows: number[] = [];
  const texts: string[] = [];
  const lines = frame.text.split("\n");
  frame.cells.forEach((cells, index) => {
    if (!cells.some((cell) => cell.text === BAR && onPopup(cell))) return;
    rows.push(index);
    texts.push((lines[index] ?? "").trimEnd());
  });
  return { rows, texts };
}
/** The index WITHIN the popup rows of the one selected (its cells hold the accent of the bar), or -1. */
function selectedOf(frame: ScreenFrame): number {
  const rows: number[] = [];
  frame.cells.forEach((cells, index) => {
    if (cells.some((cell) => cell.text === BAR && onPopup(cell))) rows.push(index);
  });
  return rows.findIndex((row) => frame.cells[row]!.some((cell) => cell.codes.includes(ACCENT)));
}
const rowsOf = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.trimEnd());

describe("#807 piece 2 — the completion at point, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };

  beforeEach(async () => {
    // the setup builds a daemon, opens a file and starts a real client: at the load of a suite of
    // another tab it is slower than a quiet machine (round 3, finding 6: a red of the load is not
    // the piece's), so the hook carries a limit of its own (its last argument)
    home = mkdtempSync(join(tmpdir(), "cap807-home-"));
    vault = mkdtempSync(join(tmpdir(), "cap807-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("completion-at-point-807"), true);
    await server.start();
  }, 60_000);

  afterEach(async () => {
    await tui?.stop(); tui = undefined;
    await tuiB?.stop(); tuiB = undefined;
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
  let tuiB: ReturnType<typeof startTuiInPty> | undefined;
  let evalIn: (code: string) => Promise<unknown> = async () => "";
  let evalIn2: (frameId: string, code: string) => Promise<unknown> = async () => "";
  /** The id of the frame of the FIRST client (the reader's frame is made before it: the last frame at the end of open). */
  let frameAId = "";

  /** Opens FILE (of TEXT), starts the client, and hands what evaluates and reads. The setup proves itself:
   *  the file is on the screen. The trigger of a previous row is disarmed by the state of a fresh editor. */
  async function open(file: string, text: string): Promise<void> {
    writeFileSync(join(vault!, file), text);
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const send = (m: string, p: Record<string, unknown>): Promise<unknown> => (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest(m, p);
    evalIn = async (code: string): Promise<unknown> => plainOf(await send("eval", { code }));
    evalIn2 = async (frameId: string, code: string): Promise<unknown> => plainOf(await send("eval", { code, frameId }));
    await evalIn(`(find-file "${join(vault!, file)}")`);
    tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes(text.split("\n")[0]!), "the file on the screen", tui.mark(), 40_000);
    await tui.takeKeys();
    frameAId = [...(server as unknown as { frames: Map<string, { id: string }> }).frames.values()].at(-1)!.id;
  }
  const plainOf = (value: unknown): unknown => {
    const v = value as { type?: string; value?: unknown } | null;
    if (!v || typeof v !== "object") return value;
    if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plainOf);
    if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plainOf(x)]));
    return v.value;
  };
  const str = async (code: string): Promise<string> => String(await evalIn(code));
  /** The editor on the end of the word of LINE (from 1), in the insert state, the status line cleared —
   *  in the frame of the FIRST client, never in whatever frame is the active one. */
  const atWord = async (line: number, word: string): Promise<void> => {
    await evalIn2(frameAId, `(progn (editor-set-mode "normal") (cursor-move ${line - 1} ${word.length}) (editor-set-status "") (editor-set-mode "insert") (completion-at-point-trigger-set t) (completion-at-point-delay-set 200))`);
    await sleep(250);
  };
  const frameText = async (): Promise<string[]> => rowsOf(tui!.frame());

  test("The byte of C-/ (0x1F) opens the popup on the word before the cursor, and the byte again closes it", async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    await atWord(1, "(buffer-lin");
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup open", tui!.mark(), 15_000);
    const shown = popupOn(tui!.frame());
    expect(shown.texts.some((text) => text.includes("buffer-line"))).toBe(true);
    // the place: the popup stands UNDER the line of the cursor, and its bar stands at the screen column of
    // the word the popup completes (the model's line 1 and column 1, on the screen; C-5, the rules of piece 1)
    const frame = tui!.frame();
    const textRow = frame.text.split("\n").findIndex((row) => row.includes("(buffer-lin 0)"));
    const parenCol = frame.cells[textRow]!.findIndex((cell) => cell.text === "(");
    expect(shown.rows[0]).toBe(textRow + 1); // the first row of the popup is the row under the line of the cursor
    const barCol = frame.cells[shown.rows[0]!]!.findIndex((cell) => cell.text === BAR && onPopup(cell));
    expect(barCol).toBe(parenCol - 1); // the bar stands just left of the symbol's first character (the model places the popup at the start of the symbol)
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupOn(f).rows.length === 0, "the popup closed", tui!.mark(), 15_000);
    expect(popupOn(tui!.frame()).rows.length).toBe(0);
  });

  test("C-n moves the selection to the second row and C-p brings it back", async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    await atWord(1, "(buffer-lin");
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup open", tui!.mark(), 15_000);
    expect(selectedOf(tui!.frame())).toBe(0);
    tui!.write("\x0e");
    await tui!.waitForFrame((f) => selectedOf(f) === 1, "the selection on the second row", tui!.mark(), 15_000);
    tui!.write("\x10");
    await tui!.waitForFrame((f) => selectedOf(f) === 0, "the selection back on the first row", tui!.mark(), 15_000);
  });

  test("Tab accepts the row selected: the word is replaced in the buffer", async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    await atWord(1, "(buffer-lin");
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup open", tui!.mark(), 15_000);
    tui!.write("\x09");
    await tui!.waitForFrame((f) => f.text.includes("(buffer-line 0)") && popupOn(f).rows.length === 0, "the word accepted", tui!.mark(), 15_000);
    expect(await str("(buffer-line 0)")).toBe("(buffer-line 0)");
  });

  test("any other key closes the popup before it runs: the character is inserted and the popup is gone", async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    await atWord(1, "(buffer-lin");
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup open", tui!.mark(), 15_000);
    tui!.write("x");
    await tui!.waitForFrame((f) => popupOn(f).rows.length === 0 && f.text.includes("(buffer-linx 0)"), "the character inserted", tui!.mark(), 15_000);
  });

  test("the trigger: after a typed character and the pause, the popup opens with no other key", async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    await atWord(1, "(buffer-lin");
    tui!.write("e");
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0 && f.text.includes("(buffer-line 0)"), "the popup by the trigger", tui!.mark(), 20_000);
    expect(await str("(editor-mode)")).toBe("insert");
  });

  test("the trigger fires AGAIN after a second character: the popup a key closed is gone, and typing opens it again", { timeout: 90_000 }, async () => {
    await open("cap.tlisp", "(buff 0)\n");
    await atWord(1, "(buff"); // the word buff: buffer-* completes
    tui!.write("e"); // buffe: a prefix of buffer-*
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0 && f.text.includes("(buffe 0)"), "the popup after the first character", tui!.mark(), 20_000);
    tui!.write("r"); // buffer: a key that is not of the popup closes it, inserts, and arms the pause
    await tui!.waitForFrame((f) => popupOn(f).rows.length === 0, "the popup closed by the key", tui!.mark(), 15_000);
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0 && f.text.includes("(buffer 0)"), "the popup OPENED AGAIN by the fire of the pause", tui!.mark(), 20_000);
  });

  test("the trigger holds when the editor left the insert state before the pause ended", async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    await atWord(1, "(buffer-lin");
    tui!.write("e");
    tui!.write("\x1b"); // Escape: the normal state, at once
    await sleep(1_200);
    expect(popupOn(tui!.frame()).rows.length).toBe(0);
    expect(await str("(editor-mode)")).toBe("normal");
  });

  test("the pause is the delay: 100 ms, 200 ms and 300 ms, measured from the byte to the popup seen", { timeout: 90_000 }, async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    const times: number[] = [];
    for (const delay of [100, 200, 300]) {
      await atWord(1, "(buffer-lin");
      await evalIn(`(completion-at-point-delay-set ${delay})`);
      const mark = tui!.mark();
      const t0 = Date.now();
      tui!.write("e");
      await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, `the popup after ${delay} ms`, mark, 20_000);
      times.push(Date.now() - t0);
      console.log(`DEBOUNCE the pause ${delay} ms: the popup was seen ${Date.now() - t0} ms after the byte (poll of the client included)`);
      tui!.write("\x1f");
      await tui!.waitForFrame((f) => popupOn(f).rows.length === 0, "the popup closed for the next pause", tui!.mark(), 15_000);
    }
    for (let i = 0; i < times.length; i++) expect(times[i]!).toBeLessThan([100, 200, 300][i]! + 1_500);
    await evalIn("(completion-at-point-delay-set 200)");
  });

  test("the budget: a key with the popup open adds less than 20 ms to the same key without it, at 500 rows (a printable key and C-n, the least of twelve each)", { timeout: 120_000 }, async () => {
    const filler = Array.from({ length: 500 }, (_, i) => (i === 249 ? "(buffer-lin delta)" : "alpha beta gamma")).join("\n");
    await open("cap-big.tlisp", filler);
    await evalIn("(progn (completion-at-point-table) (completion-at-point-trigger-set nil))"); // the table warm; no trigger in the measures below
    // the key without the popup: a printable character on a filler line, twelve times, the least
    await evalIn('(progn (editor-set-mode "normal") (cursor-move 99 0) (editor-set-status "") (editor-set-mode "insert"))');
    await sleep(300);
    const without: number[] = [];
    for (let i = 0; i < 12; i++) {
      const mark = tui!.mark();
      const t0 = Date.now();
      tui!.write("z");
      await tui!.waitForFrame((f) => f.text.includes(`L100 C${i + 2} `), "the character in the buffer", mark, 20_000);
      without.push(Date.now() - t0);
    }
    // the key with the popup open: C-n and C-p in turn (each moves the selection one row), twelve times, the least
    await evalIn('(progn (editor-set-mode "normal") (cursor-move 249 11) (editor-set-status "") (editor-set-mode "insert"))');
    await sleep(150);
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup open", tui!.mark(), 20_000);
    const withPopup: number[] = [];
    for (let i = 0; i < 12; i++) {
      const before = selectedOf(tui!.frame());
      const down = i % 2 === 0 ? before < 3 : before >= 3;
      const mark = tui!.mark();
      const t0 = Date.now();
      tui!.write(down ? "\x0e" : "\x10");
      await tui!.waitForFrame((f) => selectedOf(f) === (down ? before + 1 : before - 1), "the selection moved", mark, 20_000);
      withPopup.push(Date.now() - t0);
    }
    // the PRINTABLE key with the popup open (the close, the insert, and the arm of the pause: the trigger
    // is ON for this measure), twelve times — the cursor goes back to the word before each press, so the
    // popup opens on "buffer-lin" again whatever the presses before inserted
    await evalIn("(completion-at-point-trigger-set t)");
    if (popupOn(tui!.frame()).rows.length > 0) { // the popup of the C-n measure stands: C-/ is its own key, it closes
      tui!.write("\x1f");
      await tui!.waitForFrame((f) => popupOn(f).rows.length === 0, "the popup of the C-n measure closed", tui!.mark(), 15_000);
    }
    const printableWith: number[] = [];
    for (let i = 0; i < 12; i++) {
      await evalIn('(progn (editor-set-mode "normal") (cursor-move 249 11) (editor-set-status "") (editor-set-mode "insert"))');
      await sleep(120); // the fire of the press before (200 ms, the cursor moved: it holds) is out of the way
      tui!.write("\x1f");
      await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup open for the press", tui!.mark(), 15_000);
      const mark = tui!.mark();
      const t0 = Date.now();
      tui!.write("z");
      await tui!.waitForFrame((f) => popupOn(f).rows.length === 0 && f.text.includes("L250 C13"), "the character in the buffer, the popup closed", mark, 20_000);
      printableWith.push(Date.now() - t0);
    }
    await evalIn("(completion-at-point-trigger-set nil)");
    const least = (rows: number[]): number => Math.min(...rows);
    console.log(`BUDGET the printable key without the popup: the least of twelve ${least(without)} ms; with the popup open (C-n/C-p): the least of twelve ${least(withPopup)} ms; the printable key with the popup open (close, insert, arm): the least of twelve ${least(printableWith)} ms; C-n adds ${least(withPopup) - least(without)} ms; the printable key adds ${least(printableWith) - least(without)} ms`);
    expect(least(withPopup) - least(without)).toBeLessThan(20);
    expect(least(printableWith) - least(without)).toBeLessThan(20);
    await evalIn("(completion-at-point-trigger-set t)");
  });

  test("the session: a key of the first popup after the second was opened closes the first and puts nothing in the buffer; the last popup works", { timeout: 90_000 }, async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    // the second client is on the screen BEFORE the first one types (a frame made after a mode was set takes the mode it had)
    tuiB = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tuiB.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(buffer-lin 0)"), "the second client on the screen", tuiB.mark(), 40_000);
    await tuiB.takeKeys();
    await atWord(1, "(buffer-lin");
    tui!.write("\x1f"); // the popup of the first client, the session 1
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the first popup", tui!.mark(), 15_000);
    await tuiB.waitForFrame((f) => popupOn(f).rows.length === 0, "the second client shows no popup of the first", tuiB.mark(), 15_000);
    // the popup of the SECOND client (the session 2, the last one opened), through its frame
    const frames = [...(server as unknown as { frames: Map<string, { id: string }> }).frames.values()];
    const frameOfB = frames.at(-1)!.id;
    await evalIn2(frameOfB, '(progn (editor-set-mode "normal") (cursor-move 0 11) (editor-set-status "") (editor-set-mode "insert") (completion-at-point))');
    await tuiB.waitForFrame((f) => popupOn(f).rows.length > 0, "the second popup", tuiB.mark(), 15_000);
    // the first client presses C-n: its session is not the last one
    tui!.write("\x0e");
    await tui!.waitForFrame((f) => popupOn(f).rows.length === 0, "the stale key closed the first popup", tui!.mark(), 15_000);
    await tuiB.waitForFrame((f) => popupOn(f).rows.length > 0, "the second popup stands", tuiB.mark(), 15_000);
    expect(await str("(buffer-line 0)")).toBe("(buffer-lin 0)"); // nothing was put in the buffer
    // the last popup accepts
    tuiB.write("\x09");
    await tuiB.waitForFrame((f) => popupOn(f).rows.length === 0, "the accept of the last popup", tuiB.mark(), 15_000);
    expect(await str("(buffer-line 0)")).toBe("(buffer-line 0)");
  });

  test("the session: a stale C-/ closes the popup of its own frame and clears nothing of the popup that is the last one, in another frame", { timeout: 90_000 }, async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    tuiB = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tuiB.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(buffer-lin 0)"), "the second client on the screen", tuiB.mark(), 40_000);
    await tuiB.takeKeys();
    await atWord(1, "(buffer-lin");
    tui!.write("\x1f"); // the popup of the first client, the session 1
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the first popup", tui!.mark(), 15_000);
    const frames = [...(server as unknown as { frames: Map<string, { id: string }> }).frames.values()];
    const frameOfB = frames.at(-1)!.id;
    // the popup of the SECOND client (the session 2, the last one opened), through its frame
    await evalIn2(frameOfB, '(progn (editor-set-mode "normal") (cursor-move 0 11) (editor-set-status "") (editor-set-mode "insert") (completion-at-point))');
    await tuiB.waitForFrame((f) => popupOn(f).rows.length > 0, "the second popup", tuiB.mark(), 15_000);
    // the first client presses C-/ (its byte) on a popup that is not the last one: it closes its own popup
    tui!.write("\x1f");
    await tui!.waitForFrame((f) => popupOn(f).rows.length === 0, "the stale C-/ closed the first popup", tui!.mark(), 15_000);
    expect(await str("(buffer-line 0)")).toBe("(buffer-lin 0)");
    // the last popup still works: the second client accepts
    tuiB.write("\x09");
    await tuiB.waitForFrame((f) => popupOn(f).rows.length === 0, "the accept of the last popup", tuiB.mark(), 15_000);
    expect(await str("(buffer-line 0)")).toBe("(buffer-line 0)");
  });

  test("the session: a number is never given to a second popup — a popup opened after one was closed takes a NEW session, and the keys of the first (its number reused) put nothing in the buffer", { timeout: 90_000 }, async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    tuiB = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tuiB.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(buffer-lin 0)"), "the second client on the screen", tuiB.mark(), 40_000);
    await tuiB.takeKeys();
    await atWord(1, "(buffer-lin");
    tui!.write("\x1f"); // A opens: the session 0
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup of A", tui!.mark(), 15_000);
    const frames = [...(server as unknown as { frames: Map<string, { id: string }> }).frames.values()];
    const frameOfB = frames.at(-1)!.id;
    await evalIn2(frameOfB, '(progn (editor-set-mode "normal") (cursor-move 0 11) (editor-set-status "") (editor-set-mode "insert") (completion-at-point))'); // B opens: the session 1
    await tuiB.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup of B", tuiB.mark(), 15_000);
    tuiB.write("\x1f"); // B closes by its key
    await tuiB.waitForFrame((f) => popupOn(f).rows.length === 0, "the popup of B closed", tuiB.mark(), 15_000);
    await evalIn2(frameOfB, "(completion-at-point)"); // B opens again: a NEW session (the number 0 is not given back)
    await tuiB.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup of B opened again", tuiB.mark(), 15_000);
    // A presses Tab: its popup holds the session 0, which is not the session that is live now —
    // the key closes the popup of A and puts NOTHING in the buffer (with the number reused it would accept)
    tui!.write("\x09");
    await tui!.waitForFrame((f) => popupOn(f).rows.length === 0, "the stale Tab closed the popup of A", tui!.mark(), 15_000);
    expect(await str("(buffer-line 0)")).toBe("(buffer-lin 0)");
    await tuiB.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup of B stands", tuiB.mark(), 15_000);
    // the popup that is live accepts
    tuiB.write("\x09");
    await tuiB.waitForFrame((f) => popupOn(f).rows.length === 0 && f.text.includes("(buffer-line 0)"), "the accept of the live popup", tuiB.mark(), 15_000);
    expect(await str("(buffer-line 0)")).toBe("(buffer-line 0)");
  });

  test("the popup of the trigger appears on the frame that typed, and on no other", { timeout: 90_000 }, async () => {
    await open("cap.tlisp", "(buffer-lin 0)\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    tuiB = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tuiB.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("(buffer-lin 0)"), "the second client on the screen", tuiB.mark(), 40_000);
    await tuiB.takeKeys();
    await atWord(1, "(buffer-lin");
    tui!.write("e");
    await tui!.waitForFrame((f) => popupOn(f).rows.length > 0, "the popup on the frame that typed", tui!.mark(), 20_000);
    await tuiB.waitForFrame((f) => popupOn(f).rows.length === 0, "no popup on the other frame", tuiB.mark(), 15_000);
    expect(popupOn(tuiB.frame()).rows.length).toBe(0);
  });
});
