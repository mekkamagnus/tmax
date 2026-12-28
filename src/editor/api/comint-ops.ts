/**
 * @file comint-ops.ts
 * @description Command-interpreter operations: spawn subprocesses via Bun.spawn
 * pipes (NOT full PTY), accumulate output in editor buffers, manage history. The end of the input of a program is
 * the closing of the pipe it reads (#523).
 * @see SPEC-099 #165, SPEC-523
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNil, createString, createBoolean, createNumber, createList } from "../../tlisp/values.ts";
import type { TextBuffer } from "../../core/contracts/buffer.ts";
import { runModel, readModelField, type EditorModelAccess } from "./state-context.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import { createValidationError, AppError } from "../../error/types.ts";
import { existsSync, statSync } from "node:fs";
import { endProcessTree, realProcessTreeDeps } from "../../core/process-tree.ts";

/** A console (#909): what its buffer runs. No program waits on the input; each input line runs the command once. */
interface Console {
  command: string;
  args: string[];
  dir: string;
  /** The commands run one at a time: a line given while one runs waits here. */
  queue: Promise<void>;
  /** A line the command wrote, and the code it ended with, said to the editor. */
  output: (line: string) => void;
  exit: (code: number) => void;
}

/** A managed comint process instance. */
interface ComintInstance {
  bufferName: string;
  proc: ReturnType<typeof Bun.spawn> | null;
  alive: boolean;
  exitCode: number | null;
  history: string[];
  historyIndex: number;
  /**
   * What Enter does on an EMPTY input line of the buffer is the program's (#948): a program that waits on what it is
   * sent (a REPL, which `run` starts) receives the empty line; a console runs one command by input line and an empty
   * line runs nothing (`openConsole`). Read by the module through the primitive `comint-sends-empty-line-p`.
   */
  sendsEmptyLine: boolean;
  /**
   * The end of the input was sent (#523): the pipe the program reads is closed, and nothing more is written to it.
   * Measured on Bun 1.4.5: a write after the end throws nothing and writes nothing, so the manager alone knows it.
   */
  inputClosed: boolean;
  /**
   * Gives what the two streams of the program hold, marked provisional (#525). Called when an input, or its end, is sent: what the
   * program wrote before it read that is never the beginning of a line it wrote after.
   */
  giveHeld?: () => void;
  /** Set for a console (#909): a buffer of comint whose program is run once by input line. */
  console?: Console;
}

/**
 * How long a tail (what a stream wrote after its last end of line) waits for more on its stream before it is shown (#525). The pause is
 * also what keeps the order of the two streams in what they wrote in one burst: a result written on one stream and the prompt that
 * follows it on the other (Python writes both in the same millisecond), because a line waits for nothing and a tail waits for the pause.
 */
const TAIL_PAUSE_MS = 50;

/**
 * What the two readers of the streams of ONE program share (#525): each hands over how to give what its stream holds, and a reader
 * gives what the OTHER stream holds before it gives a line.
 */
type Held = { register: (which: "out" | "err", give: () => void) => void; giveOthers: (which: "out" | "err") => void };

/** What the reader of a stream gives: the text, the stream it came from (null for the command of a console), and whether it is a tail. */
type StreamText = (text: string, stream: "out" | "err" | null, provisional: boolean) => void;

/**
 * Read a stream of a program to its end (#525). Every character of the stream is given ONCE. A line is no longer held back until it
 * ends: when nothing more came on the stream for TAIL_PAUSE_MS, what the stream wrote since its last end of line and was not given yet is
 * given, marked provisional (a tail); when more of it comes, that again, the same way; when its end of line comes, the rest of the line is
 * given once as a line (nothing, when all of it was given already). A part still there when the stream is closed is given as a line. A tail
 * of zero characters is never given. With WHICH null (a console: its command is run once by line) nothing is given provisionally: as before
 * the piece.
 *
 * What the stream holds is also given at once when an input is sent to the program (`giveHeld` of the instance), and before a LINE
 * comes from the OTHER stream (`held.giveOthers`): nothing the program wrote BEFORE it read an input, or before it wrote that line, can
 * be the beginning of a line it wrote after. Without the first two prompts of Python met in one text when an input was sent inside
 * the pause (`>>> >>> ` on one line under the answer); without the second they met the same way when the input was sent before Python
 * wrote its first prompt (measured 2026-12-28: the rows of the real client typed `1+1` at once after the banner; M-32 of RECORD-523).
 * A tail that grows is one stream alone, with nothing between its pieces: that is what the pause still joins.
 * Resolves when the stream is closed.
 */
const readLines = async (
  stream: ReadableStream<Uint8Array> | null,
  online: StreamText,
  which: "out" | "err" | null,
  held: Held,
): Promise<void> => {
  if (!stream) return;
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const give = (): void => {
    if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
    const more = buf;
    buf = "";
    if (more !== "") online(more, which, true);
  };
  const arm = (): void => {
    if (which === null || buf === "") return;
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(give, TAIL_PAUSE_MS);
    // the pause must not keep the editor alive
    timer.unref?.();
  };
  // a console holds its text until the line ends: nothing to give at a send
  if (which !== null) held.register(which, give);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      for (let cut = buf.indexOf("\n"); cut >= 0; cut = buf.indexOf("\n")) {
        if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
        // what the other stream wrote before this line is given first
        if (which !== null) held.giveOthers(which);
        // the rest of the line: what was not given yet
        online(buf.slice(0, cut), which, false);
        buf = buf.slice(cut + 1);
      }
      arm();
    }
    if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
    // what was given already (a tail that was shown) is not given again: nothing is left to give when buf is empty; what the other
    // stream wrote before this part is given first
    if (buf !== "") { if (which !== null) held.giveOthers(which); online(buf, which, false); }
  } catch { /* stream closed */ }
};

/** Manages comint process instances. One per comint buffer. */
export class ComintManager {
  private instances = new Map<string, ComintInstance>();

  /** Map of buffer-name → instance for quick lookup. */

  /** Spawn a subprocess in the working folder of the editor, with the environment of the
   * editor, and accumulate its output in a buffer. Returns the name of the buffer. */
  run(
    command: string,
    args: string[],
    bufferName: string,
    onOutput: (bufferName: string, line: string, stream?: "out" | "err", provisional?: boolean) => void,
  ): string {
    // Kill existing instance with same buffer name
    this.kill(bufferName);

    const proc = Bun.spawn([command, ...args], {
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
    });

    const instance: ComintInstance = {
      bufferName,
      proc,
      alive: true,
      exitCode: null,
      history: [],
      historyIndex: -1,
      sendsEmptyLine: true,
      inputClosed: false,
    };

    // Read stdout + stderr → onOutput callback: a line as its end of line comes, with its stream; a tail after its pause, marked
    // provisional (#525); what a stream holds is given when an input is sent (giveHeld of the instance)
    const givers = new Map<"out" | "err", () => void>();
    const held: Held = {
      register: (which, give) => { givers.set(which, give); },
      giveOthers: (which) => { for (const [stream, give] of givers) if (stream !== which) give(); },
    };
    instance.giveHeld = (): void => { for (const give of givers.values()) give(); };
    void readLines(proc.stdout as ReadableStream<Uint8Array>, (line, stream, provisional) => onOutput(bufferName, line, stream ?? undefined, provisional), "out", held);
    void readLines(proc.stderr as ReadableStream<Uint8Array>, (line, stream, provisional) => onOutput(bufferName, line, stream ?? undefined, provisional), "err", held);

    // Track exit
    (async () => {
      const code = await proc.exited;
      instance.alive = false;
      instance.exitCode = code;
      instance.proc = null;
    })();

    this.instances.set(bufferName, instance);
    return bufferName;
  }

  /**
   * #909: open a console of COMMAND in the buffer NAME. Each input line runs COMMAND once, with ARGS and then the
   * words of the line as its arguments, in the folder DIR. Nothing is started until a line comes. OUTPUT is given
   * each line the command writes (its two streams as one); EXIT is given the code each command ended with.
   */
  openConsole(
    command: string,
    args: string[],
    dir: string,
    bufferName: string,
    output: (line: string) => void,
    exit: (code: number) => void,
  ): void {
    this.kill(bufferName);
    this.instances.set(bufferName, {
      bufferName,
      proc: null,
      alive: true,
      exitCode: null,
      history: [],
      historyIndex: -1,
      sendsEmptyLine: false,
      inputClosed: false,
      console: { command, args, dir, queue: Promise.resolve(), output, exit },
    });
  }

  /** #909: one line of the console INST runs its command once, after the command before it has ended. */
  private runLine(inst: ComintInstance, words: string[]): void {
    const console = inst.console;
    if (console === undefined) return;
    // Said while the console is this instance: a console that was closed is told nothing more.
    const open = (): boolean => this.instances.get(inst.bufferName) === inst;
    console.queue = console.queue.then(async () => {
      // the console was closed while the line waited: nothing runs
      if (!open()) return;
      // The command is started through `exec` of /bin/sh with its error output on the stream of its output (Bun
      // 1.4.5 has no stream shared by the two: measured). The shell reads no word of the line (they are its
      // parameters) and is replaced by the command at once: the pid is the command's. A program that is not on
      // the PATH gives the words of the shell and the code 127.
      let proc: ReturnType<typeof Bun.spawn>;
      try {
        proc = Bun.spawn(["/bin/sh", "-c", 'exec "$@" 2>&1', "sh", console.command, ...console.args, ...words], {
          cwd: console.dir,
          // the command reads nothing of what the editor typed: a question it asks gets no answer
          stdin: "ignore",
          stdout: "pipe",
          stderr: "ignore",
          // the environment of the editor AS IT STANDS. Measured on Bun 1.4.5: a spawn given no environment reads
          // the PATH of the start of the process.
          env: process.env,
          // the command leads a process group of its own: its interrupt and its end reach the programs it starts
          detached: true,
        });
      } catch (error) {
        // Bun throws when the command cannot be started. Its words name the program where the folder of the console
        // is gone (measured: `posix_spawn '/bin/sh'`, ENOENT), so the folder is read first. What is wrong is said
        // under the line with the code of 127, and the console goes on: a line after it is not lost. (Before: the
        // throw refused the queue of the console, and it took no line again.)
        if (open()) { console.output(existsSync(console.dir) ? String((error as Error).message) : `the folder of this console is not there any more: ${console.dir}`); console.exit(127); }
        return;
      }
      inst.proc = proc;
      await readLines(proc.stdout as ReadableStream<Uint8Array>, (line) => { if (open()) console.output(line); }, null, { register: () => undefined, giveOthers: () => undefined });
      // every line was given before the exit is said: the line of exit comes under the output
      const code = await proc.exited;
      inst.proc = null;
      if (open()) console.exit(code);
    });
  }

  /**
   * Send data to the process stdin. To a console (#909): the words of the data are the arguments of one command.
   * Answers whether the data was given to the program (or to the queue of a console): false for a buffer that is
   * not of comint, a program that has ended and an input whose end was sent (#523).
   */
  send(bufferName: string, data: string): boolean {
    const inst = this.instances.get(bufferName);
    if (inst?.console) {
      this.runLine(inst, data.split(/\s+/).filter((word) => word !== ""));
      return true;
    }
    if (inst?.alive && !inst.inputClosed && inst.proc?.stdin && typeof inst.proc.stdin === "object") {
      // what the streams wrote before this input is given before it (#525)
      inst.giveHeld?.();
      (inst.proc.stdin as any).write(data);
      return true;
    }
    return false;
  }

  /**
   * Send the end of the input to the program of the buffer NAME (#523): the pipe it reads is closed. A REPL ends by
   * itself when it reads it; a program that reads nothing stays running. Answers the word of what was done: "sent",
   * "closed" (the end was sent before), "exited" (the program has ended), "console" (its program reads nothing of
   * the editor), or null when NAME is not a buffer of comint.
   */
  endInput(bufferName: string): "sent" | "closed" | "exited" | "console" | null {
    const inst = this.instances.get(bufferName);
    if (!inst) return null;
    if (inst.console) return "console";
    if (!inst.alive || !inst.proc) return "exited";
    if (inst.inputClosed) return "closed";
    const stdin = inst.proc.stdin;
    if (stdin && typeof stdin === "object") void (stdin as any).end();
    inst.giveHeld?.();
    inst.inputClosed = true;
    return "sent";
  }

  /**
   * Send a signal to the process. To a console (#909) it goes to the group of the command, which leads one: the
   * programs it started are signalled with it. Else it goes to the process alone.
   */
  sendSignal(bufferName: string, signal: string): void {
    const inst = this.instances.get(bufferName);
    if (inst?.alive && inst.proc) {
      if (inst.console) {
        try { process.kill(-inst.proc.pid, signal as NodeJS.Signals); return; } catch { /* the command ended meanwhile: nothing is signalled */ }
      }
      try { inst.proc.kill(signal as any); } catch { /* already exited */ }
    }
  }

  /**
   * Kill the process. A console (#909) is ended and forgotten: the command that runs in it and the processes it
   * started are ended as a tree (#498), and the lines that waited are not run.
   */
  kill(bufferName: string): void {
    const inst = this.instances.get(bufferName);
    if (!inst) return;
    if (inst.console) {
      this.instances.delete(bufferName);
      const pid = inst.proc?.pid;
      if (pid !== undefined) void endProcessTree(pid, realProcessTreeDeps);
      return;
    }
    if (inst.alive && inst.proc) {
      try { inst.proc.kill("SIGTERM"); } catch { /* already exited */ }
      inst.alive = false;
    }
  }

  /**
   * #909: the buffer NAME left the editor. A console is ended with its buffer, as by `kill`. A program that waits
   * on the input of its buffer is left as it is (#623, #651).
   */
  bufferKilled(bufferName: string): void {
    if (this.instances.get(bufferName)?.console) this.kill(bufferName);
  }

  /** Get process status: "running", "exited:N", or nil. A console is running while its buffer is. */
  status(bufferName: string): string | null {
    const inst = this.instances.get(bufferName);
    if (!inst) return null;
    if (inst.console || inst.alive) return "running";
    return `exited:${inst.exitCode}`;
  }

  /** #948: does Enter on an empty input line of the buffer NAME send an empty line to its program? */
  sendsEmptyLine(bufferName: string): boolean {
    return this.instances.get(bufferName)?.sendsEmptyLine === true;
  }

  /** Check if a buffer is a comint buffer. */
  isComint(bufferName: string): boolean {
    return this.instances.has(bufferName);
  }

  /** Add to input history. */
  pushHistory(bufferName: string, input: string): void {
    const inst = this.instances.get(bufferName);
    if (inst) {
      inst.history.push(input);
      inst.historyIndex = inst.history.length;
    }
  }

  /** Get previous history entry (M-p). */
  historyPrev(bufferName: string): string | null {
    const inst = this.instances.get(bufferName);
    if (!inst || inst.history.length === 0) return null;
    if (inst.historyIndex > 0) inst.historyIndex--;
    return inst.history[inst.historyIndex] ?? null;
  }

  /** Get next history entry (M-n). */
  historyNext(bufferName: string): string | null {
    const inst = this.instances.get(bufferName);
    if (!inst || inst.history.length === 0) return null;
    if (inst.historyIndex < inst.history.length) inst.historyIndex++;
    if (inst.historyIndex >= inst.history.length) return null;
    return inst.history[inst.historyIndex] ?? null;
  }

  /** Get the buffer name for a comint instance by index. */
  list(): string[] {
    return [...this.instances.keys()];
  }

  /** Destroy all instances (cleanup). */
  destroyAll(): void {
    for (const name of this.instances.keys()) {
      this.kill(name);
    }
    this.instances.clear();
  }
}

export function createComintOps(
  access: EditorModelAccess,
  manager: ComintManager,
  createBuffer: (name: string) => void,
  appendToBuffer: (name: string, text: string, stream: "out" | "err") => void,
  getBufferName: () => string,
  onExit: (bufferName: string, code: number) => void,
): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();

  api.set("comint-run", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // #500: COMMAND, ARGS and, as the third, the name of the buffer. The line that read it
    // was never reached while the count was exactly two.
    if (args.length < 2 || args.length > 3) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'comint-run requires 2 or 3 arguments: optional buffer name',
        'args',
        args.length,
        '2 or 3'
      ));
    }
    const cmdV = validateArgType(args[0], "string", 0, "comint-run");
    if (Either.isLeft(cmdV)) return Either.left(cmdV.left);
    const argListV = validateArgType(args[1], "list", 1, "comint-run");
    if (Either.isLeft(argListV)) return Either.left(argListV.left);
    if (args.length === 3) {
      const nameV = validateArgType(args[2], "string", 2, "comint-run");
      if (Either.isLeft(nameV)) return Either.left(nameV.left);
    }

    const command = args[0]!.value as string;
    const given = args[1]!.value as TLispValue[];
    // #500: an argument that is not a string used to be passed as the empty string
    for (let index = 0; index < given.length; index++) {
      if (given[index]!.type !== "string") {
        return Either.left(createValidationError(
          'TypeError',
          `comint-run requires a string for element ${index + 1} of its list`,
          'arg2',
          given[index]!.value,
          'string'
        ));
      }
    }
    const argList = given.map(v => v.value as string);
    const bufferName = args.length === 3 ? args[2]!.value as string : `*${command}*`;

    // Create the buffer
    createBuffer(bufferName);

    // Spawn the process, wire output to the buffer
    // a tail (#525) is a provisional text: it does not end a line, and goes as it came
    manager.run(command, argList, bufferName, (_bn, line, stream = "out", provisional = false) => {
      appendToBuffer(bufferName, provisional ? line : line + "\n", stream);
    });

    return Either.right(createString(bufferName));
  });

  api.set("comint-console", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // #909: PROGRAM, ARGS, BUFFER and DIR. Every argument is read before anything is made: a refusal starts
    // nothing and makes no buffer.
    if (args.length !== 4) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'comint-console requires 4 arguments: program, arguments, buffer, folder',
        'args',
        args.length,
        '4 arguments'
      ));
    }
    const programV = validateArgType(args[0], "string", 0, "comint-console");
    if (Either.isLeft(programV)) return Either.left(programV.left);
    const argListV = validateArgType(args[1], "list", 1, "comint-console");
    if (Either.isLeft(argListV)) return Either.left(argListV.left);
    const bufferV = validateArgType(args[2], "string", 2, "comint-console");
    if (Either.isLeft(bufferV)) return Either.left(bufferV.left);
    const dirV = validateArgType(args[3], "string", 3, "comint-console");
    if (Either.isLeft(dirV)) return Either.left(dirV.left);
    const given = args[1]!.value as TLispValue[];
    for (let index = 0; index < given.length; index++) {
      if (given[index]!.type !== "string") {
        return Either.left(createValidationError(
          'TypeError',
          `comint-console requires a string for element ${index + 1} of its list`,
          'arg2',
          given[index]!.value,
          'string'
        ));
      }
    }
    // the command is started in DIR: what is not a folder cannot hold a command
    const dir = args[3]!.value as string;
    const isFolder = (() => { try { return statSync(dir).isDirectory(); } catch { return false; } })();
    if (!isFolder) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        `comint-console requires a folder for argument at position 4: ${dir} is not a folder`,
        'arg4',
        dir,
        'a folder'
      ));
    }

    const bufferName = args[2]!.value as string;
    // Create the buffer
    createBuffer(bufferName);

    manager.openConsole(
      args[0]!.value as string,
      given.map(v => v.value as string),
      dir,
      bufferName,
      (line) => appendToBuffer(bufferName, line + "\n", "out"),
      (code) => onExit(bufferName, code),
    );

    return Either.right(createString(bufferName));
  });


  api.set("comint-send", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // The third argument, when it is `t`, says the text is not an input: the history of the buffer keeps nothing of it
    // (the empty line that comint-send-input sends on an empty input line is given so).
    if (args.length < 2 || args.length > 3) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'comint-send requires 2 or 3 arguments: optional not-an-input',
        'args',
        args.length,
        '2 or 3 arguments'
      ));
    }
    const bnV = validateArgType(args[0], "string", 0, "comint-send");
    if (Either.isLeft(bnV)) return Either.left(bnV.left);
    const dataV = validateArgType(args[1], "string", 1, "comint-send");
    if (Either.isLeft(dataV)) return Either.left(dataV.left);
    if (args.length === 3 && args[2]!.type !== "boolean" && args[2]!.type !== "nil") {
      return Either.left(createValidationError(
        'TypeError',
        'comint-send requires t or nil for argument at position 3',
        'arg3',
        args[2]!.value,
        't or nil'
      ));
    }

    const bufferName = args[0]!.value as string;
    const data = args[1]!.value as string;
    const written = manager.send(bufferName, data);
    // The history keeps an input that reached the program as it stood: without the line break that ends it, its blanks
    // kept. ONE rule (#523): a text that did not reach the program is not an input — a buffer that is not of comint, a
    // program that has ended, an input whose end was sent. (Before this piece: such a text was kept for a program that
    // had ended, and by the keys a line that was not sent was never kept: the command refuses it first.)
    const notAnInput = args.length === 3 && args[2]!.type === "boolean" && args[2]!.value === true;
    if (!notAnInput && written) manager.pushHistory(bufferName, data.endsWith("\n") ? data.slice(0, -1) : data);
    // not written: nil (the way a text that reached nothing always answered), not the boolean false
    return written ? Either.right(createBoolean(true)) : Either.right(createNil());
  });

  // #523: the end of the input of the program of the buffer NAME. The module asks this one door and says on the
  // status line the word it answers; the byte it sent before was an input of a pipe, never an end of file.
  api.set("comint-send-eof", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const vc = validateArgsCount(args, 1, "comint-send-eof");
    if (Either.isLeft(vc)) return Either.left(vc.left);
    const bnV = validateArgType(args[0], "string", 0, "comint-send-eof");
    if (Either.isLeft(bnV)) return Either.left(bnV.left);
    const answer = manager.endInput(args[0]!.value as string);
    if (answer === null) return Either.right(createNil());
    return Either.right(createString(answer));
  });

  api.set("comint-kill", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const vc = validateArgsCount(args, 1, "comint-kill");
    if (Either.isLeft(vc)) return Either.left(vc.left);
    const bnV = validateArgType(args[0], "string", 0, "comint-kill");
    if (Either.isLeft(bnV)) return Either.left(bnV.left);
    manager.kill(args[0]!.value as string);
    return Either.right(createNil());
  });

  api.set("comint-signal", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const vc = validateArgsCount(args, 2, "comint-signal");
    if (Either.isLeft(vc)) return Either.left(vc.left);
    const bnV = validateArgType(args[0], "string", 0, "comint-signal");
    if (Either.isLeft(bnV)) return Either.left(bnV.left);
    const sigV = validateArgType(args[1], "string", 1, "comint-signal");
    if (Either.isLeft(sigV)) return Either.left(sigV.left);
    manager.sendSignal(args[0]!.value as string, args[1]!.value as string);
    return Either.right(createNil());
  });

  api.set("comint-process-status", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const vc = validateArgsCount(args, 1, "comint-process-status");
    if (Either.isLeft(vc)) return Either.left(vc.left);
    const bnV = validateArgType(args[0], "string", 0, "comint-process-status");
    if (Either.isLeft(bnV)) return Either.left(bnV.left);
    const status = manager.status(args[0]!.value as string);
    if (status === null) return Either.right(createNil());
    return Either.right(createString(status));
  });

  api.set("comint-buffer-p", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const vc = validateArgsCount(args, 1, "comint-buffer-p");
    if (Either.isLeft(vc)) return Either.left(vc.left);
    const bnV = validateArgType(args[0], "string", 0, "comint-buffer-p");
    if (Either.isLeft(bnV)) return Either.left(bnV.left);
    return Either.right(createBoolean(manager.isComint(args[0]!.value as string)));
  });

  // #948: what Enter does on an empty input line of the buffer NAME. The rule is the program's, set where the program
  // is made (sendsEmptyLine of its instance); the name of the buffer is not read.
  api.set("comint-sends-empty-line-p", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const vc = validateArgsCount(args, 1, "comint-sends-empty-line-p");
    if (Either.isLeft(vc)) return Either.left(vc.left);
    const bnV = validateArgType(args[0], "string", 0, "comint-sends-empty-line-p");
    if (Either.isLeft(bnV)) return Either.left(bnV.left);
    return Either.right(createBoolean(manager.sendsEmptyLine(args[0]!.value as string)));
  });

  // An input of the history is given back as it was kept, an empty one too: only `null` (no input there) is nil.
  api.set("comint-history-prev", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const bn = getBufferName();
    const entry = manager.historyPrev(bn);
    return Either.right(entry === null ? createNil() : createString(entry));
  });

  api.set("comint-history-next", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const bn = getBufferName();
    const entry = manager.historyNext(bn);
    return Either.right(entry === null ? createNil() : createString(entry));
  });

  api.set("comint-list", (_args: TLispValue[]): Either<AppError, TLispValue> => {
    return Either.right(createList(manager.list().map(n => createString(n))));
  });

  return api;
}
