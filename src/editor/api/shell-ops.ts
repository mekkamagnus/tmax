/**
 * @file shell-ops.ts
 * @description T-Lisp primitives for shell-mode (interactive terminal).
 * Provides: shell, shell-send, shell-resize, shell-kill, shell-get-lines,
 * shell-alive-p, shell-list; and since #365: shell-spawn, shell-send-key,
 * shell-wait, shell-forget, shell-mark-active.
 * @see SPEC-097 RFC-014A, docs/specs/SPEC-365-terminal-calls.md
 */

import type { TLispValue, TLispFunctionImpl, EvalContext } from "../../tlisp/types.ts";
import { createNil, createString, createList, createBoolean, createNumber, createPromise } from "../../tlisp/values.ts";
import { TerminalManager } from "../../core/terminal-manager.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import { createValidationError, AppError } from "../../error/types.ts";
import { currentScope } from "../../tlisp/evaluation-scope.ts";
import { isAsyncMode } from "../../tlisp/async.ts";
import { keyToPtyBytes } from "../handlers/terminal-keys.ts";
import { TERMINAL_WAIT_MAX_MS } from "../../core/terminal-manager.ts";
import { CALLER_IS_A_CALL, mayControlTerminal, refusalMessage, type TerminalCaller, type TerminalOwner } from "../../core/terminal-owner.ts";

/** The caller of the evaluation that runs: a key of a frame, or a call. */
const currentCaller = (): TerminalCaller =>
  currentScope()?.frameKey === true ? { frameKey: true } : CALLER_IS_A_CALL;

/** The owner a terminal gets when it starts now. */
const currentOwner = (): TerminalOwner => {
  const scope = currentScope();
  return scope?.frameKey === true && scope.owner !== undefined ? { frame: scope.owner } : "call";
};

/**
 * Send bytes into a terminal (#365): the ONE door through which bytes reach
 * a process. A key of a frame (`terminal-handler.ts`), `eval` of
 * `(shell-send …)` and the calls of the daemon (`terminal-send`,
 * `terminal-send-key`) all pass here, so the rule of the owner is asked once.
 * @param terminalManager - The manager of the editor
 * @param id - The terminal
 * @param data - The bytes
 * @returns An error when there is no such terminal, or when the caller may not send into it
 */
export const sendToTerminal = (terminalManager: TerminalManager, id: string, data: string): Either<AppError, TLispValue> => {
  const term = terminalManager.get(id);
  if (!term) return Either.left(noTerminal(id));
  if (!mayControlTerminal(term.owner, currentCaller())) return Either.left(refused(id, term.owner));
  terminalManager.write(id, data);
  return Either.right(createNil());
};

/** The names of the keys the input layer gives as control characters (as `keypress` takes them). */
const KEY_OF_CONTROL: Readonly<Record<number, string>> = { 9: "Tab", 10: "Enter", 13: "Enter", 27: "Escape", 127: "Backspace" };

/** The name of a key as the table knows it: a control character is a name (`\r` is `Enter`). */
export const keyName = (key: string): string => {
  if (key.length !== 1) return key;
  const code = key.charCodeAt(0);
  if (KEY_OF_CONTROL[code] !== undefined) return KEY_OF_CONTROL[code]!;
  // A control character 1 to 26 is the chord C-a to C-z.
  if (code >= 1 && code <= 26) return `C-${String.fromCharCode(96 + code)}`;
  return key;
};

/** The bytes of one key, as the keyboard sends them; an error for a key nobody knows. */
export const keyBytesOrError = (key: string): Either<AppError, string> => {
  const bytes = keyToPtyBytes(keyName(key), key);
  return bytes === null
    ? Either.left(createValidationError("ConstraintViolation", `No bytes for the key "${key}": nothing was sent`, "key", key))
    : Either.right(bytes);
};

const noTerminal = (id: string): AppError =>
  createValidationError("ConstraintViolation", `No terminal ${id}`, "id", id, "a terminal that exists");

const refused = (id: string, owner: TerminalOwner): AppError =>
  createValidationError("ConstraintViolation", refusalMessage(id, owner), "id", id, "the owner of the terminal");

/**
 * The primitives of the shell mode.
 * @param terminalManager - The manager of the editor (it knows the size a terminal takes)
 * @param onActiveChanged - Called by `shell-mark-active`: the editor drops its memo of the terminal it shows
 * @returns The primitives
 */
export function createShellOps(
  terminalManager: TerminalManager,
  onActiveChanged?: () => void,
): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();

  /** The string of an argument, or an error. */
  const stringArg = (args: TLispValue[], position: number, name: string): Either<AppError, string> => {
    const checked = validateArgType(args[position], "string", position, name);
    if (Either.isLeft(checked)) return Either.left(checked.left as AppError);
    return Either.right(args[position]!.value as string);
  };

  /** The number of an argument, or an error. */
  const numberArg = (args: TLispValue[], position: number, name: string): Either<AppError, number> => {
    const checked = validateArgType(args[position], "number", position, name);
    if (Either.isLeft(checked)) return Either.left(checked.left as AppError);
    return Either.right(args[position]!.value as number);
  };

  /**
   * shell — Create a new terminal (spawns $SHELL). Returns the terminal ID.
   * Usage: (shell) or (shell "cwd")
   *
   * Security: only spawns $SHELL (no arbitrary command parameter). The cwd is
   * user-controlled (terminals inherently have full filesystem access). See ADR-0195.
   */
  api.set("shell", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const cwd = args.length > 0 && args[0]?.type === "string" ? args[0]!.value as string : undefined;
    const id = terminalManager.createTerminal({
      cwd,
      owner: currentOwner(),
    });

    return Either.right(createString(id));
  });

  /**
   * shell-spawn — Start a command in a new terminal (#365). Returns the terminal ID.
   * Usage: (shell-spawn "command" (list "arg" ...) "cwd")
   * The command is run as it is given, with its arguments: no shell reads them.
   */
  api.set("shell-spawn", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 3, "shell-spawn");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);
    const command = stringArg(args, 0, "shell-spawn");
    if (Either.isLeft(command)) return Either.left(command.left);
    const argsVal = validateArgType(args[1], "list", 1, "shell-spawn");
    if (Either.isLeft(argsVal)) return Either.left(argsVal.left);
    const cwd = stringArg(args, 2, "shell-spawn");
    if (Either.isLeft(cwd)) return Either.left(cwd.left);

    const list = (args[1]!.value as TLispValue[]) ?? [];
    if (list.some((item) => item.type !== "string")) {
      return Either.left(createValidationError("TypeError", "shell-spawn requires strings in its list of arguments", "arg2", list, "a list of strings"));
    }
    const id = terminalManager.createTerminal({
      command: command.right,
      args: list.map((item) => item.value as string),
      cwd: cwd.right,
      owner: currentOwner(),
    });
    return Either.right(createString(id));
  });

  /**
   * shell-send — Send data to a terminal's PTY.
   * Usage: (shell-send terminal-id "data")
   */
  api.set("shell-send", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 2, "shell-send");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);

    const idVal = validateArgType(args[0], "string", 0, "shell-send");
    if (Either.isLeft(idVal)) return Either.left(idVal.left);
    const dataVal = validateArgType(args[1], "string", 1, "shell-send");
    if (Either.isLeft(dataVal)) return Either.left(dataVal.left);

    return sendToTerminal(terminalManager, args[0]!.value as string, args[1]!.value as string);
  });

  /**
   * shell-send-key — Send one key to a terminal, as the keyboard sends it (#365).
   * Usage: (shell-send-key terminal-id "Enter")
   * A key nobody knows is an error, and nothing is sent.
   */
  api.set("shell-send-key", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 2, "shell-send-key");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);
    const id = stringArg(args, 0, "shell-send-key");
    if (Either.isLeft(id)) return Either.left(id.left);
    const key = stringArg(args, 1, "shell-send-key");
    if (Either.isLeft(key)) return Either.left(key.left);

    const bytes = keyBytesOrError(key.right);
    if (Either.isLeft(bytes)) return Either.left(bytes.left);
    return sendToTerminal(terminalManager, id.right, bytes.right);
  });

  /**
   * shell-wait — Wait for a row of the screen of a terminal to hold a text (#365).
   * Usage: (shell-wait terminal-id "text" timeout-ms)
   * Gives (row column) when the text is on the screen, else the reason as a
   * string: "timeout" or "exited". The wait happens in an `async-let`
   * binding, as for every primitive that waits; anywhere else the screen is
   * looked at once and nothing is waited for, and the answer is the same one
   * of the two: the row and the column, or "exited" when the process has
   * ended and "timeout" when it has not.
   */
  api.set("shell-wait", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 3, "shell-wait");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);
    const id = stringArg(args, 0, "shell-wait");
    if (Either.isLeft(id)) return Either.left(id.left);
    const text = stringArg(args, 1, "shell-wait");
    if (Either.isLeft(text)) return Either.left(text.left);
    const timeout = numberArg(args, 2, "shell-wait");
    if (Either.isLeft(timeout)) return Either.left(timeout.left);
    if (text.right === "") {
      return Either.left(createValidationError("ConstraintViolation", "shell-wait requires a text that is not empty", "arg2", "", "not empty"));
    }
    if (!terminalManager.get(id.right)) return Either.left(noTerminal(id.right));

    const time = Math.min(TERMINAL_WAIT_MAX_MS, Math.max(0, timeout.right));
    const asValue = (found: { met: boolean; reason?: string; row?: number; column?: number }): TLispValue =>
      found.met
        ? createList([createNumber(found.row!), createNumber(found.column!)])
        : createString(found.reason ?? "timeout");
    if (!isAsyncMode(context)) {
      // Outside an `async-let` nothing is waited for: the screen is looked at
      // once, and the answer is one of the two the wait gives: the row and the
      // column, or the reason. The screen is looked at before the question
      // "has the process ended?", as in the wait: the row an ended process left
      // is found.
      const now = terminalManager.findOnScreen(id.right, text.right);
      if (now) return Either.right(createList([createNumber(now.row), createNumber(now.column)]));
      return Either.right(createString(terminalManager.isAlive(id.right) ? "timeout" : "exited"));
    }
    return Either.right(createPromise(terminalManager.wait(id.right, text.right, time).then(asValue)));
  });

  /**
   * shell-resize — Resize a terminal.
   * Usage: (shell-resize terminal-id cols rows)
   */
  api.set("shell-resize", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 3, "shell-resize");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);

    const idVal = validateArgType(args[0], "string", 0, "shell-resize");
    if (Either.isLeft(idVal)) return Either.left(idVal.left);
    const colsVal = validateArgType(args[1], "number", 1, "shell-resize");
    if (Either.isLeft(colsVal)) return Either.left(colsVal.left);
    const rowsVal = validateArgType(args[2], "number", 2, "shell-resize");
    if (Either.isLeft(rowsVal)) return Either.left(rowsVal.left);

    const id = args[0]!.value as string;
    const cols = args[1]!.value as number;
    const rows = args[2]!.value as number;

    terminalManager.resize(id, cols, rows);
    return Either.right(createNil());
  });

  /**
   * shell-kill — Kill a terminal's process.
   * Usage: (shell-kill terminal-id)
   */
  api.set("shell-kill", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 1, "shell-kill");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);

    const idVal = validateArgType(args[0], "string", 0, "shell-kill");
    if (Either.isLeft(idVal)) return Either.left(idVal.left);

    const id = args[0]!.value as string;
    // #365: closing a terminal follows the rule of sending into it.
    const term = terminalManager.get(id);
    if (term && !mayControlTerminal(term.owner, currentCaller())) return Either.left(refused(id, term.owner));
    terminalManager.kill(id);
    return Either.right(createNil());
  });

  /**
   * shell-forget — End a terminal and remove it from the list (#365).
   * Usage: (shell-forget terminal-id)
   * A terminal that is not there is nothing to do.
   */
  api.set("shell-forget", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 1, "shell-forget");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);
    const id = stringArg(args, 0, "shell-forget");
    if (Either.isLeft(id)) return Either.left(id.left);
    const term = terminalManager.get(id.right);
    if (term && !mayControlTerminal(term.owner, currentCaller())) return Either.left(refused(id.right, term.owner));
    terminalManager.forget(id.right);
    return Either.right(createNil());
  });

  /**
   * shell-mark-active — Tell the editor that the active terminal changed (#365).
   * The editor keeps a memo of the id of the terminal it shows; this drops it,
   * so the frame shows the terminal that receives the keys.
   * Usage: (shell-mark-active)
   */
  api.set("shell-mark-active", (): Either<AppError, TLispValue> => {
    onActiveChanged?.();
    return Either.right(createNil());
  });

  /**
   * shell-get-lines — Get visible terminal lines (for rendering).
   * Returns a list of strings (one per row).
   * Usage: (shell-get-lines terminal-id)
   */
  api.set("shell-get-lines", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 1, "shell-get-lines");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);

    const idVal = validateArgType(args[0], "string", 0, "shell-get-lines");
    if (Either.isLeft(idVal)) return Either.left(idVal.left);

    const id = args[0]!.value as string;
    const lines = terminalManager.getVisibleLines(id);
    return Either.right(createList(lines.map((l) => createString(l))));
  });

  /**
   * shell-alive-p — Check if a terminal is alive.
   * Usage: (shell-alive-p terminal-id)
   */
  api.set("shell-alive-p", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const valCount = validateArgsCount(args, 1, "shell-alive-p");
    if (Either.isLeft(valCount)) return Either.left(valCount.left);

    const idVal = validateArgType(args[0], "string", 0, "shell-alive-p");
    if (Either.isLeft(idVal)) return Either.left(idVal.left);

    const id = args[0]!.value as string;
    return Either.right(createBoolean(terminalManager.isAlive(id)));
  });

  /**
   * shell-list — List all terminal IDs.
   * Usage: (shell-list)
   */
  api.set("shell-list", (_args: TLispValue[]): Either<AppError, TLispValue> => {
    const ids = terminalManager.list();
    return Either.right(createList(ids.map((id) => createString(id))));
  });

  return api;
}
