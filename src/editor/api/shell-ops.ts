/**
 * @file shell-ops.ts
 * @description T-Lisp primitives for shell-mode (interactive terminal).
 * Provides: shell, shell-send, shell-resize, shell-kill, shell-get-lines,
 * shell-alive-p, shell-list.
 * @see SPEC-097 RFC-014A
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNil, createString, createList, createBoolean, createNumber } from "../../tlisp/values.ts";
import { TerminalManager } from "../../core/terminal-manager.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import { createValidationError, AppError } from "../../error/types.ts";
import { withAsyncHalf } from "./async-half.ts";
import type { ProcessTreeEnd } from "../../core/process-tree.ts";

/**
 * What `shell-kill` says in *Messages* when the end of a terminal left something (#498, round 1):
 * `undefined` after an end that left nothing. A line is written for each case the code can leave.
 */
const saidOf = (id: string, end: ProcessTreeEnd): string | undefined => {
  if (end.rootUnnamed) return `shell-kill: the program of terminal ${id} could not be named (ps did not answer): nothing was signalled, and it is still running`;
  if (!end.rootLeft && end.left.length === 0 && end.unverified === 0 && !end.familyUnknown) return undefined;
  const said: string[] = [];
  if (end.rootLeft) said.push("its program is still running");
  if (end.left.length > 0) said.push(`${end.left.length} process(es) it started are still running (${end.left.map((member) => `pid ${member.pid}`).join(", ")})`);
  // Said of what is so at the end: these members are alive and their last look could not be made.
  if (end.unverified > 0) said.push(`${end.unverified} of them are still there and could not be looked at`);
  if (end.familyUnknown) said.push("a read of the table of processes could not be made: what the program started is not all known");
  return `shell-kill: the end of terminal ${id} is not complete: ${said.join("; ")}`;
};

/** The id `shell-kill` is asked for, or the error of its arguments. */
const shellKillTarget = (args: TLispValue[]): Either<AppError, string> => {
  const valCount = validateArgsCount(args, 1, "shell-kill");
  if (Either.isLeft(valCount)) return Either.left(valCount.left);

  const idVal = validateArgType(args[0], "string", 0, "shell-kill");
  if (Either.isLeft(idVal)) return Either.left(idVal.left);

  return Either.right(args[0]!.value as string);
};

export function createShellOps(
  terminalManager: TerminalManager,
  getTerminalSize: () => { width: number; height: number },
  /** #498: where `shell-kill` says what an end left (a line in *Messages*); absent in a bare manager. */
  report?: (text: string) => void,
): Map<string, TLispFunctionImpl> {
  const tell = (id: string, end: ProcessTreeEnd): void => {
    const said = saidOf(id, end);
    if (said) report?.(said);
  };
  const api = new Map<string, TLispFunctionImpl>();

  /**
   * shell — Create a new terminal (spawns $SHELL). Returns the terminal ID.
   * Usage: (shell) or (shell "cwd") or (shell "cwd" history-limit)
   * HISTORY-LIMIT (#681): how many rows the terminal keeps above its screen for its view;
   * the default of the tree when it is not a whole number.
   *
   * Security: only spawns $SHELL (no arbitrary command parameter). The cwd is
   * user-controlled (terminals inherently have full filesystem access). See ADR-0195.
   */
  api.set("shell", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const cwd = args.length > 0 && args[0]?.type === "string" ? args[0]!.value as string : undefined;
    const size = getTerminalSize();
    const limit = args[1];
    const historyLimit = limit?.type === "number" && Number.isInteger(limit.value) && (limit.value as number) >= 0 ? (limit.value as number) : undefined;

    const id = terminalManager.createTerminal({
      cols: size.width,
      rows: Math.max(1, size.height - 1),
      cwd,
      historyLimit,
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

    const id = args[0]!.value as string;
    const data = args[1]!.value as string;

    terminalManager.write(id, data);
    return Either.right(createNil());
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
   * shell-kill — End the process of a terminal and every process it started (#498).
   * Usage: (shell-kill terminal-id)
   *
   * On the asynchronous evaluator (the keys, M-x, `eval` of the daemon) the call returns after
   * the tree is gone. On the synchronous one it starts the same end and returns at once.
   * An id that is not that of a terminal, or of a terminal that was ended, sends nothing.
   */
  api.set("shell-kill", withAsyncHalf(
    (args: TLispValue[]): Either<AppError, TLispValue> => {
      const id = shellKillTarget(args);
      if (Either.isLeft(id)) return Either.left(id.left);
      // The end is started here and goes on by itself: a synchronous call cannot await it. What
      // it leaves is told when it has answered.
      terminalManager.kill(id.right).then((end) => tell(id.right, end));
      return Either.right(createNil());
    },
    async (args: TLispValue[]): Promise<Either<AppError, TLispValue>> => {
      const id = shellKillTarget(args);
      if (Either.isLeft(id)) return Either.left(id.left);
      const end = await terminalManager.kill(id.right);
      tell(id.right, end);
      return Either.right(createNil());
    },
  ));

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
