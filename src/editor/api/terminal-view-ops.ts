/**
 * @file terminal-view-ops.ts
 * @description #681 — the primitives of the view of a terminal: a read-only buffer that holds the lines the program
 * wrote (what the terminal keeps above its screen, and its live screen). The editor logic is in T-Lisp
 * (`shell.tlisp`: the commands, the follow rule, the keys); these primitives answer what the terminal holds and
 * bring the text of the view up to date with it.
 *
 * Provides: terminal-view-register, terminal-view-current-terminal, terminal-view-name, terminal-view-sync,
 * terminal-view-behind-p, terminal-view-kept-count, terminal-view-scroll-bytes.
 * (The two settings of the view — terminal-view-scroll-keys, terminal-view-history-limit — and the functions that set
 * them are T-Lisp, in shell.tlisp.)
 * @see SPEC-681 terminal-view
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createBoolean, createNil, createNumber, createString } from "../../tlisp/values.ts";
import { TextBufferImpl } from "../../core/buffer.ts";
import type { TextBuffer } from "../../core/contracts/buffer.ts";
import type { TerminalManager } from "../../core/terminal-manager.ts";
import { arrowBytesTo } from "../handlers/terminal-handler.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import type { AppError } from "../../error/types.ts";

/** What the primitives need of the editor: its buffers by name, and how the buffer shown is replaced. */
export interface TerminalViewHost {
  /** The buffers of the editor, by name, as they are now (the model is immutable: read at each use). */
  buffers: () => Map<string, TextBuffer>;
  /** The buffer shown now. */
  shownBuffer: () => TextBuffer | null;
  /** The buffer shown is another object with the same name (an edit of it made a new buffer). */
  showBuffer: (buffer: TextBuffer) => void;
  /** The mode of the editor: in the terminal mode the view is on no screen, though it is the buffer shown. */
  mode: () => string;
}

/** The error of an argument of a primitive, or the string the argument holds. */
const stringArg = (args: TLispValue[], index: number, name: string): Either<AppError, string> => {
  const checked = validateArgType(args[index], "string", index, name);
  if (Either.isLeft(checked)) return Either.left(checked.left);
  return Either.right(args[index]!.value as string);
};

/** Create the primitives of the view of a terminal for one editor (one TerminalManager). */
export function createTerminalViewOps(terminalManager: TerminalManager, host: TerminalViewHost): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();
  /** The views of these terminals (on the manager: the editor asks whether the buffer shown is one). */
  const terminalOfBuffer = terminalManager.views;
  /** What the text of the buffer of a view was brought up to date with: the version of its terminal then. */
  const syncedVersion = new Map<string, number>();
  /** How many lines the terminal had stopped keeping when the text of a view was last brought up to date: the
   *  difference with the next reading is the number of lines that stopped being kept since (the limit was reached). */
  const syncedDropped = new Map<string, number>();

  /** The name of the buffer shown, when it is the buffer of a view that is on a screen. */
  const viewShown = (): { name: string; id: string } | undefined => {
    if (host.mode() === "terminal") return undefined;
    const shown = host.shownBuffer();
    if (!shown) return undefined;
    for (const [name, id] of terminalOfBuffer) {
      if (host.buffers().get(name) === shown) return { name, id };
    }
    return undefined;
  };

  /**
   * terminal-view-register — The buffer NAME is the view of the terminal ID.
   * Usage: (terminal-view-register name id)
   */
  api.set("terminal-view-register", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const count = validateArgsCount(args, 2, "terminal-view-register");
    if (Either.isLeft(count)) return Either.left(count.left);
    const name = stringArg(args, 0, "terminal-view-register");
    if (Either.isLeft(name)) return Either.left(name.left);
    const id = stringArg(args, 1, "terminal-view-register");
    if (Either.isLeft(id)) return Either.left(id.left);
    terminalOfBuffer.set(name.right, id.right);
    return Either.right(createBoolean(true));
  });

  /**
   * terminal-view-current-terminal — The id of the terminal whose view is the buffer shown (nil when the buffer
   * shown is not the view of a terminal).
   * Usage: (terminal-view-current-terminal)
   */
  api.set("terminal-view-current-terminal", (): Either<AppError, TLispValue> => {
    const shown = viewShown();
    return Either.right(shown ? createString(shown.id) : createNil());
  });

  /**
   * terminal-view-name — The name of the buffer that is the view of the terminal ID (nil when there is none).
   * Usage: (terminal-view-name id)
   */
  api.set("terminal-view-name", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const count = validateArgsCount(args, 1, "terminal-view-name");
    if (Either.isLeft(count)) return Either.left(count.left);
    const id = stringArg(args, 0, "terminal-view-name");
    if (Either.isLeft(id)) return Either.left(id.left);
    for (const [name, terminal] of terminalOfBuffer) {
      if (terminal === id.right) return Either.right(createString(name));
    }
    return Either.right(createNil());
  });

  /**
   * terminal-view-sync — Bring the text of the buffer NAME, the view of a terminal, up to date with what its
   * terminal holds: the lines the program wrote. The cursor does not move by this (the follow rule is T-Lisp's).
   * Gives the number of whole lines that stopped being kept above the screen since the update before (the limit
   * was reached: the text of the view moved up by as many lines; 0 when none did), or nil when the buffer is not
   * the view of a terminal.
   * Usage: (terminal-view-sync name)
   */
  api.set("terminal-view-sync", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const count = validateArgsCount(args, 1, "terminal-view-sync");
    if (Either.isLeft(count)) return Either.left(count.left);
    const name = stringArg(args, 0, "terminal-view-sync");
    if (Either.isLeft(name)) return Either.left(name.left);
    const id = terminalOfBuffer.get(name.right);
    if (id === undefined || !terminalManager.get(id)) return Either.right(createNil());
    // the lines that stopped being kept since the update before: the two readings are two updates apart
    const droppedBefore = syncedDropped.get(name.right) ?? terminalManager.linesDropped(id);
    const text = terminalManager.getViewText(id);
    const fresh = TextBufferImpl.create(text);
    const dropped = Math.max(0, terminalManager.linesDropped(id) - droppedBefore);
    syncedDropped.set(name.right, terminalManager.linesDropped(id));
    const wasShown = host.buffers().get(name.right) === host.shownBuffer();
    // the buffer shown goes first: the editor finds its name by the OLD object
    if (wasShown) host.showBuffer(fresh);
    host.buffers().set(name.right, fresh);
    syncedVersion.set(name.right, terminalManager.versionOf(id));
    return Either.right(createNumber(dropped));
  });

  /**
   * terminal-view-behind-p — t when the terminal of the buffer shown (the view of a terminal) wrote since the text
   * of the view was brought up to date; nil otherwise.
   * Usage: (terminal-view-behind-p)
   */
  api.set("terminal-view-behind-p", (): Either<AppError, TLispValue> => {
    const shown = viewShown();
    if (!shown) return Either.right(createNil());
    return Either.right(createBoolean(terminalManager.versionOf(shown.id) !== (syncedVersion.get(shown.name) ?? -1)));
  });

  /**
   * terminal-view-scroll-bytes — The bytes a terminal sends to the program of the terminal ID for the key NAME
   * (the name the editor gives a key: `Up`, `PageUp`, `C-u`, …), as the arrows go while the program asked for the
   * keys of an application. nil for a name the editor does not know as a key of a terminal.
   * Usage: (terminal-view-scroll-bytes id name)
   */
  api.set("terminal-view-scroll-bytes", (args: TLispValue[]): Either<AppError, TLispValue> => {
    const count = validateArgsCount(args, 2, "terminal-view-scroll-bytes");
    if (Either.isLeft(count)) return Either.left(count.left);
    const id = stringArg(args, 0, "terminal-view-scroll-bytes");
    if (Either.isLeft(id)) return Either.left(id.left);
    const name = stringArg(args, 1, "terminal-view-scroll-bytes");
    if (Either.isLeft(name)) return Either.left(name.left);
    const bytes = arrowBytesTo(name.right, name.right, terminalManager.applicationCursorKeys(id.right));
    return Either.right(bytes === null ? createNil() : createString(bytes));
  });

  /**
   * terminal-view-kept-count — How many rows the terminal ID keeps above its screen; with no ID, the terminal
   * of the view shown.
   * Usage: (terminal-view-kept-count) or (terminal-view-kept-count id)
   */
  api.set("terminal-view-kept-count", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length > 1) {
      const count = validateArgsCount(args, 1, "terminal-view-kept-count");
      if (Either.isLeft(count)) return Either.left(count.left);
    }
    const id = args.length === 1 ? stringArg(args, 0, "terminal-view-kept-count") : Either.right(viewShown()?.id);
    if (Either.isLeft(id)) return Either.left(id.left);
    return Either.right(createNumber(id.right ? terminalManager.keptRowCount(id.right) : 0));
  });

  return api;
}
