/**
 * @file terminal-manager.ts
 * @description Manages PTY-backed terminal instances for shell-mode.
 * Each terminal = PTY (Bun.spawn terminal) + ANSI parser + screen buffer + scrollback.
 * @see SPEC-097 RFC-014A
 */

import { spawn, type PTYHandle } from "./pty.ts";
import { ScreenBuffer, type ScreenOp } from "./screen-buffer.ts";
import { ANSIParser } from "../syntax/ansi-parser.ts";
import { createScrollbackBuffer, addLine, getVisibleLines, type ScrollbackBufferState } from "./scrollback.ts";
import { statSync } from "node:fs";
import type { TerminalOwner } from "./terminal-owner.ts";

/** What a terminal is, as a program reads it (#365). */
export interface TerminalInfo {
  id: string;
  pid: number;
  alive: boolean;
  /** The command and its arguments; `$SHELL` and nothing for a terminal of `SPC !`. */
  command: string;
  args: string[];
  cwd: string;
  cols: number;
  rows: number;
  /** Who started it: the calls, or the frame whose keyboard did. */
  owner: TerminalOwner;
}

/** How long a process that was asked to end keeps the chance to end by itself. */
const END_GRACE_MS = 1000;

/** Is the path a folder that is there? Anything else is not a folder to run in. */
const isDirectory = (path: string): boolean => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

/** What a call may give when it starts a terminal. */
export interface CreateTerminalOptions {
  cols?: number;
  rows?: number;
  cwd?: string;
  /** #365: the command to run, with its arguments. Without it `$SHELL` runs. */
  command?: string;
  args?: string[];
  /** #365: who starts the terminal. The calls, when it is not said. */
  owner?: TerminalOwner;
}

/** The end of a wait: a match, or the reason there is none. */
export interface TerminalWait {
  met: boolean;
  reason?: "timeout" | "exited";
}

/** The longest wait a call may ask for (#365): the client of today gives up
 *  on a request after 30 s. A longer wait is several calls. */
export const TERMINAL_WAIT_MAX_MS = 30000;
/** The wait a call gets when it names no time (#365). */
export const TERMINAL_WAIT_DEFAULT_MS = 10000;

/** A wait that is open on a terminal. */
interface OpenWait {
  test: () => TerminalWait | undefined;
  resolve: (result: TerminalWait) => void;
  timer: ReturnType<typeof setTimeout>;
}

/** A managed terminal instance (PTY + screen buffer + scrollback). */
export interface TerminalInstance {
  id: string;
  pty: PTYHandle;
  screen: ScreenBuffer;
  scrollback: ScrollbackBufferState;
  parser: ANSIParser;
  alive: boolean;
  /** #365: the command, the folder and the owner of the terminal. */
  readonly command: string;
  readonly args: readonly string[];
  cwd: string;
  readonly owner: TerminalOwner;
  /** #365: the waits open on this terminal. */
  readonly waits: Set<OpenWait>;
  /** #365: Bun recorded the exit of the process. From then on its number may be another's: it is never signalled again. */
  exited: boolean;
  /**
   * #365: a graceful end is under way (the process was asked to end, and
   * Bun has not recorded its exit). The handle of its making-to-end is the
   * evidence, and it stays after the making-to-end has gone out: the exit of
   * the process is what clears it. One to a terminal.
   */
  endUnderWay?: ReturnType<typeof setTimeout>;
}

/**
 * Manages terminal instances. One per terminal window.
 * The editor creates one via createTerminal(), feeds keys via write(),
 * reads rendered output via getVisibleLines(), and destroys via destroy().
 */
export class TerminalManager {
  private terminals = new Map<string, TerminalInstance>();

  /**
   * @param defaultSize - The size of the editor, for a terminal that names none.
   *  A terminal takes the whole frame under the status line, so it is one row
   *  shorter than the editor.
   * @param startProcess - What starts a process on a terminal. The real one
   *  (`spawn` of pty.ts) unless a test puts a handle of its own in its place:
   *  the whole path of a terminal is the same then, only the process is
   *  replaced.
   */
  constructor(
    private readonly defaultSize: () => { width: number; height: number } = () => ({ width: 80, height: 24 }),
    private readonly startProcess: typeof spawn = spawn,
  ) {}

  /** Create a new terminal (spawns $SHELL, or the command given, in a PTY). Returns the terminal ID. */
  createTerminal(opts?: CreateTerminalOptions): string {
    // Security: use random ID (not predictable counter) — see ADR-0195. A
    // command other than $SHELL is #365 (ADR-0331): the terminal takes the
    // command as an array, never through a shell.
    const id = `term-${crypto.randomUUID().slice(0, 8)}`;
    const size = this.defaultSize();
    const cols = opts?.cols ?? size.width;
    const rows = opts?.rows ?? Math.max(1, size.height - 1);
    const owner = opts?.owner ?? "call";
    const command = opts?.command;
    const args = opts?.args ?? [];
    if (command !== undefined && (typeof command !== "string" || command === "")) {
      throw new Error("createTerminal: the command must be a non-empty string");
    }
    if (!Array.isArray(args) || args.some((arg) => typeof arg !== "string")) {
      throw new Error("createTerminal: every argument must be a string");
    }
    if (opts?.cwd !== undefined && !isDirectory(opts.cwd)) {
      throw new Error(`createTerminal: no such folder: ${opts.cwd}`);
    }

    const screen = new ScreenBuffer(rows, cols);
    const scrollback = createScrollbackBuffer(50000);

    // The ANSI parser writes parsed ops to the screen buffer
    const parser = new ANSIParser((op: ScreenOp) => {
      // Handle cursorMove with row=-1 (current row, from CR/CHA) or col=-1
      // (current col, from VPA). The screen buffer can't handle -1 values.
      if (op.type === "cursorMove") {
        screen.apply({
          type: "cursorMove",
          row: op.row === -1 ? screen.cursor.row : op.row,
          col: op.col === -1 ? screen.cursor.col : op.col,
        });
        return;
      }
      screen.apply(op);
    });

    const pty = this.startProcess({
      command,
      args: args as string[],
      cwd: opts?.cwd,
      cols,
      rows,
    });

    const instance: TerminalInstance = {
      id,
      pty,
      screen,
      scrollback,
      parser,
      alive: true,
      command: command ?? process.env.SHELL ?? "/bin/sh",
      args,
      cwd: opts?.cwd ?? process.cwd(),
      owner,
      waits: new Set(),
      exited: false,
    };

    // Wire PTY output → ANSI parser → screen buffer
    pty.onOutput((data: string) => {
      parser.feed(data);
      // Also feed scrollback (line-based history for search/scrollback view)
      const newLines = data.split("\n");
      for (const line of newLines) {
        if (line.trim()) addLine(scrollback, line);
      }
      // #365: every wait looks at the screen as it is now.
      this.settleWaits(instance);
    });

    pty.onExit((_code) => {
      // The terminal reports the end of its output. It is not the record of
      // the exit of the process (#351: its code is a status of the terminal).
      this.markEnded(instance);
    });
    // The process itself: Bun's record of its exit is what says that its
    // number can be another's from now on. It ends the making-to-end, so that
    // no signal follows a process that is gone (#365).
    void pty.exited.then(
      () => {
        instance.exited = true;
        this.clearEndTimer(instance);
        this.markEnded(instance);
      },
      () => {
        // The promise of the exit itself failed: nothing more is known here.
      },
    );

    this.terminals.set(id, instance);
    return id;
  }

  /** Write input to a terminal's PTY. */
  write(id: string, data: string): void {
    const term = this.terminals.get(id);
    if (term?.alive) term.pty.write(data);
  }

  /** Resize a terminal's PTY + screen buffer. */
  resize(id: string, cols: number, rows: number): void {
    const term = this.terminals.get(id);
    if (term?.alive) {
      term.pty.resize(cols, rows);
      term.screen.resize(rows, cols);
    }
  }

  /**
   * End a terminal's process. The terminal is marked ended at once.
   *
   * Every signal goes through one door, `PTYHandle.kill`: nothing is sent to
   * a process whose exit Bun has recorded, because its number may be
   * another's from then on. Here, such a process is not even asked.
   *
   * Without a signal, the process is asked to end the way a terminal that
   * closes asks (SIGHUP: a shell saves its history and goes): a GRACEFUL END
   * is under way. A process that has not exited `END_GRACE_MS` later is made
   * to end (SIGKILL). The end is sure. While a graceful end is under way, from
   * the request until the exit of the process, no other request signals
   * anything more, whether or not it names a signal: there is one
   * making-to-end to a terminal, and the exit of the process cancels it.
   * With a signal named when no end is under way, that signal alone is sent:
   * it is one request, it starts no graceful end, and nothing follows it.
   * @param id - The terminal
   * @param signal - The signal to send, when the caller names one
   */
  kill(id: string, signal?: string): void {
    const term = this.terminals.get(id);
    if (!term) return;
    // The process is gone: its number may be another's. Nothing is asked and nothing is scheduled.
    if (term.pty.hasExited()) {
      this.markEnded(term);
      return;
    }
    // A graceful end is under way: let it finish.
    if (term.endUnderWay !== undefined) {
      this.markEnded(term);
      return;
    }
    // Through the one door of every signal.
    term.pty.kill(signal ?? "SIGHUP");
    this.markEnded(term);
    if (signal === undefined) {
      const timer = setTimeout(() => {
        // The door asks Bun's record again, at the moment of the signal. The
        // handle is kept: it is the evidence that an end is under way.
        term.pty.kill("SIGKILL");
      }, END_GRACE_MS);
      // The timer does not keep the editor alive.
      timer.unref?.();
      term.endUnderWay = timer;
    }
  }

  /** No end is under way any more: the process exited. The making-to-end is dropped with it. */
  private clearEndTimer(term: TerminalInstance): void {
    if (term.endUnderWay === undefined) return;
    clearTimeout(term.endUnderWay);
    term.endUnderWay = undefined;
  }

  /** The end of a terminal: no key reaches it, and no wait stays open. The screen is looked at once more first: the last row an ending process printed is found. */
  private markEnded(term: TerminalInstance): void {
    term.alive = false;
    this.settleWaits(term);
    this.endWaits(term);
  }

  /** What a terminal is, for a program. */
  info(id: string): TerminalInfo | undefined {
    const term = this.terminals.get(id);
    if (!term) return undefined;
    return {
      id: term.id,
      pid: term.pty.pid,
      alive: term.alive,
      command: term.command,
      args: [...term.args],
      cwd: term.cwd,
      cols: term.screen.cols,
      rows: term.screen.rows,
      owner: term.owner,
    };
  }

  /** The rows of the screen as plain text, the blanks at the end of a row cut. */
  getTextLines(id: string): string[] {
    return this.getVisibleLines(id).map((row) => row.trimEnd());
  }

  /**
   * Wait for a row of the screen to hold a text (#365). The screen is looked
   * at when the call comes and at every piece of output after; the event
   * loop is free meanwhile. The wait ends with a match, with the time, when
   * the process ends, or when the terminal is gone.
   *
   * The screen is looked at before the question "has the process ended?" is
   * asked: the last output of a process is on its screen, and a row that is
   * there is found after the process ended too.
   * @param id - The terminal
   * @param text - A plain text that must be in one row
   * @param timeoutMs - The time of the wait
   * @returns A match with its row and column, or the reason there is none
   */
  wait(id: string, text: string, timeoutMs: number): Promise<TerminalWait & { row?: number; column?: number }> {
    return this.waitWith(id, (row) => row.indexOf(text), timeoutMs);
  }

  /**
   * Wait for a row of the screen to satisfy a finder (#365): the finder gives
   * the column of the match in a row, or -1. A regular expression is a finder.
   * @param id - The terminal
   * @param find - The column of the match in a row, or -1
   * @param timeoutMs - The time of the wait
   * @returns A match with its row and column, or the reason there is none
   */
  waitWith(
    id: string,
    find: (row: string) => number,
    timeoutMs: number,
  ): Promise<TerminalWait & { row?: number; column?: number }> {
    const term = this.terminals.get(id);
    return new Promise((resolve) => {
      if (!term) {
        resolve({ met: false, reason: "exited" });
        return;
      }
      const test = (): TerminalWait | undefined => this.findInScreen(term, find);
      const now = test();
      if (now) {
        resolve(now);
        return;
      }
      if (!term.alive) {
        // The process ended and the row is not on the screen it left.
        resolve({ met: false, reason: "exited" });
        return;
      }
      const open: OpenWait = {
        test,
        resolve,
        timer: setTimeout(() => {
          term.waits.delete(open);
          resolve({ met: false, reason: "timeout" });
        }, timeoutMs),
      };
      term.waits.add(open);
    });
  }

  /** The first row of the screen that holds the text, with its column; undefined when no row does. */
  findOnScreen(id: string, text: string): { row: number; column: number } | undefined {
    const term = this.terminals.get(id);
    return term ? this.findInScreen(term, (row) => row.indexOf(text)) : undefined;
  }

  /** The first row of the screen where the finder gives a column, or undefined. */
  private findInScreen(
    term: TerminalInstance,
    find: (row: string) => number,
  ): TerminalWait & { row: number; column: number } | undefined {
    const rows = this.getTextLines(term.id);
    for (let row = 0; row < rows.length; row++) {
      const column = find(rows[row]!);
      if (column >= 0) return { met: true, row, column };
    }
    return undefined;
  }

  /** Answer every wait whose row is on the screen now. */
  private settleWaits(term: TerminalInstance): void {
    for (const open of term.waits) {
      const found = open.test();
      if (found) {
        clearTimeout(open.timer);
        term.waits.delete(open);
        open.resolve(found);
      }
    }
  }

  /** Answer every open wait: the process ended, or the terminal is gone. */
  private endWaits(term: TerminalInstance): void {
    for (const open of term.waits) {
      clearTimeout(open.timer);
      open.resolve({ met: false, reason: "exited" });
    }
    term.waits.clear();
  }

  /**
   * End a terminal and remove it from the list (#365). The process is ended
   * as `kill` ends it, and sure: the making-to-end, when there is one, goes
   * on after the terminal left the list, and the exit of the process cancels
   * it. A terminal that is not there is nothing to do.
   */
  forget(id: string): void {
    const term = this.terminals.get(id);
    if (!term) return;
    this.kill(id);
    this.terminals.delete(id);
  }

  /**
   * Destroy a terminal: its process is ended as `kill` ends it (the same
   * door, the same one request while an end is under way, nothing asked for a
   * process that is gone), and the terminal is removed.
   */
  destroy(id: string): void {
    const term = this.terminals.get(id);
    if (!term) return;
    this.kill(id);
    this.terminals.delete(id);
  }

  /** Get a terminal instance. */
  get(id: string): TerminalInstance | undefined {
    return this.terminals.get(id);
  }

  /** Get visible screen lines as PLAIN text (T-Lisp/text consumers). */
  getVisibleLines(id: string): string[] {
    const term = this.terminals.get(id);
    if (!term) return [];
    const lines: string[] = [];
    for (let r = 0; r < term.screen.rows; r++) {
      lines.push(term.screen.getLine(r));
    }
    return lines;
  }

  /** #202: visible screen lines as ANSI-styled strings (the render path —
   *  colors survive exactly as the child program wrote them). */
  getVisibleStyledLines(id: string): string[] {
    const term = this.terminals.get(id);
    if (!term) return [];
    const lines: string[] = [];
    for (let r = 0; r < term.screen.rows; r++) {
      lines.push(term.screen.getStyledLine(r));
    }
    return lines;
  }

  /** Get scrollback lines (for terminal-normal mode scrollback view). */
  getScrollbackLines(id: string, offset: number, count: number): string[] {
    const term = this.terminals.get(id);
    if (!term) return [];
    return getVisibleLines(term.scrollback, count);
  }

  /** Check if a terminal is alive. */
  isAlive(id: string): boolean {
    const term = this.terminals.get(id);
    return term?.alive ?? false;
  }

  /** List all terminal IDs. */
  list(): string[] {
    return [...this.terminals.keys()];
  }

  /** Destroy all terminals (cleanup on shutdown). */
  destroyAll(): void {
    for (const id of this.terminals.keys()) {
      this.destroy(id);
    }
  }
}
