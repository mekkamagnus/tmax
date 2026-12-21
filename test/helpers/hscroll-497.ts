/**
 * @file hscroll-497.ts
 * @description One case of the side-to-side scrolling of issue #497 run in tmax, and the four answers of a case
 * read from a screen. Shared by the comparison tool (`test/fixtures/hscroll-497/compare.ts`), which gives the same
 * case to Neovim and to tmax, and by the tests of the issue. The table of the answers is Neovim's:
 * `test/fixtures/hscroll-497/expected-table.json`.
 *
 * A case is: a text, a width of the text area, a start cursor, keys, and settings. The answers are: the first
 * visible column the editor holds, the cursor's column on the screen, and the characters drawn in the first and
 * the last column of the text area, on the row of the cursor. A case that asks for it (`wholeRows`) also
 * answers every row of the text area.
 *
 * #503: a tab in a line counts to the next multiple of the width of a tab, as in Neovim, and the rows that hold
 * one run in the three files (they were skipped in #497, out of that issue by the rule of its lead).
 */

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { EditorState } from "../../src/core/contracts/editor.ts";
import { tokenizeTerminalInput } from "../../src/core/terminal.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { gutterConfigFromState, gutterDisplayWidth } from "../../src/frontend/render/gutter.ts";
import {
  getCursorScreenOffset, getWrappedCursorColumn, getWrappedCursorRow, renderBufferLines, wordWrapActive,
} from "../../src/frontend/render/buffer-lines.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient } from "./tui-client-pty.ts";
import { stringWidth } from "../../src/frontend/render/width.ts";
import { columnTexts, plainText } from "./terminal-screen.ts";

/** One case. cursorCharIdx is a 0-based CHARACTER index into lines[0]. */
export interface Case {
  id: string;
  lines: string[];
  cursorCharIdx: number;
  /** Keys as Neovim reads them inside `execute "normal! "` (vimscript double-quote escapes allowed). */
  keysNvim: string;
  /** Keys as a terminal receives them (written to the terminal of the tmax client). */
  keysTmax: string;
  /** Extra ex commands for Neovim, e.g. `set sidescroll=5`. */
  settingsNvim?: string;
  /** Extra T-Lisp for tmax, run on the DAEMON editor (settings are read by the render path, which serves the
   *  client from the daemon state). */
  settingsTmax?: string;
  /** Window width in TEXT columns (the `columns` of Neovim are this, plus its column of line numbers when `number`
   *  is set: `nvimColumnsOf`; the text area of tmax is this). Must be >= 12. */
  cols: number;
  /** When set: Neovim shows its line numbers (`set number`): its window is `cols` plus its column of 4 cells
   *  (`numberwidth`, the default of Neovim), as the terminal of tmax in the tests is `cols` plus its gutter (4 cells
   *  with the line numbers on, the default of tmax). For a rule of the WHOLE window: `zL` and `zH` move by half of
   *  it, the column of the numbers counted (Neovim's `nv_zet` halves `w_width_inner`; every other rule of the scroll
   *  takes the text width). Without it the window of Neovim is the text area alone. */
  number?: boolean;
  /** When set: force `wrap` semantics (Neovim `set wrap`; tmax `visual-line-mode`). */
  wrap?: boolean;
  /** When set: the wrap is turned ON in the middle of the case, after `keysNvim` / `keysTmax` and before
   *  `thenKeysNvim` / `thenKeysTmax` — Neovim by `set wrap`, tmax by the keys `WRAP_KEYS` (Neovim sets its first
   *  visible column to 0 the moment 'wrap' is set). */
  wrapAfter?: boolean;
  /** Keys after the wrap was turned on (`wrapAfter`), as `keysNvim` / `keysTmax` are. */
  thenKeysNvim?: string;
  thenKeysTmax?: string;
  /** When set: the row is compared by the first visible column and the PLACE OF THE CURSOR IN THE TEXT alone
   *  (`placeOf`): tmax wraps a long line at word boundaries and Neovim at fixed cells (the wrapper of tmax, from
   *  before #497), so a cursor beyond the first screen row of a wrapped line has another column on the screen. */
  textOnly?: boolean;
  /** When set: the answer also holds every row of the text area (`Answer.rows`) — for a rule that shows on a
   *  row other than the cursor's (a short line under a scrolled one) or on a cell that is neither the first nor
   *  the last of the text area (`<` on both cells of a wide character). */
  wholeRows?: boolean;
  /** Cells of the first row that tmax draws by a decision of the user where Neovim draws text: `[column in the
   *  text area, from 1; text]`. The answer tmax must give is Neovim's answer with these cells (the user,
   *  2026-12-16: a long line that is not scrolled ends in `..>`; Neovim draws text under the two dots). */
  tmaxCells?: Array<[number, string]>;
}

/** What one editor answered for a case. */
export interface Answer {
  firstVisibleCol: string; // state
  cursorScreenCol: string; // 1-based in the text area, or "offscreen"
  firstCell: string; // character drawn in the first text column of the cursor row
  lastCell: string; // character drawn in the last text column
  width?: number; // nvim-only: the width nvim actually ran at (tool validity check)
  /** nvim-only: the line the cursor is on after the keys, from 1 (a key may take it to another line: `3g$`). The
   *  renderer test puts the cursor there; the editor and the client find it by the keys themselves. */
  cursorLine?: number;
  /** nvim-only: the character the cursor is on, from 0, in its line after the keys. */
  cursorChar?: number;
  /** With `wholeRows`: the text area of every row that shows a line of the text, one string a row, from the
   *  first column to the last (blanks to the width); the cell a wide character covers after its first is "". */
  rows?: string[];
}

/** The answers a test compares: those of `Answer`, without the width Neovim ran at. */
/** The answers of the screen a test compares: those of `Answer`, without what only Neovim gives. A row read by the
 *  place of the cursor alone (`Case.textOnly`) is not compared through this type: the editor file asserts its first
 *  visible column and its place (`placeOf`) one by one. */
export type Given = Omit<Answer, "width" | "cursorLine" | "cursorChar">;

/** One row of the table of Neovim: the case and its answer. */
export interface TableRow {
  id: string;
  answer: Answer;
  case: Case;
}

export const readTable = (): TableRow[] =>
  JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/hscroll-497/expected-table.json"), "utf8")) as TableRow[];

/** The column of the line numbers of Neovim when a case gives it one (`number`): `numberwidth`, its default. */
export const NVIM_NUMBER_COLUMN = 4;
/** The `columns` Neovim runs a case at: the text area, plus its column of line numbers when the case gives it one. */
export const nvimColumnsOf = (c: Pick<Case, "cols" | "number">): number => c.cols + (c.number ? NVIM_NUMBER_COLUMN : 0);

/** The keys that turn the wrap on in tmax (`wrapAfter` of a case), as a user types them: `SPC v`, the binding of
 *  `visual-line-mode`. By a KEY, never by T-Lisp run on the editor outside the keys: a mode is a property of the
 *  buffer a session shows, and a key runs in the scope of the frame of that session. Through the real client a
 *  call of `(visual-line-mode)` on the editor of the daemon turned the mode on in ANOTHER buffer, and the case
 *  buffer never wrapped (round 4 of the grading loop). */
export const WRAP_KEYS = " v";

/** The number of characters of a line (a wide character is one; `.length` counts code units). */
export const charactersOf = (line: string): number => [...line].length;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A T-Lisp form run in an editor through the interpreter's synchronous path; fails on the left. */
export const executeTlisp = (editor: Editor, expression: string): TLispValue => {
  const result = editor.getInterpreter().execute(expression);
  if (!Either.isRight(result)) throw new Error(`T-Lisp failed: ${expression}: ${JSON.stringify(result.left)}`);
  return result.right;
};

const numberOrStringOf = (value: TLispValue): string => {
  const v = value as { type?: string; value?: unknown };
  if (v?.type === "number" || v?.type === "string") return String(v.value);
  return JSON.stringify(value);
};

/** A screen as the tests read it: its rows without their codes, and the terminal's cursor on it (from 0). */
export interface Screen {
  rows: string[];
  cursorRow: number;
  cursorCol: number;
}

/** The screen a STATE draws on a terminal of WIDTH columns and HEIGHT rows: the rows the renderer gives, and the
 *  place the terminal client moves the terminal's cursor to (the rule of src/client/tui-client.ts: the wrapped
 *  row and column when the buffer wraps, else the offset of the cursor). */
export const screenOfState = (state: EditorState, width: number, height: number): Screen => {
  const rows = renderBufferLines(state, width, height).map(plainText);
  const cursor = wordWrapActive(state)
    ? { row: getWrappedCursorRow(state, height, width), col: getWrappedCursorColumn(state, width) }
    : getCursorScreenOffset(state, height, width);
  return { rows, cursorRow: cursor.row, cursorCol: cursor.col };
};

/** The screen an EDITOR draws on a terminal of WIDTH columns and HEIGHT rows. */
export const screenOfEditor = (editor: Editor, width: number, height: number): Screen =>
  screenOfState(editor.getState(), width, height);

/** The answers of a case, read on the row of the cursor of a screen. The text area starts at column GUTTER
 *  of the terminal and is TEXTWIDTH columns wide; FIRSTVISIBLECOL is what the editor holds
 *  (`viewport-left-get`). A cell of the last column that a wide character covers and does not start on answers "",
 *  as Neovim's `screenstring` does. With LINECOUNT (a case that asks for whole rows) the answer also holds the
 *  text area of the first LINECOUNT rows of the screen, the rows that show the lines of the text. */
export const answerOf = (screen: Screen, gutter: number, textWidth: number, firstVisibleCol: string, lineCount?: number): Answer => {
  const row = screen.rows[screen.cursorRow];
  if (row === undefined) throw new Error(`the cursor is on no row of the screen (row ${screen.cursorRow}); the screen:\n${screen.rows.map((r) => r.trimEnd()).filter((r) => r).join("\n")}`);
  // the first GUTTER cells of the row: the gutter (` 1 │`), or the mark of a continuation row of a wrapped line
  // (`  ~ `: the same cells, so the text stands at the same columns as on the first row)
  const head = row.slice(0, gutter);
  if (gutter > 0 && !head.endsWith("│") && !/^ *~ *$/.test(head)) {
    throw new Error(`no gutter of ${gutter} cells on the row of the cursor; the row: ${JSON.stringify(row)}`);
  }
  /** The cells of the text area of a row, blanks to the width (a blank cell of a row the terminal cut short is a space). */
  const textArea = (text: string): string[] => {
    const cells = columnTexts(text).slice(gutter, gutter + textWidth);
    while (cells.length < textWidth) cells.push(" ");
    return cells;
  };
  const columns = textArea(row);
  const cellAt = (column: number): string => (column - gutter < columns.length ? columns[column - gutter]! : " ");
  const cursorScreenCol = screen.cursorCol - gutter + 1;
  const whole = lineCount === undefined ? {} : { rows: screen.rows.slice(0, lineCount).map((text) => textArea(text).join("")) };
  return {
    firstVisibleCol,
    cursorScreenCol: cursorScreenCol >= 1 && cursorScreenCol <= textWidth ? String(cursorScreenCol) : "offscreen",
    firstCell: cellAt(gutter),
    lastCell: cellAt(gutter + textWidth - 1),
    ...whole,
  };
};

/** The cells of a row of the text area, one a column: a wide character stands on its first column and leaves an
 *  empty string on the one it covers after it. */
const cellsOf = (text: string): string[] => {
  const out: string[] = [];
  for (const ch of text) {
    const width = stringWidth(ch);
    if (width <= 0) continue;
    out.push(ch);
    for (let i = 1; i < width; i++) out.push("");
  }
  return out;
};

/** What one editor must answer for a case: the answer of Neovim with the cells of `tmaxCells` put on the first
 *  row (the row of the cursor), and on the first and the last cell when one of them is named. */
export const expectedOf = (answer: Answer, c: Pick<Case, "tmaxCells" | "cols">): Answer => {
  const cells = c.tmaxCells;
  if (!cells || cells.length === 0) return answer;
  const out: Answer = { ...answer };
  if (out.rows) {
    const row = cellsOf(out.rows[0] ?? "");
    for (const [column, text] of cells) row[column - 1] = text;
    out.rows = [row.join(""), ...out.rows.slice(1)];
  }
  for (const [column, text] of cells) {
    if (column === 1) out.firstCell = text;
    if (column === c.cols) out.lastCell = text;
  }
  return out;
};

/** The answers of a table row, as a test compares them. */
export const givenOf = (row: TableRow): Given => {
  const { firstVisibleCol, cursorScreenCol, firstCell, lastCell, rows } = expectedOf(row.answer, row.case);
  return { firstVisibleCol, cursorScreenCol, firstCell, lastCell, ...(rows ? { rows } : {}) };
};

/** The place of the cursor in the TEXT after the keys of a row, as Neovim answers it: the line and the character,
 *  both from 0. The editor file reads it for every row: it does not depend on how a line is wrapped on the screen. */
export const placeOf = (row: TableRow): { line: number; column: number } => {
  if (row.answer.cursorLine === undefined || row.answer.cursorChar === undefined) throw new Error(`${row.id}: the table holds no place of the cursor: make the table again`);
  return { line: row.answer.cursorLine - 1, column: row.answer.cursorChar };
};


/** The whole rows of a row's answer, as a test's title says them (a row without its trailing blanks). */
export const rowsSay = (row: TableRow): string => {
  const rows = expectedOf(row.answer, row.case).rows;
  if (!rows) return "";
  const own = row.case.tmaxCells?.length ? ` (the cells ${row.case.tmaxCells.map(([column, text]) => `${column}=${JSON.stringify(text)}`).join(" ")} are the decision of the user, not Neovim's)` : "";
  return `; the rows of the text area ${rows.map((text) => JSON.stringify(text.trimEnd())).join(" ")}${own}`;
};

// ---------- the real client ----------

export interface HscrollSession {
  server: TmaxServer;
  client: PtyTuiClient;
  editor: Editor;
  /** The cells the gutter takes before the text area. */
  gutter: number;
  /** How many keys the daemon's editor has handled since the session started (every key of a client passes there). */
  handled: () => number;
  home: string;
  envHome: string | undefined;
  envAutosave: string | undefined;
}

/** Count the keys the daemon's editor handles. The method through which a key of a client passes is wrapped on
 *  the editor of this process: the wrapper counts and lets the key go on as it was. It answers "has the daemon
 *  handled every key the test wrote?", which the output of the client cannot say (a pending count makes the
 *  client draw the same screen again every 200 ms). */
const countKeysOf = (editor: Editor): (() => number) => {
  let handled = 0;
  const handleKey = editor.handleKey.bind(editor);
  editor.handleKey = async (key: string): Promise<void> => {
    await handleKey(key);
    handled += 1;
  };
  return () => handled;
};

const screenText = (client: PtyTuiClient): string => `${client.frame().text}\n${JSON.stringify(client.cursor())}`;

/** A daemon of this process on SOCKPATH and the real terminal client in a pseudo-terminal whose TEXT area is
 *  TEXTWIDTH columns wide (the terminal is that width plus the gutter of a buffer of fewer than ten lines), on a
 *  private HOME. The keys of a case run in the scope of the client's frame, so the width a command reads is the
 *  client's (#449). */
export const startHscrollSession = async (sockPath: string, textWidth: number, ptyRows = 10): Promise<HscrollSession> => {
  const home = mkdtempSync(join(tmpdir(), "hscroll-497-home-"));
  const envHome = process.env.HOME;
  const envAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
  process.env.HOME = home;
  process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
  let server: TmaxServer | undefined;
  let client: PtyTuiClient | undefined;
  try {
    server = new TmaxServer(sockPath, true);
    await server.start();
    const editor = (server as unknown as { editor: Editor }).editor;
    // a witness buffer with real text BEFORE the client starts: the scratch buffer holds only its message, and the witness
    // key `l` cannot move on an empty line
    executeTlisp(editor, '(progn (buffer-create "witness") (switch-to-buffer "witness") (buffer-insert-at-position 0 0 "witness line") (cursor-move 0 0) nil)');
    const state = editor.getState();
    const gutter = gutterDisplayWidth(1, gutterConfigFromState(state.activeMinorModes, state.config));
    const handled = countKeysOf(editor);
    client = startTuiInPty(sockPath, home, textWidth + gutter, ptyRows);
    await client.waitForFrame(() => true, "the first frame", client.mark(), 30_000);
    return { server, client, editor, gutter, handled, home, envHome, envAutosave };
  } catch (error) {
    await client?.stop();
    if (server) await server.shutdown().catch(() => undefined);
    restoreClientEnv(envHome, envAutosave);
    rmSync(home, { recursive: true, force: true });
    throw error;
  }
};

/** Wait until the daemon's editor has handled KEYS keys more than BEFORE; answers when it first saw that. The
 *  client sends the keys of one write one after the other and draws after each answer, so when the daemon has
 *  handled the last key the keys are done; the frame of that key can still be on its way to the terminal. */
const waitHandled = async (s: HscrollSession, before: number, keys: number, what: string, deadlineMs = 30_000): Promise<number> => {
  const start = Date.now();
  while (s.handled() < before + keys) {
    if (Date.now() - start > deadlineMs) {
      throw new Error(`the daemon handled ${s.handled() - before} of ${keys} keys of ${what} in ${deadlineMs} ms; the screen:\n${screenText(s.client)}`);
    }
    await sleep(20);
  }
  return Date.now();
};

/** How long a screen must stay the same after the daemon handled the last key before it is read (the frame of
 *  that key can come after the answer that says the key is done; a loaded machine hands it over late). */
const SETTLE_MS = 300;

/** Wait until the client shows the same screen (its text and the place of the terminal's cursor) for SETTLE_MS
 *  after the later of HANDLEDAT (when the daemon was seen done with the keys) and the last change of the screen.
 *  The screen is compared, not the output counted: a screen the client draws again unchanged counts as still. */
const waitSettled = async (client: PtyTuiClient, handledAt: number, what: string, deadlineMs = 15_000): Promise<void> => {
  const start = Date.now();
  let last: string | undefined;
  let stableSince = start;
  while (true) {
    const now = Date.now();
    const screen = screenText(client);
    if (screen !== last) {
      last = screen;
      stableSince = now;
    }
    if (now - Math.max(handledAt, stableSince) >= SETTLE_MS) return;
    if (now - start > deadlineMs) {
      throw new Error(`the screen of the client kept changing for ${deadlineMs} ms after the daemon handled ${what}; the screen:\n${screen}`);
    }
    await sleep(20);
  }
};

/** Run one case in the real client: the client opens the case file itself (`:e` — a buffer switched on the
 *  daemon's editor after the client connected is invisible to the client, which renders its own session), the
 *  cursor goes to the start of the case by keys, the settings go to the daemon's editor, the keys go to the
 *  terminal. The cursor on the screen is the terminal's cursor: the client moves it to the cursor of the editor. */
export const runTmaxCase = async (s: HscrollSession, c: Case, caseFile: string): Promise<Answer> => {
  const { client } = s;
  await client.takeKeys();
  // a slice that fits any case width: the frame row can be cut before the tenth character (a case is at least
  // 12 cells). #503: a tab is drawn as the blanks after it (the characters after a tab do not follow it), so the
  // text is the first piece between tabs that is not empty, cut to four characters — a line that begins with a
  // tab gives the text after it (round 1 of #503: an empty text is on every frame, so the wait would pass on the
  // frame before `:e`)
  const head = [...([...c.lines[0]!].slice(0, 8).join("").split("\t").find((piece) => piece !== "") ?? "")].slice(0, 4).join("");
  if (head === "") throw new Error(`${c.id}: its first line has no character that is not a tab in its first eight; the wait for its file needs a text of its own`);
  client.write(`:e ${caseFile}\r`);
  await client.waitForFrame((f) => f.text.includes(head), `the case file of ${c.id}`, client.mark(), 15_000);
  // the cursor to the case's start character: `l` is one CHARACTER per step (#333/#381)
  if (c.cursorCharIdx > 0) {
    client.write(`${c.cursorCharIdx}l`);
    await client.waitForFrame((f) => f.text.includes(`L1 C${c.cursorCharIdx + 1}`), `the cursor on character ${c.cursorCharIdx} of ${c.id}`, client.mark(), 15_000);
  }
  if (c.wrap) executeTlisp(s.editor, "(visual-line-mode)");
  if (c.settingsTmax) executeTlisp(s.editor, c.settingsTmax);

  const sendKeys = async (keys: string): Promise<void> => {
    if (!keys) return;
    const before = s.handled();
    client.write(keys);
    const handledAt = await waitHandled(s, before, tokenizeTerminalInput(keys).length, `${JSON.stringify(keys)} of ${c.id}`);
    await waitSettled(client, handledAt, `${JSON.stringify(keys)} of ${c.id}`);
  };
  await sendKeys(c.keysTmax);
  // the wrap turned on after a scroll: by a KEY, as a user turns it on
  if (c.wrapAfter) await sendKeys(WRAP_KEYS);
  await sendKeys(c.thenKeysTmax ?? "");

  const left = numberOrStringOf(executeTlisp(s.editor, "(viewport-left-get)"));
  const frame = client.frame();
  const cup = client.cursor();
  return answerOf(
    { rows: frame.cells.map((r) => r.map((cell) => cell.text).join("")), cursorRow: cup.row - 1, cursorCol: cup.col - 1 },
    s.gutter,
    c.cols,
    left,
    c.wholeRows ? c.lines.length : undefined,
  );
};

export const stopHscrollSession = async (s: HscrollSession): Promise<void> => {
  await s.client.stop();
  try { await s.server.shutdown(); } catch { /* best effort */ }
  restoreClientEnv(s.envHome, s.envAutosave);
  rmSync(s.home, { recursive: true, force: true });
};
