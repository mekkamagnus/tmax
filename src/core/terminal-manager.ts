/**
 * @file terminal-manager.ts
 * @description Manages PTY-backed terminal instances for shell-mode.
 * Each terminal = PTY (Bun.spawn terminal) + its screen with what it keeps (#681: `TerminalScreen`).
 * @see SPEC-097 RFC-014A
 */

import { spawn, type PTYHandle } from "./pty.ts";
import { DEFAULT_TREE_OPTIONS, NOTHING_TO_END, endProcessTree, realProcessTreeDeps, type ProcessTreeEnd } from "./process-tree.ts";
import { createTerminalScreen, type TerminalScreen } from "./terminal-screen.ts";
import type { KeptRow, ViewLine } from "./terminal-history.ts";

/** A managed terminal instance (PTY + screen buffer + scrollback). */
export interface TerminalInstance {
  id: string;
  pty: PTYHandle;
  /** The screen of the terminal and what it keeps (#681). */
  core: TerminalScreen;
  /** #681: THE door for the output of the program: the bytes its pseudo-terminal wrote, as they came. */
  feed: (data: string) => void;
  alive: boolean;
  /** #498: the end of the process tree, once `shell-kill` or a destroy started it. */
  ending?: Promise<ProcessTreeEnd>;
  /** #811: the folder the terminal was opened in. */
  cwd?: string;
  /** #811: when its program last wrote (the time of its last output); undefined before the first output. */
  lastOutputAt?: number;
  /** #811 piece 1b: the last title a program set on the terminal (an OSC 0 or OSC 2 of its output), kept as it came; undefined before the first. */
  title?: string;
  /** #811 piece 1b: the beginning of a sequence of a title that a chunk of the output cut before its end; it waits for the next chunk. */
  titleTail?: string;
  /** #884: the last progress a program set on the terminal (an OSC 9;4 of its output: the part after `9;`), its characters of control dropped; undefined before the first. */
  progress?: string;
}

/** The end of a sequence of the terminal: BEL, or ST (ESC \). */
const OSC_END = /\x07|\x1b\\/g;
/** A sequence that sets the title: OSC 0 (icon and title) or OSC 2 (the title), ended by BEL or by ST. */
const OSC_TITLE = /^\x1b\][02];/;
/** A sequence that reports a progress: OSC 9 (its payload after `9;`; the rules of herdr read the ones of OSC 9;4). */
const OSC_PROGRESS = /^\x1b\]9;/;
/** The most characters a title or a progress keeps (the cap of herdr: the text is the output of a program). */
const OSC_MAX_CHARS = 256;
/** A payload without its characters of control (the categories Cc), cut at OSC_MAX_CHARS: the sanitizing of herdr. */
const oscPayload = (text: string): string => Array.from(text).filter((ch) => !(ch <= "\x1f" || (ch >= "\x7f" && ch <= "\x9f"))).slice(0, OSC_MAX_CHARS).join("");

/**
 * #811 piece 1b, #884: keep the last title and the last progress a program sets on the terminal. Only a chunk that
 * holds the start of an operating-system command is read; a sequence that the chunk cuts before its end is kept
 * whole for the next one (the tail of the chunk before is put in front of it), at any cut: between the ESC and the
 * bracket too. The screen is fed as before: this reads and keeps nothing else.
 */
const keepOsc = (instance: TerminalInstance, chunk: string): void => {
  let rest = (instance.titleTail ?? "") + chunk;
  instance.titleTail = undefined;
  for (;;) {
    const start = rest.indexOf("\x1b]");
    if (start < 0) {
      // no start in this chunk: an ESC that ends it may be the first byte of one (the bracket comes in the next chunk)
      if (rest.endsWith("\x1b")) instance.titleTail = "\x1b";
      return;
    }
    OSC_END.lastIndex = start;
    const end = OSC_END.exec(rest);
    if (end === null) {
      // no end in this chunk: the start and what follows it wait (a few kilobytes at most: a title is short)
      instance.titleTail = rest.slice(start).slice(-4096);
      return;
    }
    const sequence = rest.slice(start, end.index + end[0].length);
    if (OSC_TITLE.test(sequence)) instance.title = sequence.replace(OSC_TITLE, "").slice(0, -end[0].length);
    // #884: the progress is kept as it came, under the cap of herdr; an empty OSC 9 clears it (a notification does)
    if (OSC_PROGRESS.test(sequence)) instance.progress = oscPayload(sequence.replace(OSC_PROGRESS, "").slice(0, -end[0].length));
    rest = rest.slice(end.index + end[0].length);
  }
};

/** Options a terminal manager is built with. */
export interface TerminalManagerOptions {
  /**
   * #811 piece 3: the daemon names itself to the agents it hosts. When it is set, every terminal's shell gets
   * `TMAX_AGENT_SOCKET` (the socket of the daemon) and `TMAX_AGENT_TERMINAL` (the terminal's id) in its
   * environment, so an agent's hook can report to the daemon that owns its terminal. When it is not set, the
   * environment carries neither, whatever the environment of the editor itself holds (an editor that is not a
   * daemon names nothing, and never the name of another tmax it was started in).
   */
  hookEnv?: { socketPath: string };
}

/**
 * Manages terminal instances. One per terminal window.
 * The editor creates one via createTerminal(), feeds keys via write(),
 * reads rendered output via getVisibleLines(), and destroys via destroy().
 */
export class TerminalManager {
  private terminals = new Map<string, TerminalInstance>();
  /** #681: the views of these terminals: the name of the buffer of a view, and the terminal it shows. */
  readonly views = new Map<string, string>();
  private readonly hookEnv: TerminalManagerOptions["hookEnv"];

  constructor(options: TerminalManagerOptions = {}) {
    this.hookEnv = options.hookEnv;
  }

  /** Create a new terminal (spawns $SHELL in a PTY). Returns the terminal ID. `historyLimit`: how many rows it keeps above its screen. */
  createTerminal(opts?: { cols?: number; rows?: number; cwd?: string; historyLimit?: number }): string {
    // Security: use random ID (not predictable counter) + only spawn $SHELL
    // (no arbitrary command parameter) — see ADR-0195.
    const id = `term-${crypto.randomUUID().slice(0, 8)}`;
    const cols = opts?.cols ?? 80;
    const rows = opts?.rows ?? 24;

    const core = createTerminalScreen(rows, cols, opts?.historyLimit);
    const screen = core.screen;

    // Security (#164 review): only spawn the user's $SHELL — no arbitrary command.
    // If a custom command is needed in future, gate behind an allowlist.
    const pty = spawn({
      cwd: opts?.cwd,
      cols,
      rows,
      // #811 piece 3: the daemon names itself to the agents this terminal hosts; an editor that names nothing
      // takes the two variables AWAY: its own environment may carry those of another tmax it was started in
      env: this.hookEnv
        ? { TMAX_AGENT_SOCKET: this.hookEnv.socketPath, TMAX_AGENT_TERMINAL: id }
        : { TMAX_AGENT_SOCKET: undefined, TMAX_AGENT_TERMINAL: undefined },
    });

    const instance: TerminalInstance = {
      id,
      pty,
      core,
      // #811: the output is also the fact "when did this program last write" (the state of an agent without markers)
      feed: (data: string) => {
        instance.lastOutputAt = Date.now();
        // a chunk that holds an ESC may hold — or begin with its last byte — the start of a sequence of a title
        if (data.includes("\x1b") || instance.titleTail !== undefined) keepOsc(instance, data);
        core.feed(data);
      },
      alive: true,
      cwd: opts?.cwd ?? process.cwd(),
    };

    // The output of the program goes to the screen through ONE door (#681): the parser writes the cells, and the
    // screen keeps each row that leaves the top.
    pty.onOutput(instance.feed);

    pty.onExit((_code) => {
      instance.alive = false;
    });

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
      term.core.resize(cols, rows);
    }
  }

  /**
   * End the process of a terminal and every process it started (#498), and give the promise of
   * that end: it resolves when the tree is gone or a wait passed. The polite signal is
   * `SIGHUP` (an interactive shell ignores `SIGTERM`); `signal` names another one. What is
   * still alive after the grace gets `SIGKILL` (`src/core/process-tree.ts`).
   *
   * From the call the terminal is ended: `alive` is false, nothing more is written to it or
   * resizes it. A terminal whose end was started gives that same end: nothing is sent twice.
   */
  kill(id: string, signal?: string): Promise<ProcessTreeEnd> {
    const term = this.terminals.get(id);
    if (!term) return Promise.resolve(NOTHING_TO_END);
    if (term.alive) {
      term.alive = false;
      // The shell is reached like the processes it started: by its pid, and a signal to it goes
      // only after a look gave its start time (src/core/process-tree.ts, rule 2).
      const pid = term.pty.pid;
      term.ending = endProcessTree(pid, realProcessTreeDeps, signal === undefined ? DEFAULT_TREE_OPTIONS : { ...DEFAULT_TREE_OPTIONS, polite: [signal] });
    }
    return term.ending ?? Promise.resolve(NOTHING_TO_END);
  }

  /** Destroy a terminal: end its process tree, and remove the terminal. */
  destroy(id: string): Promise<ProcessTreeEnd> {
    const end = this.kill(id);
    this.terminals.delete(id);
    return end;
  }

  /** Get a terminal instance. */
  get(id: string): TerminalInstance | undefined {
    return this.terminals.get(id);
  }

  /** Get visible screen lines as PLAIN text (T-Lisp/text consumers). */
  getVisibleLines(id: string): string[] {
    return this.get(id)?.core.screen.cells.map((row) => row.map((c) => c.char).join("")) ?? [];
  }

  /** #202: visible screen lines as ANSI-styled strings (the render path —
   *  colors survive exactly as the child program wrote them). */
  getVisibleStyledLines(id: string): string[] {
    const screen = this.get(id)?.core.screen;
    if (!screen) return [];
    return screen.cells.map((_row, r) => screen.getStyledLine(r));
  }

  /** #681: the lines of the view of a terminal (what it keeps and its live screen), from FROM, at most COUNT. */
  getViewLines(id: string, from: number, count: number): ViewLine[] {
    return this.get(id)?.core.viewLines(from, count) ?? [];
  }

  /** #681: the text of the view of a terminal: its lines joined by a newline. */
  getViewText(id: string): string {
    return this.get(id)?.core.viewText() ?? "";
  }

  /** #681: how many lines the view of a terminal has. */
  viewLineCount(id: string): number {
    return this.get(id)?.core.lineCount() ?? 0;
  }

  /** #681: how many rows a terminal keeps above its screen. */
  keptRowCount(id: string): number {
    return this.get(id)?.core.keptCount() ?? 0;
  }

  /** #681: the rows a terminal keeps above its screen, from FROM, at most COUNT. */
  keptRows(id: string, from: number, count: number): KeptRow[] {
    return this.get(id)?.core.keptRows(from, count) ?? [];
  }

  /** #681: how many whole lines stopped being kept above the screen of a terminal because the limit was reached. */
  linesDropped(id: string): number {
    return this.get(id)?.core.linesDropped() ?? 0;
  }

  /** #681: the program of the terminal asked for the keys of an application (DECCKM): its arrows are ESC O A to ESC O D. */
  applicationCursorKeys(id: string): boolean {
    return this.get(id)?.core.applicationCursorKeys === true;
  }

  /** #681: what tells a view it is behind its terminal: it changes at every output. */
  versionOf(id: string): number {
    return this.get(id)?.core.version ?? -1;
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

  /** Destroy all terminals (an editor that stops, #498). Gives the end of each. */
  destroyAll(): Promise<ProcessTreeEnd[]> {
    return Promise.all(this.list().map((id) => this.destroy(id)));
  }
}
