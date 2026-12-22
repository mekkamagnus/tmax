/**
 * @file undo-redo-ops.ts
 * @description Undo/redo operations for T-Lisp editor API (US-1.2.3; #452)
 *
 * Implements Vim-style undo/redo:
 * - undo: undo the last edit of the current buffer (u command)
 * - redo: redo the edit of the current buffer that was undone last (Ctrl+r command)
 * - The history is one a buffer (#452: Vim's undo history is a buffer's), with cursor positions
 * - Clears the redo branch of that buffer on a new edit
 * - Says what was undone or redone, and says that nothing can be only when nothing can
 */

import type { TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNumber, createString, createNil } from "../../tlisp/values.ts";
import type { TextBuffer } from "../../core/contracts/buffer.ts";
import type { EditorModel } from "../functional/model.ts";
import { Either } from "../../utils/task-either.ts";
import { stateUtils } from "../../utils/state.ts";
import { interactiveCommand } from "../../tlisp/command.ts";
import {
  createBufferError,
  createValidationError,
  AppError
} from "../../error/types.ts";

/**
 * History item representing a single edit: the text of the buffer AFTER the edit. Exported so the
 * model-held {@link UndoRedoDomainState} (see `functional/domain-state.ts`) can name the same shape.
 */
export interface HistoryItem {
  description: string;          // Description of the edit (e.g. "delete", "insert"), as its caller gave it
  buffer: TextBuffer;           // Buffer as it is after the edit
  before?: TextBuffer;          // The buffer as it was when the edit began (#452): what undo puts back
  cursorLine?: number;           // Cursor line position after the edit
  cursorColumn?: number;         // Cursor column position after the edit
  preCursorLine?: number;        // Cursor line immediately before the edit
  preCursorColumn?: number;      // Cursor column immediately before the edit
}

/** The first state of a buffer, given by hand (`setInitialBuffer`): the text, and where the cursor was. */
export interface InitialState {
  buffer: TextBuffer;
  cursorLine?: number;
  cursorColumn?: number;
}

/**
 * The undo history of ONE buffer (#452: Vim's undo history is a buffer's). Exported for the same
 * reason as {@link HistoryItem}.
 */
export interface UndoRedoState {
  items: HistoryItem[];         // The edits of this buffer, in the order they were made
  index: number;                // The edit that was made last: the one undo undoes next (-1: before the first edit)
  initial: InitialState | null; // The first state of the buffer given by hand (setInitialBuffer). An edit recorded through undo-begin and undo-commit needs none: each item keeps the state it began from
}

/** An edit begun by `undo-begin` and not committed yet (#452: the buffer is known by its name). */
export interface PendingEdit {
  name: string;                 // The name of the buffer where the edit began
  buffer: TextBuffer;           // The buffer as it was when the edit began
  cursorLine?: number;
  cursorColumn?: number;
  description?: string;         // The description its command gave: one that enters the insert mode is recorded under it
}

/**
 * A visit of the insert mode (#452): what was typed between the entry of the mode and its exit is one edit.
 * The visit begins with the buffer as it was at the entry, or with the buffer an edit of a change command
 * began from (`cw`, `S`, `o`: the change and what is typed after it are one edit, as in Vim).
 */
export interface InsertVisit {
  name: string;                 // The name of the buffer where the visit began
  buffer: TextBuffer;           // The buffer as it was when the visit began
  cursorLine?: number;
  cursorColumn?: number;
  description: string;          // `insert`, or the description the change that began the visit gave
}

/**
 * Per-editor undo/redo state (#452): one history a buffer, by the name of the buffer, the edit that is begun
 * and not committed, the visit of the insert mode, and the histories of the workspaces that are not the one
 * applied. Lives at `model.session.undoRedo` and is mutated in place by the ops below.
 */
export interface UndoRedoDomainState {
  histories: Map<string, UndoRedoState>;
  pending: PendingEdit | null;
  visit: InsertVisit | null;
  aside: Map<string, Map<string, UndoRedoState>>;  // By the id of the workspace the histories belong to
}

/**
 * Construct a fresh, independent undo/redo state group. Used by
 * `createEditorSessionState()` and by direct tests of the undo factory.
 */
export function createUndoRedoDomainState(): UndoRedoDomainState {
  return {
    histories: new Map(),
    pending: null,
    visit: null,
    aside: new Map(),
  };
}

/**
 * The history of the buffer NAME dies with the buffer (#452): a buffer made again under a name
 * has none. The edit begun in it and the visit of the insert mode begun in it are forgotten too.
 * With the id of a workspace, the history put aside for that workspace dies: a buffer that a
 * workspace receives is another buffer, and inherits none.
 */
export function forgetBufferHistory(state: UndoRedoDomainState, name: string, workspaceId?: string): void {
  // a workspace named (by its id): the histories put aside for it; else the ones in use
  if (workspaceId !== undefined) {
    state.aside.get(workspaceId)?.delete(name);
    return;
  }
  state.histories.delete(name);
  if (state.pending?.name === name) state.pending = null;
  if (state.visit?.name === name) state.visit = null;
}

/** The history of a buffer follows its rename (#452): it is kept by the name of the buffer. */
export function renameBufferHistory(state: UndoRedoDomainState, from: string, to: string): void {
  const history = state.histories.get(from);
  if (history !== undefined) {
    state.histories.delete(from);
    state.histories.set(to, history);
  }
  if (state.pending?.name === from) state.pending.name = to;
  if (state.visit?.name === from) state.visit.name = to;
}

/**
 * A workspace is applied (#452). Every buffer of a workspace is made another object when the workspace is
 * applied again, and the history of the undo belongs to the buffers of a workspace: the histories of the
 * workspace that goes are put aside under its id, and those put aside for the workspace that comes are
 * given back. No history crosses from one workspace to another. The edit begun and the visit of the insert
 * mode do not cross either.
 */
export function swapWorkspaceHistories(state: UndoRedoDomainState, from: string | undefined, to: string | undefined): void {
  // a workspace of no id takes none back: its histories are dropped with the buffers of the workspace that goes
  if (from !== undefined) state.aside.set(from, state.histories);
  state.histories = to === undefined ? new Map() : (state.aside.get(to) ?? new Map());
  state.pending = null;
  state.visit = null;
}

/**
 * The insert mode is entered (#452). An edit a change command began in this buffer, left open, that changed
 * the buffer, is the beginning of the visit. Else the visit begins with the buffer as it is now. The edit
 * that was begun is consumed here, taken or not: one left open would be taken by a later visit.
 */
export function beginInsertVisit(state: UndoRedoDomainState, name: string, buffer: TextBuffer, cursorLine: number, cursorColumn: number): void {
  const open = state.pending;
  state.pending = null;
  const begun = open && open.name === name && open.buffer !== buffer ? open : undefined;
  state.visit = {
    name,
    buffer: begun?.buffer ?? buffer,
    cursorLine: begun?.cursorLine ?? cursorLine,
    cursorColumn: begun?.cursorColumn ?? cursorColumn,
    description: begun?.description ?? "insert",
  };
}

/** #452: the first name under which the buffer that is current is registered: the key of its history of the undo. */
export function nameOfCurrentBuffer(model: EditorModel): string | undefined {
  const current = model.currentBuffer;
  if (!current) return undefined;
  for (const [name, buffer] of model.buffers as Map<string, TextBuffer>) {
    if (buffer === current) return name;
  }
  return undefined;
}

/**
 * #452: every change of the mode passes here — `editor-set-mode` and the primitives of the mode, the
 * primitives of TypeScript that set the mode, the state set from outside, the selection cleared. The visit
 * of the insert mode opens when that mode is entered and closes when it is left. A workspace applied is not
 * a change of the mode: its swap drops the edit begun and the visit.
 */
export function visitOfMode(model: EditorModel, from: EditorModel["mode"], to: EditorModel["mode"]): void {
  const name = nameOfCurrentBuffer(model);
  const buffer = model.currentBuffer;
  if (!name || !buffer || from === to) return;
  if (to === "insert") beginInsertVisit(model.session.undoRedo, name, buffer, model.cursorPosition.line, model.cursorPosition.column);
  else if (from === "insert") endInsertVisit(model.session.undoRedo, name, buffer, model.cursorPosition.line, model.cursorPosition.column);
}

/**
 * The insert mode is left (#452): what the visit made of the buffer is one edit, under the description the
 * visit began with. A visit that changed nothing is not recorded. One that ends in another buffer is not
 * recorded either: the state before it is not known there.
 * @returns The description of the edit recorded, or nothing when none was
 */
export function endInsertVisit(state: UndoRedoDomainState, name: string, buffer: TextBuffer, cursorLine: number, cursorColumn: number): string | undefined {
  const visit = state.visit;
  state.visit = null;
  if (!visit || visit.name !== name || visit.buffer === buffer) return undefined;
  pushToHistory(historyOfName(state, name), visit.description, buffer, cursorLine, cursorColumn, visit.cursorLine, visit.cursorColumn, visit.buffer);
  return visit.description;
}

/** The history of the buffer NAME: made when it has none yet. */
function historyOfName(state: UndoRedoDomainState, name: string): UndoRedoState {
  let history = state.histories.get(name);
  if (!history) {
    history = { items: [], index: -1, initial: null };
    state.histories.set(name, history);
  }
  return history;
}

/**
 * Push a new edit to the history of a buffer
 * @param history - The history of the buffer that was edited
 * @param description - Description of the edit
 * @param buffer - Buffer as it is after the edit
 * @param cursorLine - Optional cursor line position after the edit
 * @param cursorColumn - Optional cursor column position after the edit
 * @param preCursorLine - Optional cursor line immediately before the edit
 * @param preCursorColumn - Optional cursor column immediately before the edit
 */
function pushToHistory(
  history: UndoRedoState,
  description: string,
  buffer: TextBuffer,
  cursorLine?: number,
  cursorColumn?: number,
  preCursorLine?: number,
  preCursorColumn?: number,
  before?: TextBuffer
): void {
  // If we're not at the end of history, truncate future history (branch clearing)
  if (history.index < history.items.length - 1) {
    history.items = history.items.slice(0, history.index + 1);
  }

  // Add new edit to history
  const item: HistoryItem = {
    description,
    buffer,
    before,
    cursorLine,
    cursorColumn,
    preCursorLine,
    preCursorColumn
  };

  history.items.push(item);
  history.index = history.items.length - 1;
}

export function createUndoRedoOps(
  undoState: UndoRedoDomainState,
  getCurrentBuffer: () => TextBuffer | null,
  setCurrentBuffer: (buffer: TextBuffer) => void,
  getCursorLine: () => number,
  setCursorLine: (line: number) => void,
  getCursorColumn: () => number,
  setCursorColumn: (column: number) => void,
  getStatusMessage: () => string,
  setStatusMessage: (msg: string) => void,
  isReadOnly?: () => boolean,
  /** The name of the buffer that is current: the key of its history (#452). Without it every buffer is one. */
  getCurrentBufferName?: () => string | undefined,
): { api: Map<string, TLispFunctionImpl>; reset: () => void; setInitialBuffer: (buffer: TextBuffer) => void } {
  // CHORE-44 Change 1: per-editor undo/redo state lives on the model-held
  // `undoState` parameter (model.session.undoRedo). The history helpers below
  // close over and mutate that object in place; no module-global state.

/** The key of the history of the buffer that is current. */
function currentName(): string {
  return getCurrentBufferName?.() ?? "";
}

/**
 * Reset undo/redo state (for testing): the history of every buffer is forgotten.
 */
function resetUndoRedoState(): void {
  // CHORE-39 Phase 4: reset via State-monad immutable updates
  // (stateUtils.updateProperty) — commits fresh values.
  const resetHistories = stateUtils.updateProperty<UndoRedoDomainState, "histories">("histories", new Map<string, UndoRedoState>());
  const resetPending = stateUtils.updateProperty<UndoRedoDomainState, "pending">("pending", null);
  const resetVisit = stateUtils.updateProperty<UndoRedoDomainState, "visit">("visit", null);
  const resetAside = stateUtils.updateProperty<UndoRedoDomainState, "aside">("aside", new Map<string, Map<string, UndoRedoState>>());
  const [, afterHistories] = resetHistories.run(undoState);
  const [, afterPending] = resetPending.run(afterHistories);
  const [, afterVisit] = resetVisit.run(afterPending);
  const [, next] = resetAside.run(afterVisit);
  undoState.histories = next.histories;
  undoState.pending = next.pending;
  undoState.visit = next.visit;
  undoState.aside = next.aside;
}

/**
 * Get the undo history of the buffer that is current: made when the buffer has none yet.
 */
function historyOfCurrent(): UndoRedoState {
  return historyOfName(undoState, currentName());
}

/**
 * Set the state of the current buffer before its first edit
 */
function setInitialBuffer(buffer: TextBuffer): void {
  historyOfCurrent().initial = { buffer, cursorLine: getCursorLine(), cursorColumn: getCursorColumn() };
}

/**
 * Undo the last edit of the buffer that is current
 * @param setCurrentBuffer - Function to set current buffer
 * @param setCursorLine - Function to set cursor line
 * @param setCursorColumn - Function to set cursor column
 * @returns Either error or success: what was undone, or why nothing was
 */
function undo(
  setCurrentBuffer: (buffer: TextBuffer) => void,
  setCursorLine?: (line: number) => void,
  setCursorColumn?: (column: number) => void
): Either<AppError, TLispValue> {
  const history = undoState.histories.get(currentName());
  // Check if we can undo
  if (!history || history.index < 0) {
    return Either.right(createString("Already at oldest change"));
  }

  // Snapshot the item being undone before mutating undoState. Its pre-edit cursor
  // is where the user was when they triggered the change; that's the cursor
  // we want to restore on undo.
  const undoneItem = history.items[history.index]!;
  const restoreCursor = (line: number | undefined, column: number | undefined): void => {
    if (setCursorLine && line !== undefined && line !== null) {
      setCursorLine(line);
    }
    if (setCursorColumn && column !== undefined && column !== null) {
      setCursorColumn(column);
    }
  };

  // Put back the buffer as it was when the edit began (#452): that state holds what the person
  // made of the buffer before the edit, recorded or not. An item made without it (undo-history-push
  // alone) puts back the text after the edit before it, or the first state of the buffer given by
  // hand. The cursor goes back to where it was before the edit (the pre-edit cursor of the item): for an
  // edit recorded through undo-begin and undo-commit that is always so. An item made by undo-history-push
  // alone takes, on each axis, the coordinate it was given before the edit, else the cursor after the edit
  // before it, else the cursor of the first state, else the coordinate it was given after it; a coordinate
  // found on none of these leaves the cursor as it is on that axis.
  history.index--;
  const previous = history.index >= 0 ? history.items[history.index] : undefined;
  const before = undoneItem.before ?? previous?.buffer ?? history.initial?.buffer;
  if (before) {
    setCurrentBuffer(before);
  }
  restoreCursor(undoneItem.preCursorLine ?? previous?.cursorLine ?? history.initial?.cursorLine ?? undoneItem.cursorLine, undoneItem.preCursorColumn ?? previous?.cursorColumn ?? history.initial?.cursorColumn ?? undoneItem.cursorColumn);
  return before
    ? Either.right(createString(`Undid: ${undoneItem.description}`))
    : Either.right(createString("Already at oldest change"));
}

/**
 * Redo the next undone edit of the buffer that is current
 * @param setCurrentBuffer - Function to set current buffer
 * @param setCursorLine - Function to set cursor line
 * @param setCursorColumn - Function to set cursor column
 * @returns Either error or success: what was redone, or why nothing was
 */
function redo(
  setCurrentBuffer: (buffer: TextBuffer) => void,
  setCursorLine?: (line: number) => void,
  setCursorColumn?: (column: number) => void
): Either<AppError, TLispValue> {
  const history = undoState.histories.get(currentName());
  // Check if we can redo
  if (!history || history.index >= history.items.length - 1) {
    return Either.right(createString("Already at newest change"));
  }

  // Move to the next state of THIS buffer
  history.index++;
  const item = history.items[history.index]!;

  // Restore buffer and cursor
  setCurrentBuffer(item.buffer);
  if (setCursorLine && item.cursorLine !== undefined) {
    setCursorLine(item.cursorLine);
  }
  if (setCursorColumn && item.cursorColumn !== undefined) {
    setCursorColumn(item.cursorColumn);
  }

  return Either.right(createString(`Redid: ${item.description}`));
}

  const api = new Map<string, TLispFunctionImpl>();

  /**
   * Begin an undoable T-Lisp edit by capturing the current immutable buffer and the name it has.
   * undo-begin [description] — a change that enters the insert mode gives the description its edit is
   * recorded under (#452): the edit is closed when the insert mode is left, with what was typed.
   */
  api.set("undo-begin", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length > 1 || (args.length === 1 && args[0]!.type !== 'string')) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-begin requires 0 arguments, or 1 string argument: the description of the edit',
        'args',
        args,
        '0 arguments, or 1 string argument'
      ));
    }

    undoState.pending = {
      name: currentName(),
      buffer: getCurrentBuffer() as TextBuffer,
      cursorLine: getCursorLine(),
      cursorColumn: getCursorColumn(),
      description: args.length === 1 ? (args[0]!.value as string) : undefined
    };
    return Either.right(createNil());
  });

  /**
   * undo-visit-end - end the visit of the insert mode (#452): what the visit made of the buffer is one
   * edit of the history of the buffer. The handler of the insert mode calls it when it leaves the mode
   * without `editor-set-mode` (Escape); `editor-set-mode` closes the visit itself.
   * Usage: (undo-visit-end)
   */
  api.set("undo-visit-end", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length > 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-visit-end requires 0 arguments',
        'args',
        args,
        '0 arguments'
      ));
    }

    const currentBuffer = getCurrentBuffer();
    if (!currentBuffer) return Either.right(createNil());
    const description = endInsertVisit(undoState, currentName(), currentBuffer, getCursorLine(), getCursorColumn());
    return Either.right(description === undefined ? createNil() : createString(description));
  });

  /**
   * Commit an undoable T-Lisp edit when the immutable buffer changed (#452: the edit goes to the
   * history of the buffer where it began and ended, with the state of the buffer when it began).
   */
  api.set("undo-commit", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length !== 1 || args[0]!.type !== 'string') {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-commit requires 1 string argument: description',
        'args',
        args,
        '1 string argument'
      ));
    }

    const pending = undoState.pending;
    undoState.pending = null;
    const currentBuffer = getCurrentBuffer();
    // An edit that changes nothing is not recorded. An edit that began in one buffer and ended in
    // another is not recorded either: the state before it is not known.
    if (!pending || !currentBuffer || pending.buffer === currentBuffer || pending.name !== currentName()) {
      return Either.right(createNil());
    }
    const history = historyOfCurrent();
    pushToHistory(
      history,
      args[0]!.value as string,
      currentBuffer,
      getCursorLine(),
      getCursorColumn(),
      pending.cursorLine,
      pending.cursorColumn,
      pending.buffer
    );

    return Either.right(createNil());
  });

  /**
   * The read-only buffers (#341, buffer-readonly.ts): `isReadOnly` says whether
   * the current buffer is one. Undo and redo put an older snapshot of a buffer
   * in the place of the current one, so they ask before anything of the history
   * moves, like every primitive that changes the text of the current buffer
   * (#426: the source of a definition that the key s opens). They answer as
   * they answer a history with nothing to put back: a message, not an error.
   * An editor that gives no question refuses nothing.
   */
  const readOnly = (): boolean => (isReadOnly ? isReadOnly() : false);

  /**
   * undo - undo the last edit of the current buffer (u command in Vim); answers what was undone,
   * or why nothing was (#452)
   * Usage: (undo)
   */
  api.set("undo", interactiveCommand((args: TLispValue[]): Either<AppError, TLispValue> => {
    // No arguments allowed
    if (args.length > 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo requires 0 arguments',
        'args',
        args,
        '0 arguments'
      ));
    }
    if (readOnly()) {
      setStatusMessage("Buffer is read-only");
      return Either.right(createString("Buffer is read-only"));
    }

    const result = undo(setCurrentBuffer, setCursorLine, setCursorColumn);

    // Set status message if there's one
    if (Either.isRight(result) && result.right.type === 'string') {
      setStatusMessage(result.right.value as string);
    }

    return result;
  }));

  /**
   * redo - redo the edit of the current buffer that was undone last (Ctrl+r command in Vim);
   * answers what was redone, or why nothing was (#452)
   * Usage: (redo)
   */
  api.set("redo", interactiveCommand((args: TLispValue[]): Either<AppError, TLispValue> => {
    // No arguments allowed
    if (args.length > 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'redo requires 0 arguments',
        'args',
        args,
        '0 arguments'
      ));
    }
    if (readOnly()) {
      setStatusMessage("Buffer is read-only");
      return Either.right(createString("Buffer is read-only"));
    }

    const result = redo(setCurrentBuffer, setCursorLine, setCursorColumn);

    // Set status message if there's one
    if (Either.isRight(result) && result.right.type === 'string') {
      setStatusMessage(result.right.value as string);
    }

    return result;
  }));

  /**
   * undo-history-push - push a new edit to the history of the current buffer (without the state
   * before the first edit: `undo-begin` and `undo-commit` are the way an edit is recorded)
   * Usage: (undo-history-push description buffer [cursor-line] [cursor-column] [pre-cursor-line] [pre-cursor-column])
   */
  api.set("undo-history-push", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // Requires at least 2 arguments (description, buffer)
    if (args.length < 2) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-history-push requires at least 2 arguments: description, buffer, [cursor-line], [cursor-column], [pre-cursor-line], [pre-cursor-column]',
        'args',
        args,
        '2-6 arguments'
      ));
    }

    const descArg = args[0]!;
    if (descArg.type !== 'string') {
      return Either.left(createValidationError(
        'TypeError',
        'undo-history-push description must be a string',
        'args[0]',
        descArg,
        'string'
      ));
    }

    // For the buffer argument, we expect it to be passed directly as a TextBuffer
    // This is an internal API, so we'll extract it from the special value
    const bufferArg = args[1]!;
    if (typeof bufferArg !== 'object' || !('buffer' in bufferArg)) {
      return Either.left(createValidationError(
        'TypeError',
        'undo-history-push buffer must be a TextBuffer',
        'args[1]',
        bufferArg,
        'TextBuffer'
      ));
    }

    const buffer = (bufferArg as { buffer: TextBuffer }).buffer;

    // Optional cursor positions (post-edit and pre-edit)
    let cursorLine: number | undefined = undefined;
    let cursorColumn: number | undefined = undefined;
    let preCursorLine: number | undefined = undefined;
    let preCursorColumn: number | undefined = undefined;

    if (args.length >= 3 && args[2]!.type === 'number') {
      cursorLine = args[2]!.value as number;
    }

    if (args.length >= 4 && args[3]!.type === 'number') {
      cursorColumn = args[3]!.value as number;
    }

    if (args.length >= 5 && args[4]!.type === 'number') {
      preCursorLine = args[4]!.value as number;
    }

    if (args.length >= 6 && args[5]!.type === 'number') {
      preCursorColumn = args[5]!.value as number;
    }

    pushToHistory(historyOfCurrent(), descArg.value as string, buffer, cursorLine, cursorColumn, preCursorLine, preCursorColumn);
    return Either.right(createNil());
  });

  /**
   * undo-history-forget - forget the undo history of the current buffer (#393): its edits, the edit
   * begun in it and the visit of the insert mode open in it. The histories of the other buffers stay.
   * A mode whose text must never come back calls it where that text is written (the REPL, after a
   * form and its value are printed): the next visit of the insert mode begins the history there.
   * Usage: (undo-history-forget)
   */
  api.set("undo-history-forget", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length > 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-history-forget requires 0 arguments',
        'args',
        args,
        '0 arguments'
      ));
    }

    forgetBufferHistory(undoState, currentName());
    return Either.right(createNil());
  });

  /**
   * undo-history-clear - clear the undo history of every buffer
   * Usage: (undo-history-clear)
   */
  api.set("undo-history-clear", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // No arguments allowed
    if (args.length > 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-history-clear requires 0 arguments',
        'args',
        args,
        '0 arguments'
      ));
    }

    resetUndoRedoState();
    return Either.right(createNil());
  });

  /**
   * undo-history-count - the number of edits in the history of the current buffer (#452)
   * Usage: (undo-history-count)
   */
  api.set("undo-history-count", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // No arguments allowed
    if (args.length > 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-history-count requires 0 arguments',
        'args',
        args,
        '0 arguments'
      ));
    }

    const history = undoState.histories.get(currentName());
    return Either.right(createNumber(history ? history.items.length : 0));
  });

  /**
   * undo-get-status - get current status message
   * Usage: (undo-get-status)
   */
  api.set("undo-get-status", (args: TLispValue[]): Either<AppError, TLispValue> => {
    // No arguments allowed
    if (args.length > 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'undo-get-status requires 0 arguments',
        'args',
        args,
        '0 arguments'
      ));
    }

    const message = getStatusMessage();
    return Either.right(createString(message));
  });

  return { api, reset: resetUndoRedoState, setInitialBuffer };
}
