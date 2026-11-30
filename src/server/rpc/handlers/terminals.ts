/**
 * @file rpc/handlers/terminals.ts
 * @description SPEC-365 (#365, part A) — the calls for terminals: start one
 *   with a command and a folder, send text and keys to it by its id, read
 *   its screen as text, wait for a row, list the terminals, make one the
 *   terminal the frame shows, and close it.
 *   @see docs/specs/SPEC-365-terminal-calls.md
 *
 * The handlers hold no editor logic. They give the facts of the terminal
 * manager to a program, and the two decisions that exist are T-Lisp's:
 * `shell-show` (which terminal the frame shows, and the terminal mode) and
 * `shell-close`. Bytes reach a process through one door (`sendToTerminal`),
 * where the rule of the owner is asked.
 *
 * Every call takes an optional `frameId`: the frame that shows the terminal.
 * It must be a frame of the calling connection (a frame belongs to its
 * client, RFC-047 §4.9). Without it the frame is the active one, as for
 * every call that names none.
 */

import type { ServerContext } from "./context.ts";
import type {
  TerminalStartParams, TerminalStartResult,
  TerminalListParams, TerminalListResult,
  TerminalSendParams, TerminalSendResult, TerminalSendKeyParams,
  TerminalReadParams, TerminalReadResult,
  TerminalWaitParams, TerminalWaitResult,
  TerminalShowParams, TerminalShowResult,
  TerminalCloseParams, TerminalCloseResult,
  TerminalInfo, TerminalTarget, TerminalHandlers,
} from "../types.ts";
import type { Frame } from "../../../core/contracts/workspace.ts";
import type { TerminalManager, TerminalInfo as TerminalFacts } from "../../../core/terminal-manager.ts";
import { CALLER_IS_A_CALL, mayControlTerminal, refusalMessage, type TerminalOwner } from "../../../core/terminal-owner.ts";
import { Either } from "../../../utils/task-either.ts";
import { runInScope } from "../../../tlisp/evaluation-scope.ts";
import { sendToTerminal, keyBytesOrError } from "../../../editor/api/shell-ops.ts";
import { TERMINAL_WAIT_DEFAULT_MS } from "../../../core/terminal-manager.ts";

/** The frame of a call: the one it names, when it is its own; else the active one. */
const frameOfCall = (ctx: ServerContext, params: TerminalTarget): Frame | undefined => {
  const frame = ctx.resolveFrameOptional(params);
  if (params.frameId && !frame) throw new Error(`Frame not found: ${params.frameId}`);
  if (params.frameId && frame && ctx.frameObservability.get(frame.id)?.clientId !== params.clientId) {
    throw new Error(`Frame ${frame.id} belongs to another client`);
  }
  return frame;
};

/** The terminal a call names, or the error. */
const terminalOf = (terminalManager: TerminalManager, id: string) => {
  const term = terminalManager.get(id);
  if (!term) throw new Error(`No terminal ${id}`);
  return term;
};

/** Run a T-Lisp function of the shell module in the scope of a call, for the frame of the call. */
const runShellFunction = async (ctx: ServerContext, frame: Frame | undefined, name: "shell-show" | "shell-close", id: string): Promise<void> => {
  const interpreter = ctx.editor.getInterpreter();
  // The id is made by the manager (`term-` and eight hex digits): it is safe in a literal.
  const code = `(editor/commands/shell/${name} "${id}")`;
  // A call: no `frameKey`. The primitives ask the rule of the owner with it.
  const scope = { origin: "eval" as const, owner: frame?.id };
  const result = interpreter.executeAsync
    ? await runInScope(scope, () => interpreter.executeAsync!(code))
    : runInScope(scope, () => interpreter.execute(code));
  if (Either.isLeft(result)) throw new Error(result.left.message);
};

/** Say it when a call may not feed the terminal or close it (a terminal that a frame started). */
const assertCallMayControl = (terminalManager: TerminalManager, id: string): void => {
  const term = terminalOf(terminalManager, id);
  if (!mayControlTerminal(term.owner, CALLER_IS_A_CALL)) throw new Error(refusalMessage(id, term.owner));
};

/** Copy the state of the editor into the frame of the call after a change. */
const syncAfter = (ctx: ServerContext, frame: Frame | undefined): void => {
  if (frame) ctx.syncEditorToFrame(frame);
  else ctx.syncEditorToAllFrames();
};

/** The id of the terminal the editor shows now, when it is in the terminal mode. */
const shownTerminalId = (ctx: ServerContext): string | undefined => {
  if (ctx.editor.getState().mode !== "terminal") return undefined;
  const result = ctx.editor.getInterpreter().execute("(shell-active-terminal-id)") as unknown as
    | { _tag: "Left" }
    | { _tag: "Right"; right: { type: string; value: unknown } };
  return result._tag === "Right" && result.right.type === "string" ? (result.right.value as string) : undefined;
};

/** An owner as the wire gives it. */
const ownerOnTheWire = (owner: TerminalOwner): { owner: "frame"; frameId: string } | { owner: "call" } =>
  owner === "call" ? { owner: "call" } : { owner: "frame", frameId: owner.frame };

/** A terminal as the wire gives it. */
const infoOnTheWire = (info: TerminalFacts, shown: string | undefined): TerminalInfo => ({
  id: info.id,
  pid: info.pid,
  alive: info.alive,
  command: info.command,
  args: info.args,
  cwd: info.cwd,
  cols: info.cols,
  rows: info.rows,
  ...ownerOnTheWire(info.owner),
  shown: info.id === shown,
});

/** The answer of a call that makes the frame show a terminal. */
const shownResult = (id: string, frame: Frame | undefined): { id: string; shown: true; frameId?: string } =>
  frame ? { id, shown: true, frameId: frame.id } : { id, shown: true };

/** Build the terminal-domain handlers bound to a `ServerContext`. */
export function createTerminalHandlers(ctx: ServerContext): TerminalHandlers {
  /** The manager of the editor, where the terminals of the editor live. */
  const terminals = (): TerminalManager => {
    const terminalManager = ctx.getTerminalManager();
    if (!terminalManager) throw new Error("This editor has no terminal manager");
    return terminalManager;
  };

  /** The id of the terminal the editor shows now, when it is in the terminal mode. */
  const shownTerminalId = (): string | undefined => {
    if (ctx.editor.getState().mode !== "terminal") return undefined;
    const result = ctx.editor.getInterpreter().execute("(shell-active-terminal-id)") as unknown as
      | { _tag: "Left" }
      | { _tag: "Right"; right: { type: string; value: unknown } };
    return result._tag === "Right" && result.right.type === "string" ? (result.right.value as string) : undefined;
  };

  // ── The calls that change what a frame shows ────────────────────────────
  // As `eval`: the view of the frame is copied into the editor, the change
  // is made, and the state of the editor is copied back into the frame (or
  // into every frame when the call names none and no frame is active).
  // The frame shows the terminal that receives the keys: `shell-show` comes
  // before the first byte.

  const start = async (params: TerminalStartParams): Promise<TerminalStartResult> => {
    const frame = frameOfCall(ctx, params);
    if (frame) ctx.syncFrameToEditor(frame);
    // The command is run as it is given, with its arguments: no shell reads
    // them, and no T-Lisp literal is built from them.
    const id = terminals().createTerminal({ command: params.command, args: params.args, cwd: params.cwd, owner: "call" });
    await runShellFunction(ctx, frame, "shell-show", id);
    syncAfter(ctx, frame);
    return { terminal: { ...infoOnTheWire(terminals().info(id)!, id), shown: true } };
  };

  const send = async (params: TerminalSendParams): Promise<TerminalSendResult> => {
    const frame = frameOfCall(ctx, params);
    if (frame) ctx.syncFrameToEditor(frame);
    // A terminal that a frame started is not fed by a call: said before the
    // frame is touched. The door asks the rule again when the bytes go.
    assertCallMayControl(terminals(), params.id);
    await runShellFunction(ctx, frame, "shell-show", params.id);
    const result = sendToTerminal(terminals(), params.id, params.text);
    if (Either.isLeft(result)) throw new Error(result.left.message);
    syncAfter(ctx, frame);
    return shownResult(params.id, frame);
  };

  const sendKey = async (params: TerminalSendKeyParams): Promise<TerminalSendResult> => {
    const frame = frameOfCall(ctx, params);
    if (frame) ctx.syncFrameToEditor(frame);
    terminalOf(terminals(), params.id);
    const bytes = keyBytesOrError(params.key);
    if (Either.isLeft(bytes)) throw new Error(bytes.left.message);
    assertCallMayControl(terminals(), params.id);
    await runShellFunction(ctx, frame, "shell-show", params.id);
    const result = sendToTerminal(terminals(), params.id, bytes.right);
    if (Either.isLeft(result)) throw new Error(result.left.message);
    syncAfter(ctx, frame);
    return shownResult(params.id, frame);
  };

  const show = async (params: TerminalShowParams): Promise<TerminalShowResult> => {
    const frame = frameOfCall(ctx, params);
    if (frame) ctx.syncFrameToEditor(frame);
    terminalOf(terminals(), params.id);
    await runShellFunction(ctx, frame, "shell-show", params.id);
    syncAfter(ctx, frame);
    return shownResult(params.id, frame);
  };

  const close = async (params: TerminalCloseParams): Promise<TerminalCloseResult> => {
    const frame = frameOfCall(ctx, params);
    if (frame) ctx.syncFrameToEditor(frame);
    terminalOf(terminals(), params.id);
    // shell-close ends the terminal through shell-kill and shell-forget, where
    // the rule of the owner is asked: a terminal of a frame is not closed by
    // a call. When the frame showed it, the frame leaves the terminal mode.
    await runShellFunction(ctx, frame, "shell-close", params.id);
    syncAfter(ctx, frame);
    return frame ? { id: params.id, closed: true, frameId: frame.id } : { id: params.id, closed: true };
  };

  // ── The calls that only read (no sync) ──────────────────────────────────

  const list = (params: TerminalListParams): TerminalListResult => {
    frameOfCall(ctx, params);
    const terminalManager = terminals();
    const shown = shownTerminalId();
    return {
      terminals: terminalManager.list()
        .map((id) => terminalManager.info(id)!)
        .map((info) => infoOnTheWire(info, shown)),
    };
  };

  const read = (params: TerminalReadParams): TerminalReadResult => {
    frameOfCall(ctx, params);
    const term = terminalOf(terminals(), params.id);
    return {
      id: params.id,
      lines: terminals().getTextLines(params.id),
      width: term.screen.cols,
      height: term.screen.rows,
      alive: term.alive,
    };
  };

  const wait = async (params: TerminalWaitParams): Promise<TerminalWaitResult> => {
    frameOfCall(ctx, params);
    terminalOf(terminals(), params.id);
    const started = Date.now();
    // The daemon serves its other requests while this one waits: the screen
    // is looked at when the call comes and at every piece of output after.
    // A plain text by default; a regular expression when the call says so
    // (the guard made sure that it compiles). A row is tested on its own, and
    // the column is where the match starts.
    const expression = params.regex ? new RegExp(params.pattern) : undefined;
    const find = expression
      ? (row: string): number => expression.exec(row)?.index ?? -1
      : (row: string): number => row.indexOf(params.pattern);
    const found = await terminals().waitWith(params.id, find, params.timeoutMs ?? TERMINAL_WAIT_DEFAULT_MS);
    const waitedMs = Date.now() - started;
    return found.met
      ? { id: params.id, met: true, row: found.row!, column: found.column!, waitedMs }
      : { id: params.id, met: false, reason: found.reason!, waitedMs };
  };

  return {
    "terminal-start": start,
    "terminal-list": list,
    "terminal-send": send,
    "terminal-send-key": sendKey,
    "terminal-read": read,
    "terminal-wait": wait,
    "terminal-show": show,
    "terminal-close": close,
  };
}
