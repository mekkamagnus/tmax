#!/usr/bin/env bun
/**
 * compare.ts — feeds the SAME case to Neovim 0.11.2 and to tmax, prints both
 * answers (issue #497, step 3). A case is: a text, a window width, a start
 * cursor (a character index on line 1), a key sequence, optional settings.
 * The answer is: the first visible column (state), the cursor column on
 * screen, and the characters drawn in the first and last columns of the
 * cursor's text row.
 *
 * Neovim side: `nvim --headless -u NONE` (no configuration), the case text
 * from the SAME private temp file, `normal!` for the keys, `redraw!`, then
 * json_encode of winsaveview().leftcol, virtcol('.'), wincol(),
 * screenstring(1,1) and screenstring(1,winwidth(0)) written to a private
 * answer file. Neovim's minimum `columns` is 12: case widths must be >= 12.
 *
 * tmax side: an in-process TmaxServer on a PRIVATE socket, the real TUI
 * client in a PTY (the SPEC-422 technique), which opens the SAME case file
 * with `:e` (setup through the client's own session — a buffer switched on
 * the daemon's editor is invisible to a connected client). The cursor is the
 * client's hardware cursor: the last CUP of the frame's output. The text
 * area starts right after the gutter's `│` and its space.
 *
 * Prints a table and exits non-zero on any mismatch.
 */

import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn as spawnPty, type PTYHandle } from "../../../src/core/pty.ts";
import { TmaxServer } from "../../../src/server/server.ts";
import { Either } from "../../../src/utils/task-either.ts";
import type { Editor } from "../../../src/editor/editor.ts";
import type { TLispValue } from "../../../src/tlisp/types.ts";
import { screenCells, cells as rowCells } from "../../helpers/terminal-screen.ts";

const NVIM = "/usr/local/bin/nvim";
const TUI = join(import.meta.dir, "../../../src/client/tui-client.ts");
const REPO = join(TUI, "../../..");
const CLEAR_SCREEN = "\x1b[2J\x1b[H";
const CUP = /\x1b\[(\d+);(\d+)H/g;

/** One case. cursorCharIdx is a 0-based CHARACTER index into lines[0]. */
export interface Case {
  id: string;
  lines: string[];
  cursorCharIdx: number;
  /** Keys as Neovim reads them inside `execute "normal! "` (vimscript double-quote escapes allowed). */
  keysNvim: string;
  /** Keys as a terminal receives them (tmax client PTY write). */
  keysTmax: string;
  /** Extra ex commands for Neovim, e.g. `set sidescroll=5`. */
  settingsNvim?: string;
  /** Extra T-Lisp for tmax, run on the DAEMON editor (settings are read by
   *  the render path, which serves the client from the daemon state). */
  settingsTmax?: string;
  /** Window width in TEXT columns (nvim `columns` = tmax text-area width). Must be >= 12. */
  cols: number;
  /** When set: force `wrap` semantics (Neovim `set wrap`; tmax `visual-line-mode`). */
  wrap?: boolean;
}

/** What one editor answered for a case. */
export interface Answer {
  firstVisibleCol: string; // state
  cursorScreenCol: string; // 1-based in the text area, or "offscreen"
  firstCell: string; // character drawn in the first text column of the cursor row
  lastCell: string; // character drawn in the last text column
  width?: number; // nvim-only: the width nvim actually ran at (tool validity check)
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// ---------- Neovim side ----------

export const runNvim = (c: Case, work: string, caseFile: string): Answer => {
  const answerFile = join(work, `nvim-${c.id}.json`);
  const wrapCmd = c.wrap ? "set wrap" : "set nowrap";
  const settings = c.settingsNvim ? `| ${c.settingsNvim}` : "";
  const byteCol = Buffer.byteLength(c.lines[0]!.slice(0, c.cursorCharIdx)) + 1;
  const script = [
    `edit! ${caseFile}`,
    `set columns=${c.cols}`,
    `${wrapCmd}${settings}`,
    `call cursor(1, ${byteCol})`,
    `execute "normal! ${c.keysNvim}"`,
    `redraw!`,
    `call writefile([json_encode({'leftcol': winsaveview().leftcol, 'virtcol': virtcol('.'), 'wincol': wincol(), 'width': winwidth(0), 'first': screenstring(1, 1), 'last': screenstring(1, winwidth(0))})], '${answerFile}')`,
    `qa!`,
  ].map((line) => `+${line}`);
  const proc = Bun.spawnSync([NVIM, "--headless", "-u", "NONE", ...script], { stdout: "pipe", stderr: "pipe" });
  if ((proc.exitCode ?? 1) !== 0) return { firstVisibleCol: `NVIM-EXIT-${proc.exitCode}`, cursorScreenCol: "", firstCell: "", lastCell: "", width: 0 };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(readFileSync(answerFile, "utf8")) as Record<string, unknown>;
  } catch {
    return { firstVisibleCol: "NVIM-NO-ANSWER", cursorScreenCol: "", firstCell: "", lastCell: "", width: 0 };
  }
  const width = Number(raw.width);
  const wincol = Number(raw.wincol);
  if (width !== c.cols) return { firstVisibleCol: `NVIM-WIDTH-${width}-NOT-${c.cols}`, cursorScreenCol: "", firstCell: "", lastCell: "", width };
  return {
    firstVisibleCol: String(raw.leftcol),
    cursorScreenCol: wincol >= 1 && wincol <= width ? String(wincol) : "offscreen",
    firstCell: String(raw.first),
    lastCell: String(raw.last),
    width,
  };
};

// ---------- tmax side (own PTY client: the helper's construction + cursor tracking) ----------

const executeTlisp = (editor: Editor, expression: string): TLispValue => {
  const result = editor.getInterpreter().execute(expression);
  if (!Either.isRight(result)) throw new Error(`T-Lisp failed: ${expression}: ${JSON.stringify(result.left)}`);
  return result.right;
};
const tlispString = (v: TLispValue): string => {
  const t = v as { type?: string; value?: unknown };
  if (t?.type === "number") return String(t.value);
  if (t?.type === "string") return String(t.value);
  return JSON.stringify(v);
};

interface TuiClient {
  write(key: string): void;
  mark(): number;
  /** The screen now, replayed from the client's last clear. */
  frameText(): { rows: string[]; cells: ReturnType<typeof rowCells>[] };
  /** The hardware cursor's 1-based terminal row and column NOW (the last CUP since the clear). */
  cursor(): { row: number; col: number };
  waitForFrame(predicate: (rows: string[]) => boolean, what: string, mark: number, deadlineMs?: number): Promise<void>;
  stop(): Promise<void>;
}

const startTui = (sockPath: string, home: string, cols: number, rows: number): TuiClient => {
  let raw = "";
  let ended = false;
  const handle: PTYHandle = spawnPty({
    command: "/bin/sh",
    args: ["-c", [
      "exec 3<&0",
      `'${process.execPath}' '${TUI}' -s '${sockPath}' <&3 &`,
      "p=$!",
      "exec 3<&-",
      "trap 'kill -TERM \"$p\" 2>/dev/null' TERM INT HUP",
      "wait \"$p\"",
      "sleep 0.3",
    ].join("\n")],
    cwd: REPO,
    env: { TMAX_SOCKET: sockPath, HOME: home, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647" },
    cols,
    rows,
  });
  handle.onOutput((data: string) => { raw += data; });
  handle.onExit(() => { ended = true; });
  const sinceClear = (): string => {
    const at = raw.lastIndexOf(CLEAR_SCREEN);
    return raw.slice(at < 0 ? 0 : at);
  };
  const frameText = () => {
    const screen = screenCells(sinceClear());
    return { rows: screen.map((r) => r.map((c) => c.text).join("")), cells: screen };
  };
  const cursor = () => {
    const seg = sinceClear();
    let last: { row: number; col: number } | null = null;
    for (const m of seg.matchAll(CUP)) last = { row: Number(m[1]), col: Number(m[2]) };
    return last ?? { row: 0, col: 0 };
  };
  const client: TuiClient = {
    write: (key: string) => { handle.write(key); },
    mark: () => raw.length,
    frameText,
    cursor,
    waitForFrame: async (predicate, what, mark, deadlineMs = 30_000) => {
      const start = Date.now();
      while (true) {
        const current = frameText();
        if (raw.length > mark && predicate(current.rows)) return;
        if (Date.now() - start > deadlineMs) {
          throw new Error(`timed out waiting for ${what}; the screen when the wait ended:\n${current.rows.map((r) => r.trimEnd()).filter((r) => r).join("\n")}`);
        }
        await sleep(20);
      }
    },
    stop: async () => {
      try { handle.kill(); } catch { /* already gone */ }
      const start = Date.now();
      while (!ended && Date.now() - start < 5_000) await sleep(20);
    },
  };
  return client;
};

interface TmaxSession {
  server: TmaxServer;
  client: TuiClient;
  editor: Editor;
  home: string;
  prevHome: string | undefined;
  prevAutosave: string | undefined;
}

const startTmax = async (cols: number): Promise<TmaxSession> => {
  const home = mkdtempSync(join(tmpdir(), "hscroll-compare-home-"));
  const prevHome = process.env.HOME;
  const prevAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
  process.env.HOME = home;
  process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
  const sockPath = `/tmp/tmax-hscroll-compare-${process.pid}-${Date.now()}.sock`;
  const server = new TmaxServer(sockPath, true);
  await server.start();
  const editor = (server as unknown as { editor: Editor }).editor;
  // a witness buffer with real text BEFORE the client starts: the splash
  // buffer is empty, and the witness key `l` cannot move on an empty line
  executeTlisp(editor, '(progn (buffer-create "witness") (switch-to-buffer "witness") (buffer-insert-at-position 0 0 "witness line") (cursor-move 0 0) nil)');
  const client = startTui(sockPath, home, cols + 5, 10); // + gutter headroom (1-digit line numbers: 5 cells); asserted per frame
  await client.waitForFrame(() => true, "first frame", client.mark(), 30_000);
  return { server, client, editor, home, prevHome, prevAutosave };
};

const takeWitnessKeys = async (s: TmaxSession): Promise<void> => {
  for (let attempt = 0; attempt < 20; attempt++) {
    const mark = s.client.mark();
    s.client.write("l");
    const ok = await s.client.waitForFrame((rows) => rows.some((r) => r.includes("L1 C2")), "the witness key l", mark, 1_500).then(() => true, () => false);
    if (ok) {
      const mark2 = s.client.mark();
      s.client.write("h");
      await s.client.waitForFrame((rows) => rows.some((r) => r.includes("L1 C1")), "the witness key h", mark2, 10_000);
      return;
    }
  }
  throw new Error("the client never took a key");
};

const stopTmax = async (s: TmaxSession): Promise<void> => {
  await s.client.stop();
  try { await s.server.shutdown(); } catch { /* best effort */ }
  if (s.prevHome === undefined) delete process.env.HOME;
  else process.env.HOME = s.prevHome;
  if (s.prevAutosave === undefined) delete process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
  else process.env.TMAX_WORKSPACE_AUTOSAVE_MS = s.prevAutosave;
  rmSync(s.home, { recursive: true, force: true });
};

/** The first cell of the TEXT area: right after the gutter's `│` (and one space). */
const firstTextColOf = (cells: ReturnType<typeof rowCells>): number => {
  for (let i = cells.length - 1; i >= 0; i--) {
    if (cells[i]!.text === "│") return i + 2;
  }
  return 0;
};

const cellAt = (cells: ReturnType<typeof rowCells>, idx: number): string => cells[idx]?.text ?? " ";

const runTmaxCase = async (s: TmaxSession, c: Case, caseFile: string): Promise<Answer> => {
  // open the case file through the client's own session (a slice that fits
  // any case width: the frame row can be cut before the 10th character)
  s.client.write(`:e ${caseFile}\r`);
  await s.client.waitForFrame((rows) => rows.some((r) => r.includes(c.lines[0]!.slice(0, 4))), `the case file of ${c.id}`, s.client.mark(), 15_000);
  // cursor to the case's start character: `l` is one CHARACTER per step (#333/#381)
  if (c.cursorCharIdx > 0) {
    s.client.write(`${c.cursorCharIdx}l`);
    await sleep(300);
  }
  if (c.wrap) executeTlisp(s.editor, "(visual-line-mode)");
  if (c.settingsTmax) executeTlisp(s.editor, c.settingsTmax);

  s.client.write(c.keysTmax);
  await sleep(400);

  const leftState = tlispString(executeTlisp(s.editor, "(viewport-left-get)"));
  const { rows, cells } = s.client.frameText();
  const cup = s.client.cursor();
  const cursorRowIdx = cup.row - 1;
  if (cursorRowIdx < 0 || cursorRowIdx >= cells.length) {
    throw new Error(`cursor off the frame of ${c.id} (cup ${JSON.stringify(cup)}); screen: ${JSON.stringify(rows)}`);
  }
  const crCells = cells[cursorRowIdx]!;
  const firstTextCol = firstTextColOf(crCells); // 1-based terminal column of the first text cell
  if (firstTextCol === 0) {
    throw new Error(`no gutter on the cursor row of ${c.id}; row: ${JSON.stringify(crCells.map((x) => x.text).join(""))}`);
  }
  const firstTextIdx = firstTextCol - 1; // 0-based cells index of the first text cell
  const cursorScreenCol = cup.col - firstTextCol + 1;
  return {
    firstVisibleCol: leftState,
    cursorScreenCol: cursorScreenCol >= 1 && cursorScreenCol <= c.cols ? String(cursorScreenCol) : "offscreen",
    firstCell: cellAt(crCells, firstTextIdx),
    lastCell: cellAt(crCells, firstTextIdx + c.cols - 1),
  };
};

// ---------- the table ----------

const same = (a: Answer, b: Answer): boolean =>
  a.firstVisibleCol === b.firstVisibleCol && a.cursorScreenCol === b.cursorScreenCol && a.firstCell === b.firstCell && a.lastCell === b.lastCell;

const show = (a: Answer): string => `L${a.firstVisibleCol} C${a.cursorScreenCol} [${a.firstCell}]..[${a.lastCell}]`;

export const runComparison = async (cases: readonly Case[]): Promise<boolean> => {
  const work = mkdtempSync(join(tmpdir(), "hscroll-compare-work-"));
  let allMatch = true;
  try {
    for (const c of cases) {
      const caseFile = join(work, `case-${c.id}.txt`);
      writeFileSync(caseFile, c.lines.join("\n") + "\n");
      const nvim = runNvim(c, work, caseFile);
      const session = await startTmax(c.cols);
      let tmax: Answer;
      try {
        await takeWitnessKeys(session);
        tmax = await runTmaxCase(session, c, caseFile);
      } finally {
        await stopTmax(session).catch(() => {});
      }
      const ok = same(nvim, tmax);
      if (!ok) allMatch = false;
      console.log(`${ok ? "MATCH " : "FAIL  "} ${c.id}`);
      if (!ok) {
        console.log(`        nvim ${show(nvim)}`);
        console.log(`        tmax ${show(tmax)}`);
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return allMatch;
};

// ---------- the first smoke table (mechanics check) ----------

const SMOKETABLE: readonly Case[] = [
  { id: "short-line-baseline", lines: ["hello"], cursorCharIdx: 2, keysNvim: "0", keysTmax: "0", cols: 20 },
  { id: "zl-one-col", lines: ["abcdefghijklmno"], cursorCharIdx: 9, keysNvim: "zl", keysTmax: "zl", cols: 12 },
  { id: "zh-one-col", lines: ["abcdefghijklmno"], cursorCharIdx: 9, keysNvim: "4zlzh", keysTmax: "4zlzh", cols: 12 },
  { id: "zs-cursor-left", lines: ["abcdefghijklmno"], cursorCharIdx: 8, keysNvim: "zs", keysTmax: "zs", cols: 12 },
  { id: "g-dollar", lines: ["abcdefghijklmno"], cursorCharIdx: 2, keysNvim: "g$", keysTmax: "g$", cols: 12 },
  { id: "cjk-line", lines: ["中文文本很宽确实"], cursorCharIdx: 2, keysNvim: "zl", keysTmax: "zl", cols: 12 },
];


const isMain = import.meta.main;
if (isMain) {
  const ok = await runComparison(SMOKETABLE);
  process.exit(ok ? 0 : 1);
}
