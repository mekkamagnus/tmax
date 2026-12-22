import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty, type ScreenFrame } from "../helpers/tui-client-pty.ts";
import { connectWithTimeout, testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";
import { captureFrame } from "../../src/render/capture-frame.ts";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import type { Frame } from "../../src/core/contracts/workspace.ts";

/**
 * #807, piece 1 — the popup AT A POINT OF A BUFFER through the REAL client: the daemon of the test's own
 * process on a private socket (never the default socket of the machine), the real terminal client in a
 * pseudo-terminal, a private HOME made BEFORE the editor. The popup is shown by the primitive through the
 * socket; its place is read from what the client writes (the cells of its rows), never from the code.
 *
 * The hard cases of the issue: a cursor mid-line in a buffer with faces, a popup wider than the window, a
 * terminal resized under it. With them: the rule of the keys through a terminal, both painters side by side,
 * two panes, a frame beside a frame.
 */

const COLS = 100, ROWS = 30;
const BAR = "│";
/** The code of the background of the popup (#1a3a6a). */
const POPUP_BG = "\x1b[48;2;26;58;106m";
/** The colour of the bar of the row selected (#f0883e), that of the bar of any other row (#58a6ff) and that
 *  of an annotation (#8b949e). */
const ACCENT = "\x1b[38;2;240;136;62m", BLUE = "\x1b[38;2;88;166;255m", ANNOTATION = "\x1b[38;2;139;148;158m";
const strip = (row: string): string => row.replace(/\x1b\[[0-9;]*m/g, "");
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** A T-Lisp string literal. */
const q = (text: string): string => JSON.stringify(text);
/** The form that says WHAT on the status line, as a T-Lisp string literal (for a key of a popup). */
const say = (what: string): string => q(`(editor-set-status ${q(what)})`);
const onPopup = (cell: { codes: string[] }): boolean => cell.codes.includes(POPUP_BG);

/** Where the popup is on a screen: the rows that hold its bar (a cell `│` painted on the background of the
 *  popup), the column of the bar on the first of them, and what each of its rows holds from its bar. */
function popupOn(frame: ScreenFrame): { rows: number[]; col: number; texts: string[] } {
  const rows: number[] = [];
  const texts: string[] = [];
  let col = -1;
  const lines = frame.text.split("\n");
  frame.cells.forEach((cells, index) => {
    const at = cells.findIndex((cell) => cell.text === BAR && onPopup(cell));
    if (at < 0) return;
    if (rows.length === 0) col = at;
    rows.push(index);
    texts.push((lines[index] ?? "").slice(at).trimEnd());
  });
  return { rows, col, texts };
}
const rowsOf = (frame: ScreenFrame): string[] => frame.text.split("\n").map((row) => row.trimEnd());
/** What the popup itself paints on ROW of a screen: from its bar to its last cell (the text of the buffer
 *  right of it is not in it). */
const boxOn = (frame: ScreenFrame, row: number): string =>
  frame.cells[row]!.slice(popupOn(frame).col, endOfPopupOn(frame, row)).map((cell) => cell.text).join("");
/** The cell after the last cell of the popup on ROW of a screen. */
const endOfPopupOn = (frame: ScreenFrame, row: number): number => 1 + frame.cells[row]!.map(onPopup).lastIndexOf(true);

/** What the daemon of the test lets a test read: its frames and the state each is sent. */
interface Daemon { frames: Map<string, Frame>; frameToEditorState: (frame: Frame) => EditorState }

describe("#807 — the popup at a point, through the real client", () => {
  let server: TmaxServer | undefined;
  let home: string | undefined;
  let vault: string | undefined;
  let previousCwd: string | undefined;
  let tui: ReturnType<typeof startTuiInPty> | undefined;
  let second: RemoteEditor | undefined;
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, shell: process.env.SHELL };
  const daemon = (): Daemon => server as unknown as Daemon;

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "app807-home-"));
    vault = mkdtempSync(join(tmpdir(), "app807-vault-"));
    previousCwd = process.cwd();
    process.env.HOME = home;
    process.env.SHELL = "/bin/sh";
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    process.chdir(vault);
    server = new TmaxServer(testSocketPath("at-point-popup-807"), true);
    await server.start();
  });

  afterEach(async () => {
    await (second as unknown as { abort?: () => void } | undefined)?.abort?.();
    second = undefined;
    await tui?.stop();
    tui = undefined;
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

  /** Opens FILE (of TEXT) in the editor of the daemon before the client starts, then the client on a frame of
   *  its own; answers what evaluates in the editor through the socket (with no frame: the daemon gives the
   *  state of the editor to every frame after it), the client, and the reader. The setup proves itself: the
   *  file is on the screen. */
  async function open(file: string, text: string, waitFor: string): Promise<{ evalIn: (code: string) => Promise<string>; client: ReturnType<typeof startTuiInPty>; observer: RemoteEditor }> {
    writeFileSync(join(vault!, file), text);
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const observer = new RemoteEditor(sockPath);
    await observer.start();
    const evalIn = async (code: string): Promise<string> => String(await (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code }));
    await evalIn(`(find-file "${join(vault!, file)}")`);
    expect(await evalIn("(buffer-current)")).toContain(file);
    tui = startTuiInPty(sockPath, home!, COLS, ROWS);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes(waitFor), "the file on the screen", tui.mark(), 40_000);
    await tui.takeKeys();
    return { evalIn, client: tui, observer };
  }

  /** The frame of the terminal client: the one frame that is the frame of no reader. */
  function frameOfClient(...readers: RemoteEditor[]): Frame {
    const theirs = new Set(readers.map((reader) => (reader as unknown as { _frameId: string })._frameId));
    const found = [...daemon().frames.values()].filter((frame) => !theirs.has(frame.id));
    expect(found.length).toBe(1);
    return found[0]!;
  }

  /** A command of the socket with NO frame at all: one request written on a bare socket (the way `tmax -e`
   *  asks), and the first line of its answer. */
  async function bareEval(sockPath: string, code: string): Promise<unknown> {
    const socket = await connectWithTimeout(sockPath);
    let buffer = "";
    const answer = new Promise<unknown>((resolve, reject) => {
      socket.on("data", (data: Buffer) => {
        buffer += data.toString();
        const at = buffer.indexOf("\n");
        if (at < 0) return;
        socket.end();
        try { resolve(JSON.parse(buffer.slice(0, at))); } catch (error) { reject(error); }
      });
      socket.on("error", reject);
    });
    socket.write(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eval", params: { code } })}\n`);
    return answer;
  }

  test("a cursor mid-line in a buffer with faces: the popup is under the line and its text under the point; C-n and Tab are its keys; a character closes it and goes into the buffer", { timeout: 120_000 }, async () => {
    const sample = [
      "(defmodule editor/example",
      "  (export example-run))",
      "",
      "(defun example-run ()",
      '  "Run the example with the buffer primitives."',
      "  (interactive)",
      '  (let ((table (hashmap "name" "example")))',
      "    (buf",
      "    (buffer-here is the text that stays right of the popup on the row it covers)",
      "",
    ].join("\n");
    const { evalIn, client, observer } = await open("spike.tlisp", sample, "example-run");
    // the rows whole: their cells matter here, their trailing blanks too
    const wholeOf = (frame: ScreenFrame): string[] => frame.text.split("\n");
    const before = wholeOf(client.frame());
    expect([before[7]!.includes("(buf"), before[8]!.includes("buffer-here")]).toEqual([true, true]);
    // faces on the line of the point (a T-Lisp file with its tokens)
    expect(client.frame().cells[7]!.some((cell) => cell.codes.some((code) => code.startsWith("\x1b[38;2;")))).toBe(true);
    // the cursor after `(buf', in the insert state (the way of the spike)
    await evalIn('(progn (cursor-move 7 8) (editor-set-mode "insert"))');
    await client.waitForFrame((f) => f.text.includes("--INSERT--"), "the insert state", client.mark(), 20_000);
    await evalIn(`(popup-at-point-show 7 5 (list (list "buffer-append" "Append text to a buffer") "buffer-clear") 0
      (list (list "C-n" ${say("OWN C-n")}) (list "Tab" ${say("OWN Tab")})))`);
    const shown = await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("buffer-append")), "the popup under the point", client.mark(), 20_000);
    // under the line 8 (the row 7), its bar at the column 7 and its text at the column 9: the cell of the first character of `buf'
    const first = popupOn(shown);
    expect([first.rows, first.col]).toEqual([[8, 9], 7]);
    // its text column is as wide as its longest text (14 cells) and every row is as wide as the box (40): the
    // row with no annotation is padded with blanks on the background of the popup
    expect([boxOn(shown, 8), boxOn(shown, 9)]).toEqual(["│ buffer-append  Append text to a buffer", `│ buffer-clear${" ".repeat(26)}`]);
    expect([endOfPopupOn(shown, 8), endOfPopupOn(shown, 9)]).toEqual([47, 47]);
    // the line of the point is not covered
    expect(rowsOf(shown)[7]).toBe(before[7]!.trimEnd());
    // the text of the rows behind the popup, left of it and right of it, stays on the screen
    const after = wholeOf(shown);
    for (const row of [8, 9]) {
      const end = endOfPopupOn(shown, row);
      expect(end).toBeGreaterThan(9);
      expect([after[row]!.slice(0, 7).trimEnd(), after[row]!.slice(end).trimEnd()]).toEqual([before[row]!.slice(0, 7).trimEnd(), before[row]!.slice(end).trimEnd()]);
    }
    // the row that is selected has the bar of the accent, the other the bar of blue
    expect([shown.cells[8]![7]!.codes.includes(ACCENT), shown.cells[9]![7]!.codes.includes(BLUE)]).toEqual([true, true]);
    // both painters: the capture of the state this frame is sent paints the same rows of the buffer area
    const captured = captureFrame(daemon().frameToEditorState(frameOfClient(observer)), COLS, ROWS).map(strip);
    expect(after.slice(0, ROWS - 1).map((row) => row.trimEnd())).toEqual(captured.slice(0, ROWS - 1).map((row) => row.trimEnd()));
    // C-n is the popup's: its form runs, the popup stays, nothing goes into the buffer
    client.write(String.fromCharCode(14));
    await client.waitForFrame((f) => f.text.includes("OWN C-n") && popupOn(f).rows.length === 2, "the form of C-n", client.mark(), 20_000);
    // Tab is the popup's: no tab goes into the buffer, the editor stays in the insert state
    client.write("\t");
    const afterTab = await client.waitForFrame((f) => f.text.includes("OWN Tab") && popupOn(f).rows.length === 2, "the form of Tab", client.mark(), 20_000);
    expect(rowsOf(afterTab).at(-1)).toMatch(/--INSERT--/);
    // a character is not the popup's: the popup closes before it runs, and the character goes into the buffer
    client.write("x");
    const closed = await client.waitForFrame((f) => f.text.includes("(bufx") && popupOn(f).rows.length === 0, "the popup closed by the character x", client.mark(), 20_000);
    expect(daemon().frameToEditorState(frameOfClient(observer)).atPointPopup ?? null).toBeNull();
    // the line holds the character and no tab; the rows the popup covered are the rows of the buffer again
    expect(await evalIn("(buffer-line 7)")).toBe("    (bufx");
    expect([rowsOf(closed)[8], rowsOf(closed)[9]]).toEqual([before[8]!.trimEnd(), before[9]!.trimEnd()]);
  });

  test("the right edge: a popup that would pass the last cell of the terminal is moved left and its last cell is the last cell; a popup wider than the window takes its whole width and each of its rows is cut", { timeout: 120_000 }, async () => {
    const { evalIn, client } = await open("edge.txt", Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join("\n"), "line 1");
    const edges = Array.from({ length: 10 }, (_, i) => `edge-row-${i + 1}`);
    // the point is at the column 94 of the buffer (the cell 98); a box of 13 cells cannot stand right of it
    await evalIn(`(popup-at-point-show 7 94 (list ${edges.map(q).join(" ")}) 2 (list))`);
    const edge = await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("edge-row-10")), "the popup at the right edge", client.mark(), 20_000);
    expect(popupOn(edge)).toEqual({ rows: Array.from({ length: 10 }, (_, i) => 8 + i), col: 87, texts: edges.map((name) => `│ ${name}`) });
    // its last cell is the last cell of the terminal, on the background of the popup
    const last = edge.cells[8]!.at(-1)!;
    expect([edge.cells[8]!.length, last.text, onPopup(last)]).toEqual([COLS, " ", true]);
    // the third row is the one selected
    expect([edge.cells[8]![87]!.codes.includes(BLUE), edge.cells[10]![87]!.codes.includes(ACCENT)]).toEqual([true, true]);
    // wider than the window: rows of more than 100 cells
    const wide = [
      "a-candidate-whose-name-is-far-longer-than-the-window-can-hold-on-one-of-its-rows-120-cells-wide-exactly-yes",
      "short",
      "another-very-long-candidate-name-that-goes-on-and-on-and-on-and-on-and-on-until-it-is-longer-than-the-window",
    ];
    for (const text of [wide[0]!, wide[2]!]) expect(text.length).toBeGreaterThan(100);
    await evalIn(`(popup-at-point-show 7 5 (list ${wide.map(q).join(" ")}) 0 (list))`);
    const cut = await client.waitForFrame((f) => f.text.includes("a-candidate-whose-name"), "the popup wider than the window", client.mark(), 20_000);
    const popup = popupOn(cut);
    // the bar, a blank and the 98 cells that are left
    expect(popup).toMatchObject({ rows: [8, 9, 10], col: 0 });
    // the bar, a blank and the 98 cells that are left, every row as wide as the window
    expect([8, 9, 10].map((row) => boxOn(cut, row))).toEqual(wide.map((text) => `│ ${text.padEnd(98).slice(0, 98)}`));
    for (const index of popup.rows) expect(cut.cells[index]!.length).toBe(COLS);
  });

  test("no room under the line: the popup goes over it, its last row right above the line, which stays whole", { timeout: 120_000 }, async () => {
    const long = [...Array.from({ length: 59 }, (_, i) => `;; line ${i + 1} of the long file`), "    (buf"].join("\n");
    const { evalIn, client } = await open("long.tlisp", long, ";; line 1 of the long file");
    // the window shows the end of the file (the cursor on its last line, the top at its end): the line 60 is the last row of the buffer area
    await evalIn(`(progn (cursor-move 59 0) (viewport-top-set 31))`);
    const scrolled = await client.waitForFrame((f) => (f.text.split("\n")[28] ?? "").includes("(buf"), "the window at its end", client.mark(), 20_000);
    expect(rowsOf(scrolled)[28]).toContain("(buf");
    await evalIn(`(popup-at-point-show 59 4 (list ${["one", "two", "three"].map(q).join(" ")}) 0 (list))`);
    const over = await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("one")), "the popup over the line", client.mark(), 20_000);
    expect(popupOn(over)).toMatchObject({ rows: [25, 26, 27], col: 6 });
    // the text column is as wide as the longest text (five cells)
    expect([25, 26, 27].map((row) => boxOn(over, row))).toEqual(["│ one  ", "│ two  ", "│ three"]);
    expect(rowsOf(over)[28]).toBe(rowsOf(scrolled)[28]);
  });

  test("the popup follows its point with no key: the window scrolled by a command takes it out of the screen and back in, and a terminal resized under it places it again", { timeout: 120_000 }, async () => {
    const { evalIn, client, observer } = await open("follow.txt", Array.from({ length: 60 }, (_, i) => `line ${i + 1} of the file`).join("\n"), "line 1 of the file");
    await evalIn(`(popup-at-point-show 1 4 (list "tied-to-line-two" "row-two") 0 (list))`);
    await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("tied-to-line-two")), "the popup under the line 2", client.mark(), 20_000);
    // the scroll of a command (a key would close the popup): the cursor leaves the line of the popup, the line 2
    // leaves the window and the popup leaves the screen
    await evalIn(`(progn (cursor-move 40 0) (viewport-top-set 10))`);
    await client.waitForFrame((f) => !f.text.includes("line 2 of the file") && popupOn(f).rows.length === 0, "the popup gone with its line", client.mark(), 20_000);
    expect(daemon().frameToEditorState(frameOfClient(observer)).atPointPopup?.line).toBe(1);
    await evalIn(`(progn (cursor-move 0 0) (viewport-top-set 0))`);
    const back = await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("row-two")), "the popup back under its line", client.mark(), 20_000);
    expect(popupOn(back).rows).toEqual([2, 3]);
    // the terminal resized under it: 100 x 30 to 70 x 20
    const edges = Array.from({ length: 10 }, (_, i) => `edge-row-${i + 1}`);
    await evalIn(`(popup-at-point-show 7 94 (list ${edges.map(q).join(" ")}) 0 (list))`);
    await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("edge-row-10")), "the popup at the edge", client.mark(), 20_000);
    client.resize(70, 20);
    await sleep(1_500);
    let screen = client.frame();
    // under its line still, moved left so that its last cell is the last cell of the new terminal
    expect(popupOn(screen)).toMatchObject({ col: 57, rows: Array.from({ length: 10 }, (_, i) => 8 + i) });
    expect([screen.cells.length, screen.cells[8]!.length]).toEqual([20, 70]);
    // to 70 x 6: the line 7 is no more in the window and nothing is drawn
    client.resize(70, 6);
    await sleep(1_500);
    screen = client.frame();
    expect([screen.cells.length, popupOn(screen).rows.length]).toEqual([6, 0]);
    // a popup of two rows tied to a line that is in the window is drawn under it, inside the rows of the buffer
    await evalIn(`(popup-at-point-show 1 4 (list ${q("tied-to-line-two")} "row-two") 0 (list))`);
    await sleep(1_500);
    screen = client.frame();
    const small = popupOn(screen);
    expect(small).toMatchObject({ rows: [2, 3], col: 6 });
    expect([2, 3].map((row) => boxOn(screen, row))).toEqual(["│ tied-to-line-two", "│ row-two         "]);
    expect(small.rows.every((row) => row < screen.cells.length - 1)).toBe(true);
  });

  test("in two panes side by side the popup stays in the pane of its point: the divider and the pane beside it are not touched", { timeout: 120_000 }, async () => {
    const { evalIn, client } = await open("panes.txt", Array.from({ length: 12 }, (_, i) => `line ${i + 1} of the file`).join("\n"), "line 1 of the file");
    await evalIn(`(progn (cursor-move 2 3) (split-window-right))`);
    const two = await client.waitForFrame((f) => (f.text.split("\n")[3] ?? "").includes(BAR), "two panes on the screen", client.mark(), 20_000);
    // the divider is the column 49 on every row of the buffer area, painted with its own codes
    expect(two.cells.slice(0, -1).every((cells) => cells[49]!.text === BAR && !onPopup(cells[49]!))).toBe(true);
    // a text wider than the pane: the popup takes the pane from its first cell to the divider
    await evalIn(`(popup-at-point-show 2 3 (list ${q("x".repeat(60))} ${q("y".repeat(20))}) 0 (list))`);
    const inPane = await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("xxxxxxxx")), "the popup in the left pane", client.mark(), 20_000);
    const popup = popupOn(inPane);
    expect(popup).toMatchObject({ rows: [3, 4], col: 0 });
    // the pane is 49 cells: the bar, a blank and 47 cells, on each row
    expect([3, 4].map((row) => boxOn(inPane, row))).toEqual([`│ ${"x".repeat(47)}`, `│ ${"y".repeat(20).padEnd(47)}`]);
    for (const index of popup.rows) {
      // the divider and the pane beside it: as they were, cell for cell
      expect(inPane.cells[index]!.slice(49)).toEqual(two.cells[index]!.slice(49));
      expect(inPane.cells[index]!.slice(0, 49).some(onPopup)).toBe(true);
      expect(inPane.cells[index]!.slice(50).some(onPopup)).toBe(false);
    }
    // every other row of the buffer area is as it was, cell for cell
    const others = (frame: ScreenFrame): string => JSON.stringify(frame.cells.slice(0, -1).filter((_, index) => !popup.rows.includes(index)));
    expect(others(inPane)).toBe(others(two));
  });

  test("the count is the last row of the popup, at its right edge, in the colour of an annotation; it is never the row selected", { timeout: 120_000 }, async () => {
    const { evalIn, client } = await open("count.txt", Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join("\n"), "line 1");
    await evalIn(`(popup-at-point-show 11 5 (list "one" "two") 1 (list) "11 of 141")`);
    const frame = await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("11 of 141")), "the popup with its count", client.mark(), 20_000);
    expect(popupOn(frame)).toMatchObject({ rows: [12, 13, 14], col: 7 });
    // the box is eleven cells: each row is as wide as the count
    expect([12, 13, 14].map((row) => boxOn(frame, row))).toEqual(["│ one      ", "│ two      ", "│ 11 of 141"]);
    // the second row is selected (the bar of the accent); the first and the row of the count are not (the bar of blue)
    expect([frame.cells[12]![7]!.codes.includes(BLUE), frame.cells[13]![7]!.codes.includes(ACCENT), frame.cells[14]![7]!.codes.includes(BLUE)]).toEqual([true, true, true]);
    // the nine cells of the count, right of its bar and the blank after it
    expect(frame.cells[14]!.slice(9, 18).map((cell) => cell.text).join("")).toBe("11 of 141");
    expect(frame.cells[14]!.slice(9, 18).every((cell) => cell.codes.includes(ANNOTATION))).toBe(true);
    // the popup is a whole rectangle: the count makes it eleven cells wide, and every cell of its three rows, from
    // its bar to its right edge, is on the background of the popup (no hole right of a row shorter than the box)
    expect([12, 13, 14].map((row) => frame.cells[row]!.slice(7, 18).every(onPopup))).toEqual([true, true, true]);
    // a count wider than the terminal: the popup takes the whole width and the count is cut; the row under it is not touched
    const wide = "c".repeat(120);
    const before = client.frame();
    await evalIn(`(popup-at-point-show 11 5 (list "one" "two") 0 (list) ${q(wide)})`);
    const cut = await client.waitForFrame((f) => popupOn(f).rows.includes(14), "the popup with a count wider than the window", client.mark(), 20_000);
    expect(popupOn(cut)).toMatchObject({ rows: [12, 13, 14], col: 0 });
    expect([cut.cells[12]!.length, cut.cells[13]!.length, cut.cells[14]!.length]).toEqual([COLS, COLS, COLS]);
    expect(boxOn(cut, 14)).toBe(`│ ${wide.slice(0, 98)}`);
    expect(cut.cells[15]!.map((cell) => [cell.text, cell.codes])).toEqual(before.cells[15]!.map((cell) => [cell.text, cell.codes]));
  });

  test("over the row of a message: the terminal client and the capture paint the same row — the popup at its column, the message going on right of it", { timeout: 120_000 }, async () => {
    const { evalIn, client, observer } = await open("message.txt", Array.from({ length: 12 }, (_, i) => `line ${i + 1}`).join("\n"), "line 1");
    const rows = Array.from({ length: 16 }, (_, i) => `row-${i + 1}`);
    // a message of thirty cells; sixteen rows on the line 15 (the row 14) fit neither under nor over it: they are
    // drawn from the row 13, and their last row is the row of the message
    await evalIn(`(editor-set-status "012345678901234567890123456789")`);
    await evalIn(`(popup-at-point-show 14 4 (list ${rows.map(q).join(" ")}) 0 (list))`);
    const frame = await client.waitForFrame((f) => popupOn(f).rows.length === 16, "the popup over the row of the message", client.mark(), 20_000);
    expect(popupOn(frame)).toMatchObject({ col: 6, rows: Array.from({ length: 16 }, (_, i) => 13 + i) });
    // the message to the column of the popup, the box of the last row (eight cells: the longest text is six), the rest of the message
    expect(rowsOf(frame)[28]!.slice(0, 30)).toBe("012345│ row-164567890123456789");
    // every row of the buffer area as the capture of the same state paints it
    const captured = captureFrame(daemon().frameToEditorState(frameOfClient(observer)), COLS, ROWS).map((row) => strip(row).trimEnd());
    expect(rowsOf(frame).slice(0, ROWS - 1)).toEqual(captured.slice(0, ROWS - 1));
  });

  test("a frame that comes after a popup was shown with no frame is given that popup, as it is given the cursor", { timeout: 120_000 }, async () => {
    // no client yet: a command of the socket, with no frame (the daemon gives the state of the editor to the frames to come)
    writeFileSync(join(vault!, "later.txt"), "first line\n");
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    const replied = await bareEval(sockPath, '(progn (find-file "later.txt") (popup-at-point-show 0 4 (list "shown-with-no-frame") 0 (list)))');
    expect(JSON.stringify(replied)).not.toContain("error");
    expect(daemon().frames.size).toBe(0);
    // the frame that comes now holds the popup; it is THAT frame's: a frame that comes after it is given none
    const late = new RemoteEditor(sockPath);
    second = late;
    await late.start();
    expect(late.getEditorState().atPointPopup?.rows.map((row) => row.text)).toEqual(["shown-with-no-frame"]);
    const later = new RemoteEditor(sockPath);
    await later.start();
    expect(later.getEditorState().atPointPopup ?? null).toBeNull();
    await (later as unknown as { abort: () => void }).abort();
  });

  test("a popup belongs to the frame that opened it: a key of another frame neither closes it nor runs a form of it, and that frame is sent no popup", { timeout: 120_000 }, async () => {
    const { evalIn, client, observer } = await open("frames.txt", "first line\nsecond line\n", "first line");
    await evalIn(`(defun frame-opens-a-popup () (popup-at-point-show 0 0 (list ${q("frame-ones-popup")} ${q("second-row")}) 0 (list (list "C-n" ${say("OWN")}) (list "Tab" ${say("OWN")}))))`);
    await evalIn(`(key-bind "M-i" "(frame-opens-a-popup)" "normal")`);
    // the frame of the terminal client opens a popup with one of its own keys (Alt+I: the bytes a terminal sends)
    client.write("\x1bi");
    await client.waitForFrame((f) => popupOn(f).texts.some((text) => text.includes("frame-ones-popup")), "the popup of the first frame", client.mark(), 20_000);
    // a second frame on the same daemon, on the same buffer; its keys are sent with the id of ITS frame
    const sockPath = (server as unknown as { socketPath: string }).socketPath;
    second = new RemoteEditor(sockPath);
    await second.start();
    const keyIn = (key: string): Promise<EditorState> => (second as unknown as { handleKey: (key: string) => Promise<EditorState> }).handleKey(key);
    expect(second.getEditorState().atPointPopup ?? null).toBeNull();
    // A command of the socket which does not touch the popup does not hand the popup the first frame opened by a
    // key to the second frame with the rest of the state of the editor (round 4, finding 1: read from the code,
    // measured after it — the record, M-25): with NO frame named, while the editor still holds it, and with the
    // frame of the reader named
    const sockPathOfFrames = (server as unknown as { socketPath: string }).socketPath;
    expect(JSON.stringify(await bareEval(sockPathOfFrames, '(editor-set-status "a command with no frame")'))).not.toContain("error");
    expect((await second.refreshState()).atPointPopup ?? null).toBeNull();
    expect(daemon().frameToEditorState(frameOfClient(observer, second)).atPointPopup?.rows.map((row) => row.text)).toEqual(["frame-ones-popup", "second-row"]);
    await evalIn('(editor-set-status "a command of the socket")');
    expect((await second.refreshState()).atPointPopup ?? null).toBeNull();
    expect(daemon().frameToEditorState(frameOfClient(observer, second)).atPointPopup?.rows.map((row) => row.text)).toEqual(["frame-ones-popup", "second-row"]);
    // a key the popup names, pressed in the second frame, is a key of that frame alone: C-n moves its cursor down
    const afterCn = await keyIn("C-n");
    expect([afterCn.atPointPopup ?? null, String(afterCn.statusMessage), afterCn.cursorPosition.line]).toEqual([null, expect.not.stringContaining("OWN"), 1]);
    const afterTab = await keyIn("Tab");
    expect([afterTab.atPointPopup ?? null, String(afterTab.statusMessage)]).toEqual([null, expect.not.stringContaining("OWN")]);
    // a character pressed there runs there: it takes the first character of the second line
    const afterX = await keyIn("x");
    expect(afterX.atPointPopup ?? null).toBeNull();
    // the popup of the first frame is open still: on its screen and in the state its frame is sent
    expect(client.frame().text.includes("frame-ones-popup")).toBe(true);
    expect(daemon().frameToEditorState(frameOfClient(observer, second)).atPointPopup?.rows.map((row) => row.text)).toEqual(["frame-ones-popup", "second-row"]);
    // and its own key runs its form there
    client.write(String.fromCharCode(14));
    await client.waitForFrame((f) => f.text.includes("OWN") && popupOn(f).rows.length === 2, "the form of C-n in the first frame", client.mark(), 20_000);
    // what the second frame did is in the buffer, and no tab went into it
    expect(await evalIn("(buffer-line 1)")).toBe("econd line");
    expect(await evalIn("(buffer-line 0)")).toBe("first line");
  });
});
