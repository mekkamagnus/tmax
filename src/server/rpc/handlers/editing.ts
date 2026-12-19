/**
 * @file rpc/handlers/editing.ts
 * @description CHORE-44 Change 5 — editing-domain RPC handlers (AC5.9).
 *
 * Handler bodies moved verbatim from `TmaxServer`:
 *   handleSaveFile, handleOpen, handleEval, handleInsert, handleKeypress,
 *   handleCommand, handleQuery.
 *
 * Every frame-sync call site, every error code, every result shape, and the
 * workspaceOverride exception are preserved bit-for-bit. Handlers operate
 * purely on `ServerContext` — no import of the concrete `TmaxServer` class.
 *
 * The sync-policy invariants (AC5.3–5.5) are encoded by where these handlers
 * call the ctx.sync* helpers (see the SYNC_POLICY table in router.ts for the
 * authoritative per-method declaration; the spies in server-frame-sync.test.ts
 * assert the resulting call counts).
 */

import type { ServerContext } from "./context.ts";
import type {
  OpenParams, OpenResult,
  EvalParams, EvalResult,
  CommandParams, CommandResult,
  QueryParams, QueryResult,
  InsertParams, InsertResult,
  KeypressParams, KeypressResult,
  SaveFileParams, SaveFileResult,
} from "../types.ts";
import { editorStateToJson, renderHeightForTerminalSize, withTransientRevision } from "../../serialize.ts";
import { withTerminalOfFrame } from "../../frame-terminal.ts";
import { Either } from "../../../utils/task-either.ts";
import { runInScope } from "../../../tlisp/evaluation-scope.ts";
import { expandHomePath } from "../../../core/file-text.ts";
import type { EvalError } from "../../../error/types.ts";
import type { TLispValue } from "../../../tlisp/types.ts";
import { statSync } from "node:fs";
/**
 * A string for the reader of T-Lisp (SPEC-504, #504, round 7). The reader takes the escapes `\n`,
 * `\t`, `\r`, `\e`, `\\` and `\\"`, and reads any other `\x` as `x`: `JSON.stringify` is no
 * quoting for it.
 */
export const tlispStringOf = (text: string): string => {
  const escapes: Record<string, string> = { "\\": "\\\\", "\"": "\\\"", "\n": "\\n", "\t": "\\t", "\r": "\\r", "\x1b": "\\e" };
  return `"${text.replace(/[\\\n\t\r"\x1b]/g, (char) => escapes[char] ?? char)}"`;
};

/**
 * The time of a file as the T-Lisp `file-modtime` answers it, or `""` when the file is not there (#624).
 */
const fileTimeOf = (path: string): string => {
  try {
    return statSync(path).mtime.toISOString();
  } catch {
    return "";
  }
};

/** Build the editing-domain handlers bound to a `ServerContext`. */
export function createEditingHandlers(ctx: ServerContext): {
  open: (params: OpenParams) => Promise<OpenResult>;
  eval: (params: EvalParams) => Promise<EvalResult>;
  command: (params: CommandParams) => Promise<CommandResult>;
  query: (params: QueryParams) => Promise<QueryResult>;
  insert: (params: InsertParams) => Promise<InsertResult>;
  keypress: (params: KeypressParams) => Promise<KeypressResult>;
  "save-file": (params: SaveFileParams) => Promise<SaveFileResult>;
} {
  /**
   * Ask T-Lisp, as an eval of this request asks it (#624): in the scope of the request and its frame.
   * A form which did not run is an error of the request.
   */
  const askTlisp = async (frame: ReturnType<typeof ctx.resolveFrameOptional>, code: string): Promise<TLispValue> => {
    const interpreter = ctx.editor.getInterpreter();
    const scope = { origin: "eval" as const, owner: frame?.id };
    const result = interpreter.executeAsync
      ? await runInScope(scope, () => interpreter.executeAsync!(code))
      : runInScope(scope, () => interpreter.execute(code));
    if (Either.isLeft(result)) {
      const failure = result.left as { message?: string };
      throw new Error(`T-Lisp did not run (${code}): ${failure.message ?? String(result.left)}`);
    }
    return result.right;
  };

  /**
   * Save the buffer shown through the ONE door of a save, the T-Lisp `save-buffer` (#624): it refuses a
   * file which changed on the disk since the buffer came to know it, whatever door asks. It answers the
   * path when it wrote and nil when it did not (a refusal, or a buffer with no file); the line of the editor
   * then says why. `filename` is given for a save under a name only.
   */
  const saveThroughTlisp = async (frame: ReturnType<typeof ctx.resolveFrameOptional>, filename?: string): Promise<{ written: boolean; said: string }> => {
    const answer = await askTlisp(frame, filename === undefined ? "(save-buffer)" : `(save-buffer ${tlispStringOf(filename)})`);
    return { written: answer.type === "string", said: ctx.editor.getState().statusMessage ?? "" };
  };

  // ── save-file ───────────────────────────────────────────────────────────
  const saveFile = async (params: SaveFileParams): Promise<SaveFileResult> => {
    const frame = ctx.resolveFrameOptional(params);
    const workspaceOverride = ctx.isWorkspaceOverride(frame, params?.workspaceId);
    if (frame && !workspaceOverride) ctx.syncFrameToEditor(frame);

    const filename = params?.filename ?? ctx.editor.getState().currentFilename;
    if (!filename) {
      throw new Error('No filename to save to (open a file or provide a filename param)');
    }

    // #624: the name is passed for a save under a name only; a plain save lets `save-buffer` take the
    // file of the buffer, as `:w` does (no new association of the buffer, no new mode).
    const saved = await saveThroughTlisp(frame, params?.filename);
    if (!saved.written) {
      throw new Error(saved.said === "" ? `Not saved: ${filename}` : saved.said);
    }

    ctx.captureActiveWorkspace();
    if (frame && !workspaceOverride) ctx.syncEditorToFrame(frame); else ctx.syncEditorToAllFrames();

    return { success: true, saved: filename };
  };

  // ── withWorkspaceOverride HOF (#16) ─────────────────────────────────────
  // Extracts the common resolve/activate/restore scaffolding from the
  // open/eval/insert/command handlers. Uses try/finally (NOT bracket — these
  // handlers propagate restore errors; bracket swallows them).
  // "Accept the relax": activate errors propagate raw (not wrapped in
  // handler-specific error messages) — a codex-acknowledged behavior change.
  async function withWorkspaceOverride<T>(
    params: { frameId?: string; workspaceId?: string },
    body: (frame: ReturnType<typeof ctx.resolveFrameOptional>, workspaceOverride: boolean) => Promise<T>,
  ): Promise<T> {
    const frame = ctx.resolveFrameOptional(params);
    const workspaceOverride = ctx.isWorkspaceOverride(frame, params?.workspaceId);
    const previousWorkspaceId = ctx.getActiveWorkspaceId();
    const previousFrameId = ctx.getActiveFrameId();
    // #449: for the time of the command, the terminal of the editor is the terminal of the frame
    const terminalSize = frame && ctx.frameObservability.get(frame.id)?.terminalSize;
    return withTerminalOfFrame(ctx.editor, terminalSize, async () => {
      try {
        await ctx.activateFrameWorkspace(frame, params?.workspaceId);
        return await body(frame, workspaceOverride);
      } finally {
        await ctx.restoreWorkspaceAfterOverride(workspaceOverride, previousWorkspaceId, previousFrameId);
      }
    });
  }

  // ── open ────────────────────────────────────────────────────────────────
  const open = async (params: OpenParams): Promise<OpenResult> => {
    const filepath = params.filepath;

    if (!filepath) {
      throw new Error('Filepath is required');
    }

    return withWorkspaceOverride(params, async (frame, workspaceOverride) => {
      // SPEC-504 (#504, rounds 5 to 7): a file whose live buffer keeps a text which is not in the
      // file is SHOWN, not read: reading the disk into the buffer replaced the kept text (the harm
      // of the issue), and the debounce then wrote the loss. The kept open is made ONCE, in T-Lisp
      // (`find-file-show-kept`, the function `find-file-open` calls): the switch a plain open makes
      // on that buffer, the mode of its file, the sentence on the status line and in *Messages*. It
      // runs here as an eval runs, in the scope of this request. A file with no such buffer opens as
      // before, by the code below.
      const kept = ctx.keptBufferForFile(filepath);
      if (kept !== undefined) {
        // The frame shows a place in the buffer which is left: it goes to the editor first, as
        // before an eval, so that the capture of the workspace keeps it.
        if (frame && !workspaceOverride) ctx.syncFrameToEditor(frame);
        const interpreter = ctx.editor.getInterpreter();
        const scope = { origin: "eval" as const, owner: frame?.id };
        const code = `(find-file-show-kept ${tlispStringOf(kept)})`;
        const shown = interpreter.executeAsync
          ? await runInScope(scope, () => interpreter.executeAsync!(code))
          : runInScope(scope, () => interpreter.execute(code));
        // A function which did not run fails the request: `kept: true` is said of a buffer which is shown.
        if (Either.isLeft(shown)) {
          const failure = shown.left as { message?: string };
          throw new Error(`The buffer "${kept}" keeps its text and was not shown: ${failure.message ?? String(shown.left)}`);
        }
        ctx.captureActiveWorkspace();
        ctx.scheduleDirtyWorkspaceSave(ctx.getActiveWorkspaceId());
        if (frame && !workspaceOverride) ctx.syncEditorToFrame(frame); else ctx.syncEditorToAllFrames();
        const after = ctx.editor.getState();
        // `buffer` is the NAME of the buffer shown, which may be another than the spelling of the
        // request (a buffer renamed).
        return { buffer: kept, line: after.cursorPosition.line + 1, column: after.cursorPosition.column + 1, opened: true, kept: true };
      }
      // #624: the time of the file is read BEFORE its text, as `find-file-open` reads it: the buffer
      // which opens here comes to know its file at this moment.
      const known = fileTimeOf(expandHomePath(filepath));
      // Load the file content
      let content = '';
      try {
        // Under the name the editor reads it by: the client sends the path as typed, and a leading `~`
        // leads to the home (SPEC-504, round 8, F-44): an empty buffer named `~/…` would be told to keep a
        // text at the next open.
        content = await ctx.editor.getFilesystem().readFile(expandHomePath(filepath));
      } catch {
        // File doesn't exist, create empty buffer
        content = '';
      }
      // SPEC-504 (round 7, F-40): a file which is not a text holds no text, as `read-file-content`
      // reads it. Decoded as UTF-8 its bytes come back as U+FFFD, and the buffer which holds them
      // would be told at each later open to keep a text which is not in its file.
      if (content !== '' && ctx.fileIsNotText(filepath)) content = '';

      // Reset cursor/viewport to origin BEFORE createBuffer so createBuffer's
      // window-sync copies the origin cursor (not the stale prior-buffer one),
      // then again after with the filename/status. Without this, the first
      // insert after open targets the stale line and throws
      // 'Line N is out of bounds'. #55 / BUG-37.
      const ORIGIN_CURSOR = { line: 0, column: 0 };
      ctx.editor.setEditorState({
        ...ctx.editor.getState(),
        cursorPosition: ORIGIN_CURSOR,
        viewportTop: 0,
        viewportLeft: 0,
      });

      // #452: a file opened again while it is open is that buffer read again, not another buffer: its undo history stays.
      ctx.editor.createBuffer(filepath, content, true);
      const currentState = ctx.editor.getState();
      const newState = {
        ...currentState,
        currentFilename: filepath,
        statusMessage: `Opened ${filepath}`,
        cursorPosition: ORIGIN_CURSOR,
        viewportTop: 0,
        viewportLeft: 0,
      };

      ctx.editor.setEditorState(newState);
      ctx.editor.activateMajorModeForFile(filepath);
      ctx.logMessage(`Opened ${filepath}`, 'info', undefined, ctx.getActiveFrameId() ?? undefined);
      // #624: the buffer knows its file as it was read (the time read before the text; "" when the file
      // was not there). T-Lisp keeps the times. An editor whose save module is not loaded opens files as
      // before: the request does not fail for a time nobody keeps.
      try {
        await askTlisp(frame, `(save-know-file ${tlispStringOf(filepath)} ${tlispStringOf(known)})`);
      } catch {
        /* no time is kept: a buffer which knows no time of its file saves as it did before #624 */
      }

      ctx.captureActiveWorkspace();
      ctx.scheduleDirtyWorkspaceSave(ctx.getActiveWorkspaceId());
      if (frame && !workspaceOverride) ctx.syncEditorToFrame(frame); else ctx.syncEditorToAllFrames();

      return { buffer: filepath, line: 1, column: 1, opened: true };
    });
  };

  // ── eval ────────────────────────────────────────────────────────────────
  const evalHandler = async (params: EvalParams): Promise<EvalResult> => {
    const code = params.code;

    if (!code) {
      throw new Error('Code is required for eval');
    }

    return withWorkspaceOverride(params, async (frame, workspaceOverride) => {
      try {
      if (frame && !workspaceOverride) {
        ctx.syncFrameToEditor(frame);
      }

      // Execute the T-Lisp code using the interpreter
      const interpreter = ctx.editor.getInterpreter();
      // RFC-043, Phase 1: the request runs in the scope of an eval request,
      // with the frame it was made for.
      const evalScope = { origin: "eval" as const, owner: frame?.id };
      const result = interpreter.executeAsync
        ? await runInScope(evalScope, () => interpreter.executeAsync!(code))
        : runInScope(evalScope, () => interpreter.execute(code));

      // Handle Either return type - check _tag property
      if (Either.isLeft(result)) {
        const err = result.left as { message: string; diagnostic?: unknown };
        // Catch editor-quit signal and trigger graceful shutdown
        if (err.message === 'EDITOR_QUIT_SIGNAL') {
          ctx.syncEditorToAllFrames();
          ctx.scheduleShutdown(50);
          return { quitSignal: true };
        }
        const diagnostic = err.diagnostic ? ctx.diagnosticToJSON(err.diagnostic) : undefined;
        ctx.recordError('eval', new Error(err.message), undefined, undefined, diagnostic);
        // The diagnostic goes back to the caller. The reporting function is
        // called once here, as at every place that receives an uncaught error.
        ctx.editor.reportError(err as EvalError, { origin: "eval", owner: frame?.id });
        const e = new Error(err.message || 'T-Lisp evaluation error');
        (e as Error & { diagnostic?: typeof diagnostic }).diagnostic = diagnostic;
        throw e;
      }

      ctx.captureActiveWorkspace();
      ctx.scheduleDirtyWorkspaceSave(ctx.getActiveWorkspaceId());
      if (frame && !workspaceOverride) ctx.syncEditorToFrame(frame); else ctx.syncEditorToAllFrames();

      // Convert T-Lisp value to JSON-serializable format
      return ctx.tlispValueToJson(result.right);
    } catch (error) {
      if ((error as Error & { diagnostic?: unknown }).diagnostic) throw error;
      throw new Error(`T-Lisp evaluation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    });
  };

  // ── insert ──────────────────────────────────────────────────────────────
  const insert = async (params: InsertParams): Promise<InsertResult> => {
    const text = params.text;

    if (!text) {
      throw new Error('Text is required for insert');
    }

    return withWorkspaceOverride(params, async (frame, workspaceOverride) => {
      try {
        if (frame && !workspaceOverride) ctx.syncFrameToEditor(frame);

        const interpreter = ctx.editor.getInterpreter();
        const escaped = text
          .replace(/\\/g, '\\\\')
          .replace(/\n/g, '\\n')
          .replace(/\r/g, '\\r')
          .replace(/\t/g, '\\t')
          .replace(/"/g, '\\"');
        const result = interpreter.execute(`(buffer-insert "${escaped}")`);
        if (Either.isLeft(result)) {
          throw new Error(result.left.message || 'T-Lisp evaluation error');
        }

        ctx.captureActiveWorkspace();
        ctx.scheduleDirtyWorkspaceSave(ctx.getActiveWorkspaceId());
        if (frame && !workspaceOverride) ctx.syncEditorToFrame(frame); else ctx.syncEditorToAllFrames();

        return ctx.tlispValueToJson(result.right);
      } catch (error) {
        throw new Error(`Insert error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    });
  };

  // ── keypress ────────────────────────────────────────────────────────────
  const keypress = async (params: KeypressParams): Promise<KeypressResult> => {
    const key = params.key;
    if (!key) {
      throw new Error('Key is required for keypress');
    }

    try {
      // If a frame is available, keypresses should mutate that frame-local
      // state. tmaxclient --key does not know the TUI frame id, so it targets
      // the active frame.
      const frameId = params.frameId ?? ctx.getActiveFrameId();
      if (frameId) {
        const frame = ctx.getFrame(frameId);
        const workspaceOverride = ctx.isWorkspaceOverride(frame, params?.workspaceId);
        const previousWorkspaceId = ctx.getActiveWorkspaceId();
        const previousFrameId = ctx.getActiveFrameId();
        // #449: for the time of the key, the terminal of the editor is the terminal of the frame
        const frameTermSize = ctx.frameObservability.get(frameId)?.terminalSize;
        return withTerminalOfFrame(ctx.editor, frameTermSize, async () => {
          try {
            ctx.setActiveFrameId(frameId);
            await ctx.activateFrameWorkspace(frame, params?.workspaceId);
            if (!workspaceOverride) ctx.syncFrameToEditor(frame);
            // RFC-043, Phase 1: the key press runs in the scope of the frame
            // that made the request. A command that fails is reported there.
            await runInScope({ origin: "command", owner: frameId }, () => ctx.editor.handleKey(key));
            ctx.captureActiveWorkspace();
            ctx.scheduleDirtyWorkspaceSave(ctx.getActiveWorkspaceId());
            // Viewport-only wire (issue #46): embed only the rows the frame's
            // terminal can show, derived from its recorded terminalSize.
            const renderHeight = renderHeightForTerminalSize(frameTermSize);
            if (workspaceOverride) {
              ctx.syncEditorToAllFrames();
              return editorStateToJson(withTransientRevision(ctx.editor.getEditorState(), ctx.editor.tlispInterpreter), renderHeight, frameTermSize?.width);
            }
            ctx.syncEditorToFrame(frame);
            return editorStateToJson(withTransientRevision(ctx.frameToEditorState(frame), ctx.editor.tlispInterpreter), renderHeight, frameTermSize?.width);
          } finally {
            await ctx.restoreWorkspaceAfterOverride(workspaceOverride, previousWorkspaceId, previousFrameId);
          }
          });
      }
      // No frameId — operate on editor directly, then sync all frames
      await ctx.activateWorkspace(params?.workspaceId ?? ctx.getActiveWorkspaceId());
      await ctx.editor.handleKey(key);
      ctx.syncEditorToAllFrames();
      ctx.captureActiveWorkspace();
      ctx.scheduleDirtyWorkspaceSave(ctx.getActiveWorkspaceId());
      // #318 (gate r2): EVERY response carries the transient stamp — the
      // no-frameId keypress path too.
      return editorStateToJson(withTransientRevision(ctx.editor.getEditorState(), ctx.editor.tlispInterpreter));
    } catch (error) {
      if (error instanceof Error && error.message === 'EDITOR_QUIT_SIGNAL') {
        ctx.syncEditorToAllFrames();
        const state = editorStateToJson(withTransientRevision(ctx.editor.getEditorState(), ctx.editor.tlispInterpreter));
        ctx.scheduleShutdown(50);
        return { ...state, quitSignal: true };
      }
      throw error;
    }
  };

  // ── command ─────────────────────────────────────────────────────────────
  const command = async (params: CommandParams): Promise<CommandResult> => {
    const cmd = params.command;

    if (!cmd) {
      throw new Error('Command is required');
    }

    return withWorkspaceOverride(params, async (frame, workspaceOverride) => {
      // Read-only commands don't need frame sync
      switch (cmd) {
      case 'list-buffers': {
        const buffers = ctx.editor.getState().buffers;
        const names: string[] = [];
        buffers?.forEach((_buf, name) => names.push(name));
        return names;
      }
      case 'kill-buffer': {
        const bufferName = params.bufferName;
        if (bufferName) {
          const state = ctx.editor.getState();
          if (state.buffers?.has(bufferName)) {
            const newBuffers = new Map(state.buffers);
            newBuffers.delete(bufferName);
            ctx.editor.setEditorState({ ...state, buffers: newBuffers });
            ctx.captureActiveWorkspace();
            ctx.scheduleDirtyWorkspaceSave(ctx.getActiveWorkspaceId());
            if (frame && !workspaceOverride) ctx.syncEditorToFrame(frame); else ctx.syncEditorToAllFrames();
            return { success: true, killed: bufferName };
          } else {
            return { success: false, error: `Buffer ${bufferName} not found` };
          }
        }
        throw new Error('Buffer name required for kill-buffer');
      }
      case 'save-buffer': {
        if (frame && !workspaceOverride) ctx.syncFrameToEditor(frame);

        const currentFile = ctx.editor.getState().currentFilename;
        if (currentFile) {
          // #624: the one door of a save. A refusal (the file changed on the disk since the buffer knew
          // it) is a failure of the command, with the words of the line.
          const saved = await saveThroughTlisp(frame);
          ctx.captureActiveWorkspace();
          if (frame && !workspaceOverride) ctx.syncEditorToFrame(frame); else ctx.syncEditorToAllFrames();
          if (!saved.written) return { success: false, error: saved.said === "" ? `Not saved: ${currentFile}` : saved.said };
          return { success: true, saved: currentFile };
        }
        throw new Error('No file to save');
      }
      case 'server-info':
        return ctx.buildStatus();
      case 'describe-function': {
        const functionName = params.functionName;
        if (functionName) {
          return ctx.getFunctionDocumentation(functionName);
        }
        throw new Error('Function name required for describe-function command');
      }
      case 'describe-variable': {
        const variableName = params.variableName;
        if (variableName) {
          return ctx.getVariableDocumentation(variableName);
        }
        throw new Error('Variable name required for describe-variable command');
      }
      case 'apropos-command': {
        const pattern = params.pattern;
        if (pattern) {
          return ctx.findCommandsByPattern(pattern);
        }
        throw new Error('Pattern required for apropos-command');
      }
      case 'find-usages': {
        const funcName = params.functionName;
        if (funcName) {
          return ctx.findFunctionUsages(funcName);
        }
        throw new Error('Function name required for find-usages command');
      }
      default:
        throw new Error(`Unknown command: ${cmd}`);
      }
    });
  };

  // ── query ───────────────────────────────────────────────────────────────
  const query = async (params: QueryParams): Promise<QueryResult> => {
    const q = params.query;
    // N4: read-only query — do not mutate editor state via activateFrameWorkspace
    const frame = ctx.resolveFrameOptional(params);
    const frameWorkspaceId = frame?.workspaceId;
    const frameWorkspace = frameWorkspaceId && frameWorkspaceId !== ctx.getActiveWorkspaceId()
      ? ctx.workspaces.get(frameWorkspaceId)
      : undefined;
    const state = frame && frameWorkspace
      ? ctx.frameToEditorState(frame)
      : ctx.editor.getState();

    switch (q) {
      case 'buffers': {
        return frameWorkspace
          ? ctx.bufferDetailsForWorkspace(frameWorkspace, frame?.currentBufferName ?? frameWorkspace.currentBufferName)
          : ctx.editor.getBufferDetails();
      }
      case 'variables':
        // Return variables from T-Lisp interpreter
        return ctx.getTlispVariables();
      case 'keybindings':
        return state.config.keyBindings;
      case 'full-state': {
        const bufferDetails = frameWorkspace
          ? ctx.bufferDetailsForWorkspace(frameWorkspace, frame?.currentBufferName ?? frameWorkspace.currentBufferName)
          : ctx.editor.getBufferDetails();
        const currentBuffer = bufferDetails.find(buffer => buffer.current)?.name ?? null;

        return {
          buffers: bufferDetails,
          currentBuffer,
          mode: state.mode,
          variables: ctx.getTlispVariables(),
          keybindings: state.config.keyBindings,
          cursorPosition: state.cursorPosition,
          viewportTop: state.viewportTop,
          config: state.config
        };
      }
      case 'functions':
        // Query the T-Lisp interpreter for available functions
        return ctx.getTlispFunctions();
      case 'messages': {
        // SPEC-055: optional `category` filter routes through the unified store
        // (raw category) when present; otherwise the messages view (mirror rule).
        if (params?.category) {
          const store = ctx.editor.getUnifiedLog();
          return { messages: store.getEntries({ category: params.category, level: params?.level, last: params?.last }) };
        }
        const log = ctx.editor.getMessageLog();
        if (!log) return { messages: [] };
        const entries = log.getEntries({
          level: params?.level,
          last: params?.last,
        });
        return { messages: entries };
      }
      case 'log': {
        // SPEC-055: unified query across all categories with view/category/level/last filters.
        const store = ctx.editor.getUnifiedLog();
        const entries = store.getEntries({
          view: params?.view,
          category: params?.category,
          level: params?.level,
          last: params?.last,
        });
        return { entries };
      }
      case 'function-documentation': {
        const functionName = params.functionName;
        if (functionName) {
          return ctx.getFunctionDocumentation(functionName);
        }
        throw new Error('Function name required for function-documentation query');
      }
      default:
        throw new Error(`Unknown query: ${q}`);
    }
  };

  return {
    open,
    eval: evalHandler,
    command,
    query,
    insert,
    keypress,
    "save-file": saveFile,
  };
}
