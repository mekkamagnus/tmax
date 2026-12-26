/**
 * @file comint-ops.ts
 * @description Command-interpreter operations: spawn subprocesses via Bun.spawn
 * pipes (NOT full PTY), accumulate output in editor buffers, manage history.
 * @see SPEC-099 #165
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNil, createString, createBoolean, createNumber, createList } from "../../tlisp/values.ts";
import type { TextBuffer } from "../../core/contracts/buffer.ts";
import { runModel, readModelField, type EditorModelAccess } from "./state-context.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import { createValidationError, AppError } from "../../error/types.ts";

/** A managed comint process instance. */
interface ComintInstance {
  bufferName: string;
  proc: ReturnType<typeof Bun.spawn> | null;
  alive: boolean;
  exitCode: number | null;
  history: string[];
  historyIndex: number;
}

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
    onOutput: (bufferName: string, line: string) => void,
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
    };

    // Read stdout + stderr → onOutput callback (per line)
    const decoder = new TextDecoder();
    const readStream = async (stream: ReadableStream<Uint8Array> | null) => {
      if (!stream) return;
      const reader = stream.getReader();
      let buf = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            onOutput(bufferName, line);
          }
        }
        if (buf) onOutput(bufferName, buf);
      } catch { /* stream closed */ }
    };
    readStream(proc.stdout as ReadableStream<Uint8Array>);
    readStream(proc.stderr as ReadableStream<Uint8Array>);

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

  /** Send data to the process stdin. */
  send(bufferName: string, data: string): void {
    const inst = this.instances.get(bufferName);
    if (inst?.alive && inst.proc?.stdin && typeof inst.proc.stdin === "object") {
      (inst.proc.stdin as any).write(data);
    }
  }

  /** Send SIGINT to the process. */
  sendSignal(bufferName: string, signal: string): void {
    const inst = this.instances.get(bufferName);
    if (inst?.alive && inst.proc) {
      try { inst.proc.kill(signal as any); } catch { /* already exited */ }
    }
  }

  /** Kill the process. */
  kill(bufferName: string): void {
    const inst = this.instances.get(bufferName);
    if (inst?.alive && inst.proc) {
      try { inst.proc.kill("SIGTERM"); } catch { /* already exited */ }
      inst.alive = false;
    }
  }

  /** Get process status: "running", "exited:N", or nil. */
  status(bufferName: string): string | null {
    const inst = this.instances.get(bufferName);
    if (!inst) return null;
    if (inst.alive) return "running";
    return `exited:${inst.exitCode}`;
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
  appendToBuffer: (name: string, text: string) => void,
  getBufferName: () => string,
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
    manager.run(command, argList, bufferName, (_bn, line) => {
      appendToBuffer(bufferName, line + "\n");
    });

    return Either.right(createString(bufferName));
  });

  api.set("comint-send", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // The third argument, when it is `t`, says the text is not an input (the byte `comint-eof` sends): the
    // history of the buffer keeps nothing of it.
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
    manager.send(bufferName, data);
    // The history keeps the input as it stood: without the line break that ends it, its blanks kept.
    const notAnInput = args.length === 3 && args[2]!.type === "boolean" && args[2]!.value === true;
    if (!notAnInput) manager.pushHistory(bufferName, data.endsWith("\n") ? data.slice(0, -1) : data);
    return Either.right(createNil());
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
