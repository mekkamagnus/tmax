#!/usr/bin/env bun
/**
 * @file server.ts
 * @description Server infrastructure for tmax editor with Unix socket support
 * Implements JSON-RPC 2.0 protocol for client communication
 */

import { createServer, Server, Socket } from 'net';
import { userInfo } from 'os';
import { defaultSocketPath } from '../core/socket-path.ts';import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readlinkSync, unlinkSync, writeFileSync, readFileSync, realpathSync, promises as fsPromises } from 'fs';
import { lockPathFor, readLockRaw } from './lock-file.ts';
import { fileIdentity, socketInUse } from './socket-holders.ts';
import { tlispValueToJson as tlispValueToJsonImpl } from '../tlisp/serialization.ts';
import path from 'path';
import { Editor } from '../editor/editor.ts';
import { TerminalIOImpl } from '../core/terminal.ts';
import {
  routeRequest,
  validateProtocolVersion,
  type JSONRPCRequest,
  type JSONRPCResponse,
  type RpcHandlers,
} from './rpc/router.ts';
import type {
  AproposCommandResult,
  BufferDetails,
  ClientStatusResult,
  DiagnosticResult,
  FrameStatusResult,
  FrameTarget,
  FunctionDocumentation,
  FunctionUsagesResult,
  JsonValue,
  NamedJsonValues,
  ObservabilityErrorResult,
  StatusResult,
  VariableDocumentation,
} from './rpc/types.ts';
import { PROTOCOL_VERSION } from './rpc/types.ts';
import { currentScope } from '../tlisp/evaluation-scope.ts';
import type { ServerContext, ClientRecord, FrameObservability } from './rpc/handlers/context.ts';
import { createEditingHandlers, tlispStringOf } from './rpc/handlers/editing.ts';
import { createFramesHandlers } from './rpc/handlers/frames.ts';
import { createConfirmationHandlers } from './rpc/handlers/confirmation.ts';
import { createAgentHandlers } from './rpc/handlers/agents.ts';
import { agentReportsService } from '../editor/api/agent-reports.ts';
import { confirmationService } from '../editor/api/confirmation-service.ts';
import { createWorkspaceHandlers } from './rpc/handlers/workspaces.ts';
import { createLifecycleHandlers } from './rpc/handlers/lifecycle.ts';
import { FileSystemImpl } from '../core/filesystem.ts';
import { TextBufferImpl } from '../core/buffer.ts';
import type { TextBuffer } from '../core/contracts/buffer.ts';
import type { EditorState } from '../core/contracts/editor.ts';
import type { Frame, WorkspaceState } from '../core/contracts/workspace.ts';
import { WorkspaceManager, resolveLastWorkspaceFile } from '../core/workspace.ts';
import { expandHomePath, isThereAndNotARegularFile, textOfFileBytes } from '../core/file-text.ts';
import { Either } from '../utils/task-either.ts';
import { loadTrtFrameworkSync } from '../tlisp/trt/bootstrap.ts';
import { cloneJsonValue } from '../tlisp/serialization.ts';
import { createBoolean, createHashmap, createList, createNil, createString } from '../tlisp/values.ts';
import type { TLispValue } from '../tlisp/types.ts';
import { faceSpansOf } from '../syntax/faces.ts';
import { languageSpansOf } from '../syntax/highlight-buffer.ts';
import { languagesOf } from '../core/contracts/buffer.ts';

// JSON-RPC 2.0 wire shapes are re-exported from rpc/router.ts (typed router
// boundary — AC5.8). The daemon's per-connection buffer + client record types
// remain here (socket/connection ownership stays in TmaxServer per AC5.6).

interface ClientConnection {
  id: string;
  pid?: number;
  socket: Socket;
  connectedAt: Date;
  clientType: string;
  clientName?: string;
  metadata?: Record<string, JsonValue>;
  lastRequestAt?: Date;
  requestCount: number;
  lastError?: string;
  frameId?: string;
  inputBuffer: string;
  /** #298: the launch dir this client's connect-frame recorded on the
   *  editor — cleared on disconnect so a stale dir never outlives its
   *  client (unless a LATER client overwrote it first). */
  launchDirSet?: string;
}

type ObservabilityError = ObservabilityErrorResult;

interface LockData {
  pid: number;
  socketPath: string;
  startedAt: string;
  cwd: string;
}

function isProcessAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

type LockReadResult =
  | { kind: 'ok'; data: LockData }
  | { kind: 'missing' }
  | { kind: 'corrupt' };

function readLock(path: string): LockReadResult {
  if (!existsSync(path)) return { kind: 'missing' };
  const raw = readLockRaw(path);
  if (!raw) return { kind: 'corrupt' };
  return { kind: 'ok', data: raw as unknown as LockData };
}

function writeLock(path: string, data: LockData): void {
  writeFileSync(path, JSON.stringify(data), { mode: 0o644 });
}

function tryAcquireLock(path: string, data: LockData): boolean {
  try {
    const fd = openSync(path, 'wx');
    writeFileSync(fd, JSON.stringify(data));
    closeSync(fd);
    return true;
  } catch (err: any) {
    if (err.code === 'EEXIST') return false;
    throw err;
  }
}

function removeFile(path: string): void {
  try { unlinkSync(path); } catch { /* already gone */ }
}

/**
 * #220 (RFC-027 §Security): the resolver-kind FACT. "interactive" requires
 * an ATTACHED FRAME — a keypress whose frameId names a frame the daemon
 * knows. A frameless keypress (any same-uid process can write raw JSON-RPC
 * to the socket; the agent can do it from Bash) and every eval are
 * "headless". Everything else keeps the prior value ("unknown" = embedded
 * mode's single local user — interactive by construction).
 *
 * Exported pure for unit tests — this is the only barrier between an eval
 * client and "headless", so the mapping itself is pinned.
 */
export function computeResolverKind(
  current: string,
  method: string,
  params: Record<string, unknown>,
  frames: Map<string, unknown>,
): string {
  if (method === "keypress") {
    const frameId = typeof params.frameId === "string" ? params.frameId : undefined;
    return frameId !== undefined && frames.has(frameId) ? "interactive" : "headless";
  }
  if (method === "eval") return "headless";
  return current;
}

/**
 * What a person is told whose editor saves its session in no workspace (SPEC-504, #504): the
 * embedded editor (a terminal which is no frame), and, through the first frame, the session of a
 * daemon started with --clean which was never applied to a workspace.
 */
export const NO_WORKSPACE_SENTENCE = 'This session is saved in no workspace at the exit (save to its file what matters)';

/** What the first frame of a workspace says when that workspace was never applied to the editor of a daemon started with `--clean` (SPEC-504, #504, C-13). */
export const CLEAN_SESSION_SENTENCE = 'This session began with --clean: it is saved in no workspace at the exit (save to its file what matters)';

/** What the first frame of a workspace says about the buffers told at its load, which still keep their text (SPEC-504, #504, C-2, C-13). */
export const toldSentenceOf = (names: string[]): string =>
  `Buffers that keep the text saved in the workspace, their file on disk being different: ${names.map((name) => `"${name}"`).join(', ')} (the lines are in *Messages*)`;

/** The text of a file, read at once under the name the editor reads it by, or nothing when it cannot be read or is not a text (SPEC-504, round 7, F-40; round 8, F-44). */
const syncTextOfFile = (filename: string): string | undefined => {
  try {
    return textOfFileBytes(readFileSync(expandHomePath(filename)));
  } catch {
    return undefined;
  }
};

/**
 * What a path DENOTES (SPEC-504, #504, round 6): the real path of the file, as the system goes
 * through links and folds `..` component by component — and, on a disk which folds the case of a
 * letter (measured on this account's APFS volume), that case. A file which is not there has no
 * real path: it is the path made absolute and folded as `path.resolve` spells it.
 *
 * @param filename - A path as typed
 * @returns The name of what it denotes
 */
export const denotedFile = (filename: string): string => {
  // A path spelled with `~` leads to the home, as the editor reads it (round 8, F-44): so a buffer
  // made by `:e ~/notes/a.txt` and a file asked by its absolute path are one file.
  return realPathOf(expandHomePath(filename));
};

/**
 * The real path of a file which may not be there yet (SPEC-504, round 9, F-52): the links of the part of
 * its path which IS there are followed, and the rest is as typed. A file typed and never saved under
 * `/tmp/p/new.md` and the same file asked by `/private/tmp/p/new.md` are one file on a disk where `/tmp`
 * is a link. A link whose target is not there yet (`ln -s new.md link.md`) is read and followed.
 * The case of a letter of the LAST name, which is not there, cannot be folded: no entry names it.
 *
 * A CYCLE of links leads nowhere (round 11, F-53; `ln -s b a; ln -s a b`): the system answers ELOOP
 * for it, and a walk which follows link after link has no end. The links followed are counted, and a
 * link met the second time ends the walk. What such a cycle denotes is ONE name by each of its doors:
 * the least of the links of its cycle, on the real path of its folder. A link which leads INTO the
 * cycle denotes the same.
 */
const realPathOf = (file: string): string => {
  // The links met since `file`, in the order of the walk: the first of them closes the cycle.
  const followed: string[] = [];
  let current = path.resolve(file);
  for (;;) {
    try {
      return realpathSync.native(current);
    } catch {
      // Read below: a link, or a path which is not there.
    }
    let target: string | undefined;
    try {
      if (lstatSync(current).isSymbolicLink()) target = path.resolve(path.dirname(current), readlinkSync(current));
    } catch {
      // Not there at all, or a cycle among its ancestors (ELOOP): the walk goes up.
    }
    if (target === undefined) {
      const parent = path.dirname(current);
      return parent === current ? current : path.join(realPathOf(parent), path.basename(current));
    }
    const first = followed.indexOf(target);
    if (first !== -1) {
      // The links of the cycle: those met from the one met again, and the one which leads back to it.
      const least = [...followed.slice(first), current].reduce((one, other) => (other < one ? other : one));
      return path.join(realPathOf(path.dirname(least)), path.basename(least));
    }
    followed.push(current);
    current = target;
  }
};

/**
 * A sentence of THIS piece which the status line holds, and the workspace it is about (SPEC-504,
 * round 11, F-54), by its kind:
 *
 * - `kept-open`: what a kept open says about the buffer the editor shows (C-16);
 * - `told`: what the first frame of a workspace says of the buffers told at its load (C-2, C-13), with their names;
 * - `clean`: what the first frame says of a session begun with `--clean` which was never applied to a workspace (C-13).
 *
 * The status line holds ONE of them at a time. Every one follows the workspace it is about.
 */
type SentenceOfPiece =
  | { kind: "kept-open"; workspace: string; sentence: string; buffer: string; file: string }
  | { kind: "told"; workspace: string; sentence: string; names: string[] }
  | { kind: "clean"; workspace: string; sentence: string };

/** A sentence of the piece which left the status line when the editor was shown another workspace, kept to be given back (round 9, F-49; round 11, F-54). The sentence of the clean session is never kept: see `setAsideSentenceOfPiece`. */
type SentenceAside = Extract<SentenceOfPiece, { kind: "kept-open" | "told" }>;

/** #624: the buffers of a workspace whose file changed since a dated save (none when there is no workspace). */
const datedConflictsOf = (workspace: WorkspaceState | undefined): string[] => workspace?.restoreChanged ?? [];

export class TmaxServer {
  private server: Server;
  private socketPath: string;
  private editor: Editor;
  /** Custom init file path (--init-file), threaded to loadInitFilePublic in
   *  startEditor so the daemon honors it (was hardcoded undefined -> default). #56/BUG-38. */
  private initFilePath?: string;
  /** Skip workspace restore on startup (--clean) — start fresh *scratch*. #58/BUG-47. */
  private cleanStart: boolean;
  private clients: Map<string, ClientConnection>;
  /** #298: launch-dir refcounts — how many CONNECTED clients recorded each
   *  cwd via connect-frame. The editor's launch dir clears only when the
   *  LAST client for that exact value disconnects (two clients sharing a
   *  cwd must not clear each other's context). */
  private launchDirCounts: Map<string, number> = new Map();
  private frames: Map<string, Frame> = new Map();
  private workspaces: Map<string, WorkspaceState> = new Map();
  private activeWorkspaceId: string = 'default';
  private workspaceManager: WorkspaceManager;
  private frameObservability: Map<string, FrameObservability> = new Map();
  private recentErrors: ObservabilityError[] = [];
  private startedAt: Date = new Date();
  private activeFrameId: string | null = null;
  private isRunning: boolean = false;
  // #276: the serving mode — 'daemon' | 'embedded' (the identity RPC).
  private serverMode: "daemon" | "embedded" = "daemon";
  /** #276: mark this server EMBEDDED (the embedded path in main.ts —
   *  `--stop` must refuse to signal it). */
  setEmbeddedMode(): void { this.serverMode = "embedded"; }
  private testMode: boolean = false;
  private ownsSocket: boolean = false;
  private ownsLock: boolean = false;
  private shuttingDown: boolean = false;
  // #243: auto-bound so the registered and removed listener identities match.
  private readonly onMemoryPressure = (level: "warning" | "critical"): void => {
    this.handleMemoryPressure(level);
  };
	  private autoSaveTimer: ReturnType<typeof setInterval> | null = null;
	  private debouncedSaveTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
	  private lastSaveHashes: Map<string, string> = new Map();
	  private lastSavedAt: Map<string, number> = new Map();
	  private autoSaveIntervalMs: number;
	  private debounceSaveMs: number;
	  private maxDirtyIntervalMs: number;
	  private lastWorkspaceFile: string;
	  /** SPEC-504 (#504): a frame was connected to this daemon. From that moment the daemon shows
	   *  the workspace to a person; before it, no saved workspace is written (`workspaceWriteGoes`). */
	  private frameSeen: boolean = false;
	  /** #624: the core bindings are loaded, so T-Lisp can keep the times of the files (`save-know-buffers`). */
	  private saveTimesReady: boolean = false;
	  /** SPEC-504 (#504, round 3): the workspaces which have had a frame. The sentence of the status
	   *  line belongs to the workspace of the frame, at ITS first frame: a second frame for another
	   *  workspace must not carry the sentence of the first. `frameSeen` stays for the write gates. */
	  private framedWorkspaces: Set<string> = new Set();
	  /** SPEC-504 (#504): the workspaces this daemon applied to its editor (`applyWorkspaceToEditor`).
	   *  A workspace registered without being applied (under `--clean`, by `workspace-load`) is
	   *  written by no door which writes on its own. */
	  private appliedWorkspaces: Set<string> = new Set();
	  /** SPEC-504 (#504): the buffers each workspace was told at its last load, under the ID of the
	   *  workspace (`logWorkspaceRestoreMessages`). The first frame of a daemon is told, in its status
	   *  line, the names of the buffers of the workspace IT shows — of those, the
	   *  ones which STILL keep a text which is not in their file when the frame comes
	   *  (`keptBuffersOfEditor`). Kept here, by ID: what the editor
	   *  exports drops `restoreConflicts`, every call replaces the workspace of the map by what the
	   *  editor exports, and a rename changes the name.
	   *  The door of an open reads nothing here (round 6): it asks the editor (`keptBufferForFile`). */
	  private toldById: Map<string, string[]> = new Map();
  /** SPEC-504 (round 9, F-49): the workspace the editor shows. Set where the editor is shown one. */
  private workspaceShown: string | undefined;
  /** SPEC-504 (round 9, F-49; round 11, F-54): a sentence of the piece which left the status line when the
   *  editor was shown another workspace, under the NAME of the workspace it is about — with what it
   *  names (a buffer and its file; the buffers told), so that it can be judged true or stale when that
   *  workspace is shown again. */
  private sentencesAside: Map<string, SentenceAside> = new Map();
  /** SPEC-504 (round 11, F-54): the sentence of the piece which the server itself put on the status line
   *  last — by the first frame of a workspace (the buffers told at the load; the clean session) or by
   *  the giving-back at a switch — with the workspace it is about and the buffers it names. No other
   *  door puts such words, so it is known by them: it is on the line while the line holds them. */
  private frameSentence: SentenceOfPiece | undefined;
  /** How the fact of an open reads the text of a file (SPEC-504, round 7, F-41): the file itself by default; a test
   *  which counts the files read gives its own, as it gives the manager its calls on the files. */
  private readTextOf: ((filename: string) => string | undefined) | undefined;

  constructor(socketPath?: string, testMode: boolean = false, editor?: Editor, initFilePath?: string, cleanStart: boolean = false, readTextOf?: (filename: string) => string | undefined) {
    this.socketPath = socketPath || this.getDefaultSocketPath();
    // #811 piece 3: the daemon names its socket to the reports service before anything builds a terminal, so
    // every terminal's shell carries it in its environment (the agents' hooks report there); a daemon that
    // starts again reads the store back (the sessions of before are found).
    agentReportsService.setSocketPath(this.socketPath);
    agentReportsService.load();
    this.server = createServer();
    this.clients = new Map();
    this.testMode = testMode;
    this.initFilePath = initFilePath;
    this.cleanStart = cleanStart;
    this.readTextOf = readTextOf;
	    this.workspaceManager = new WorkspaceManager();
	    this.autoSaveIntervalMs = Number(process.env.TMAX_WORKSPACE_AUTOSAVE_MS ?? 30_000);
	    this.debounceSaveMs = Number(process.env.TMAX_WORKSPACE_DEBOUNCE_MS ?? 5_000);
	    this.maxDirtyIntervalMs = Number(process.env.TMAX_WORKSPACE_MAX_DIRTY_MS ?? 120_000);
	    this.lastWorkspaceFile = resolveLastWorkspaceFile();

    if (editor) {
      // Embedded mode: reuse an existing Editor instance
      this.editor = editor;
      this.editor.setLinesMovedFollow((name, from, lines) => this.framesFollowLines(name, from, lines));
    } else {
      // Daemon mode: create a fresh Editor instance
      const terminal = new TerminalIOImpl(true); // dev mode for server
      const filesystem = new FileSystemImpl();
      this.editor = new Editor(terminal, filesystem);
      // #908: a frame keeps its own cursor, and a line a program writes into its buffer (a callback) moves no
      // frame's cursor by itself: the frames follow through this door.
      this.editor.setLinesMovedFollow((name, from, lines) => this.framesFollowLines(name, from, lines));

      // #807 piece 2: a popup that was set in the model with NO KEY IN FLIGHT (the completion trigger's
      // pause, a timer) reaches no frame by itself — `frameToEditorState` reads `frame.atPointPopup`,
      // which only a sync on an RPC op writes. This listener hands the popup to the frame the mutation's
      // scope names, and to NO frame when no frame is named (a key press names its frame; the timer names
      // the frame it was armed from). Only a CHANGE of the popup does work.
      let lastPopupSeen: unknown = null;
      this.editor.onStateChange(() => {
        const popup = this.editor.getState().atPointPopup ?? null;
        if (popup === lastPopupSeen) return;
        lastPopupSeen = popup;
        // Only a scope that NAMES a frame is handed the popup here. A change of the model with no
        // scope (a pre-operation sync) or with a frameless scope is not: a popup shown by a command of
        // the socket reaches the frames through the syncs of the request itself (the rule of piece 1),
        // and handing it here would clobber the popup another frame holds.
        const owner = currentScope()?.owner;
        const frame = owner !== undefined ? this.frames.get(owner) : undefined;
        if (frame) frame.atPointPopup = popup;
      });

      // Load the self-hosted trt (T-Lisp Runtime Testing) framework. The framework is authored
      // in T-Lisp (src/tlisp/core/trt/*.tlisp); this bootstrap registers the bridge builtins and
      // loads those files into the interpreter (SPEC-049). Sync variant because the constructor
      // cannot await.
      const interpreter = this.editor.getInterpreter();
      loadTrtFrameworkSync(interpreter);

      // Initialize default state
      const initialState: EditorState = {
        currentBuffer: TextBufferImpl.create(""),
        cursorPosition: { line: 0, column: 0 },
        mode: 'normal' as const,
        statusMessage: 'Server started',
        viewportTop: 0,
        viewportLeft: 0,
        config: {
          theme: 'default',
          tabSize: 4,
          autoSave: false,
          keyBindings: {},
          maxUndoLevels: 100,
          showLineNumbers: true,
          relativeLineNumbers: false,
          wordWrap: false
        },
        currentFilename: undefined,
        commandLine: "",
        mxCommand: "",
        buffers: new Map(),
        currentMajorMode: 'fundamental',
        activeMinorModes: [],
        activeMinorModeLighters: [],
        minibufferState: undefined,
        minibufferView: undefined,
      };

      this.editor.setEditorState(initialState);
      this.editor.createBuffer("*scratch*", "");
    }
  }

  /**
   * Create a new frame (independent viewport)
   */
  createFrame(clientId?: string, clientType: string = 'tui'): string {
    return this.createFrameForWorkspace(clientId, clientType, this.activeWorkspaceId);
  }

  /**
   * Create a new frame bound to a workspace.
   */
  createFrameForWorkspace(clientId?: string, clientType: string = 'tui', workspaceId: string = this.activeWorkspaceId): string {
    const id = `frame-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    // SPEC-504 (#504): the first frame of a daemon is told, in its status line, which buffers of
    // the workspace IT shows keep a text which is not in its file (the lines by buffer are in
    // *Messages*), or, under `--clean`, that the session is saved in no workspace. Set before the
    // frame is made: a frame takes the status line of the editor as it is then.
    if (!this.framedWorkspaces.has(workspaceId)) {
      const toldAtLoad = this.toldById.get(this.workspaces.get(workspaceId)?.metadata.id ?? '') ?? [];
      // Round 6 (F-31): a buffer told at the load whose text is the text of its file now (`:w`
      // before the first frame) is not named. Only the buffers told are read.
      const kept = toldAtLoad.length > 0 ? this.keptBuffersOfEditor(toldAtLoad) : undefined;
      const told = toldAtLoad.filter((name) => kept?.has(name) ?? false);
      const own = told.length > 0
        ? toldSentenceOf(told)
        : this.cleanStart && !this.appliedWorkspaces.has(workspaceId) ? CLEAN_SESSION_SENTENCE : '';
      // Round 7 (F-38): a kept open made BEFORE this frame came (`tmax file` on a running daemon
      // sends `open` before the TUI attaches) put its sentence on the status line: the frame must
      // not wipe it when it has nothing to say. The sentence is kept while it is the one of the buffer
      // the editor shows and that buffer still keeps its text. A workspace with nothing to say must
      // not carry the sentence of another: the frame says its own sentence, or none.
      // Round 11 (F-54): what this frame says is a sentence of the piece about THIS workspace; it is
      // remembered with what it names, to follow the workspace at a switch and to be judged when it
      // is shown again.
      const said: SentenceOfPiece | undefined = own === ''
        ? undefined
        : told.length > 0
          ? { kind: 'told', workspace: workspaceId, sentence: own, names: told }
          : { kind: 'clean', workspace: workspaceId, sentence: own };
      const setStatus = (message: string): void => {
        // Round 11 (F-54): the sentence of the buffers TOLD which a first frame put on the line, and which
        // leaves it now, goes to ITS workspace; its copies in the frames leave with it. The sentence of a
        // kept open which leaves it here is dropped, as round 8 says (F-46): it was said, once, in *Messages*.
        const leaving = this.frameSentence;
        if (leaving !== undefined && leaving.sentence !== message) {
          if (leaving.kind === 'told') this.sentencesAside.set(leaving.workspace, leaving);
          this.emptyTheLineOf(leaving.sentence);
        }
        this.frameSentence = message === own ? said : undefined;
        this.editor.applyUpdate({ type: "SetStatusMessage", message });
      };
      if (!this.statusHoldsKeptOpenSentence() || workspaceId !== this.workspaceShown) {
        // Nothing is on the line, or the frame is of another workspace than the one the editor shows,
        // made without a switch (no door of a person makes one: round 9, F-49): that frame must not
        // carry the sentence of the workspace shown — nor of any other (round 11, F-54).
        if (workspaceId !== this.workspaceShown) this.setAsideSentenceOfPiece();
        setStatus(own);
      } else if (own !== '') {
        // Round 8 (F-46): the sentence of the FRAME has the status line when it has one — the buffers
        // told at the load (C-13), the clean session — and the sentence of the open stays where the
        // open put it, once, in *Messages*. When the frame has nothing to say, the sentence of the
        // open stays (F-38).
        setStatus(own);
      }
    }
    const state = this.editor.getState();
    const frame: Frame = {
      id,
      cursorPosition: { ...state.cursorPosition },
      viewportTop: state.viewportTop,
      viewportLeft: state.viewportLeft ?? 0,
      mode: state.mode,
      commandLine: state.commandLine,
      mxCommand: state.mxCommand,
	      currentFilename: state.currentFilename,
	      currentBuffer: state.currentBuffer,
	      currentBufferName: this.currentBufferName(state) ?? undefined,
	      statusMessage: state.statusMessage,
      cursorFocus: 'buffer',
      currentMajorMode: state.currentMajorMode ?? 'fundamental',
      activeMinorModes: state.activeMinorModes ?? [],
      activeMinorModeLighters: state.activeMinorModeLighters ?? [],
      minibufferState: cloneJsonValue(state.minibufferState),
      minibufferView: state.minibufferView ? structuredClone(state.minibufferView) : undefined,
      // #807: a popup shown with no frame (a command of the socket) is the frame's, as the cursor is — unless a
      // frame already holds it: the state of the editor is the one of the frame it served last
      atPointPopup: state.atPointPopup && ![...this.frames.values()].some((held) => held.atPointPopup === state.atPointPopup) ? state.atPointPopup : null,
      lastActivity: new Date(),
      workspaceId,
    };
    this.frames.set(id, frame);
    this.frameSeen = true;
    this.framedWorkspaces.add(workspaceId);
    this.frameObservability.set(id, {
      id,
      clientId,
      clientType,
      ready: false,
      renderCount: 0,
      rawModeReady: false,
    });
    this.activeFrameId = id;
    this.editor.logMessage(`Frame created: ${id}`, 'info', undefined, id);
    return id;
  }

  private async initializeWorkspaces(): Promise<void> {
    const init = await this.workspaceManager.init().run();
    if (Either.isLeft(init)) {
      throw new Error(init.left);
    }

    // --clean: skip ALL workspace loading — truly fresh start. Don't touch
    // disk workspaces; just register the workspace for tracking. NEVER call
    // applyWorkspace — it would overwrite the editor's pre-loaded file/buffer.
    // #58/BUG-47 + BUG-58 (embedded editor :w didn't save).
    if (this.cleanStart) {
      this.activeWorkspaceId = 'default';
      // Try to create; if it exists, load it — but DON'T apply it.
      const fresh = await this.workspaceManager.create('default').run();
      if (Either.isRight(fresh)) {
        this.workspaces.set('default', fresh.right);
      } else {
        const loaded = await this.workspaceManager.load('default').run();
        if (Either.isRight(loaded)) {
          this.workspaces.set('default', loaded.right);
        }
      }
      return;
    }

    const list = await this.workspaceManager.list().run();
    if (Either.isRight(list) && list.right.length > 0) {
      // N2: prefer last-workspace if available, otherwise most-recently-accessed
      const lastWorkspace = await this.readLastWorkspace();
      this.activeWorkspaceId = lastWorkspace && list.right.some(m => m.name === lastWorkspace)
        ? lastWorkspace
        : (list.right[0]?.name ?? 'default');
      const loaded = await this.workspaceManager.load(this.activeWorkspaceId).run();
      if (Either.isRight(loaded)) {
        this.workspaces.set(this.activeWorkspaceId, loaded.right);
        this.logWorkspaceRestoreMessages(loaded.right);
        this.applyWorkspaceToEditor(loaded.right);
        return;
      }
    }

    const created = await this.workspaceManager.create('default').run();
    if (Either.isRight(created)) {
      this.workspaces.set('default', created.right);
      this.applyWorkspaceToEditor(created.right);
      return;
    }

    const loaded = await this.workspaceManager.load('default').run();
    if (Either.isRight(loaded)) {
      this.workspaces.set('default', loaded.right);
      this.logWorkspaceRestoreMessages(loaded.right);
      this.applyWorkspaceToEditor(loaded.right);
      return;
    }

    throw new Error(Either.isLeft(created) ? created.left : 'Failed to initialize default workspace');
  }

  private async loadWorkspace(name: string): Promise<WorkspaceState> {
    // SPEC-504 (round 2): an entry which is in the map but which this daemon never opened is not
    // the workspace: it is what the editor exported into it while another workspace was applied
    // (a switch away under --clean). It is read again from its file.
    const existing = this.workspaces.get(name);
    if (existing && this.appliedWorkspaces.has(name)) return existing;

    const loaded = await this.workspaceManager.load(name).run();
    if (Either.isRight(loaded)) {
      this.workspaces.set(name, loaded.right);
      this.logWorkspaceRestoreMessages(loaded.right);
      return loaded.right;
    }

    // SPEC-504 (round 4): a workspace this daemon never shows to a person is not MADE on a failed
    // load: `create` writes a new file, and C-9 says no file is written before a frame came. The
    // switch, the load, the kill and the move of a window reach this place by name.
    if (!this.frameSeen) {
      // SPEC-504 (round 5): the words follow the mode — an embedded editor never shows a workspace,
      // and a person sits at its terminal.
      const whose = this.serverMode === "embedded"
        ? "and this editor brings no workspace back: nothing is made for it"
        : "and this daemon shows the workspace to nobody: no workspace is made for it";
      throw new Error(`Workspace "${name}" does not exist, ${whose}`);
    }

    const created = await this.workspaceManager.create(name).run();
    if (Either.isRight(created)) {
      this.workspaces.set(name, created.right);
      return created.right;
    }

    throw new Error(Either.isLeft(loaded) ? loaded.left : created.left);
  }

  private logWorkspaceRestoreMessages(workspace: WorkspaceState): void {
    for (const warning of workspace.restoreWarnings ?? []) {
      this.editor.logMessage(warning, 'warn');
    }
    // SPEC-504 (#504): the buffers told are kept under the ID of the workspace, for its first frame.
    // ADDITIVE (round 5): a later load of the same id with no conflicts must not erase what an
    // earlier load told. A name which no longer keeps a text which is not in its file is left out
    // of the sentence by `createFrameForWorkspace` (round 6).
    if ((workspace.restoreConflicts ?? []).length > 0) {
      this.toldById.set(workspace.metadata.id, [...(workspace.restoreConflicts ?? [])]);
    }
  }

  /** Whether the file is THERE and is not a text (SPEC-504, round 7, F-40): it holds no text. */
  fileIsNotText(filename: string): boolean {
    return existsSync(expandHomePath(filename)) && this.textOfFile(filename) === undefined;
  }

  /** The text of a file on disk, or nothing when it cannot be read or is not a text: through what the server was given, or the file itself. */
  private textOfFile(filename: string): string | undefined {
    const file = expandHomePath(filename);
    return this.readTextOf ? this.readTextOf(file) : syncTextOfFile(file);
  }

  /**
   * Whether the buffer `name` of the live editor keeps a text which is NOT the text of its file
   * (SPEC-504, #504, C-16).
   *
   * THE TEXT is compared, and nothing else. The date of the file (C-6) takes no part: a text typed
   * and kept by the workspace, never saved to its file, goes with the date of that file by design.
   * A file which cannot be read (gone, no right) or which is not a text (bytes which are not UTF-8,
   * round 7, F-40) holds NO text: a buffer of it which holds one keeps a text which is not in its
   * file; an empty one keeps nothing and is told nothing. A file which is THERE and is not a regular
   * file (a folder: the listing of dired carries its folder for its file) is not the file of a text at
   * all (round 8, F-45): the buffer keeps nothing to compare.
   *
   * Read from the EDITOR, at the moment of the question: a set of names built at a load says
   * nothing of a buffer told or untold since (`:w` makes the text the file's; a rename changes
   * the name; a text typed after the load was never told).
   */
  private bufferKeepsItsText(live: WorkspaceState, name: string, filename: string): boolean {
    if (isThereAndNotARegularFile(filename)) return false;
    const content = live.buffers.get(name)?.getContent();
    if (content === undefined || Either.isLeft(content)) return false;
    return content.right !== (this.textOfFile(filename) ?? '');
  }

  /**
   * The live buffers of the editor which keep a text which is not the text of their file, with the
   * file of each. Of the NAMES given, those alone are read (the first frame: the buffers told at the
   * load); of none, every buffer which has a file.
   */
  private keptBuffersOfEditor(names?: Iterable<string>): Map<string, string> {
    const live = this.editor.exportWorkspace();
    const kept = new Map<string, string>();
    const candidates: Array<[string, string | undefined]> = names === undefined
      ? [...live.bufferMetadata].map(([name, meta]) => [name, meta.filename] as [string, string | undefined])
      : [...names].map((name) => [name, live.bufferMetadata.get(name)?.filename] as [string, string | undefined]);
    for (const [name, filename] of candidates) {
      if (filename !== undefined && this.bufferKeepsItsText(live, name, filename)) kept.set(name, filename);
    }
    return kept;
  }

  /**
   * The buffer of the editor which keeps a text which is not the text of the file `filename` on
   * disk (SPEC-504, #504, C-16), or undefined when there is none. THE FACT the two doors of an
   * open ask — the RPC `open`, and the T-Lisp `find-file-open` through the sync builtin
   * `workspace-kept-buffer`. Both then run the same function, `find-file-show-kept` (round 7):
   * the kept open is made once, in T-Lisp.
   *
   * THE ONE DOOR for every way a file is opened: both ask it before they read the disk. Reading
   * the disk into the buffer replaced the kept text — the harm of the issue, by a door a person
   * uses every day. `revert-buffer` does not ask it: a person asks for the disk.
   *
   * The file is matched by what it DENOTES, not by its spelling (`denotedFile`): `./a.txt`, a path
   * through `..`, a symlink, and on a disk which folds the case of a letter that case too. So
   * `tmax a.txt` one day and `:e ./a.txt` the next are one buffer. A buffer renamed since its load
   * is found by the file of its metadata. Of several buffers of one file, the first which keeps
   * its text (the order of the editor) is the answer.
   *
   * What each buffer's file denotes is compared BEFORE any file is read (round 7, F-41): an open
   * reads the file of the buffers of that file alone.
   *
   * Synchronous: a `condition-case` evaluates its body on the sync path, where an async builtin
   * answers nil.
   *
   * @param filename - The file which is about to be opened
   * @returns The name of the buffer, or undefined
   */
  keptBufferForFile(filename: string): string | undefined {
    const file = denotedFile(filename);
    const live = this.editor.exportWorkspace();
    for (const [name, meta] of live.bufferMetadata) {
      if (meta.filename === undefined || denotedFile(meta.filename) !== file) continue;
      if (this.bufferKeepsItsText(live, name, meta.filename)) return name;
    }
    return undefined;
  }

  /**
   * Whether a SENTENCE is, now, the sentence of a kept open about the buffer the editor shows, and
   * that buffer still keeps its text (SPEC-504, #504, round 7, F-38; round 8, F-46). The sentence is
   * the one on the status line of the editor by default; it is another one when a sentence set aside
   * is judged.
   *
   * The sentence is the one `kept-open-sentence` builds for the current buffer: no word of it sits
   * in TypeScript, and none is parsed. A sentence grown stale (the buffer was saved since) is not kept.
   */
  private statusHoldsKeptOpenSentence(sentence: string | undefined = this.editor.getState().statusMessage): boolean {
    const state = this.editor.getState();
    const shown = this.currentBufferName(state);
    if (!sentence || shown === null) return false;
    const built = this.editor.getInterpreter().execute("(kept-open-sentence)");
    if (!Either.isRight(built) || built.right.type !== "string" || built.right.value !== sentence) return false;
    const live = this.editor.exportWorkspace();
    const filename = live.bufferMetadata.get(shown)?.filename;
    return filename !== undefined && this.bufferKeepsItsText(live, shown, filename);
  }

  private async activateWorkspace(workspaceId: string): Promise<void> {
    if (workspaceId === this.activeWorkspaceId && this.workspaces.has(workspaceId)) return;
    this.captureActiveWorkspace();
    const workspace = await this.loadWorkspace(workspaceId);
    this.activeWorkspaceId = workspaceId;
    this.applyWorkspaceToEditor(workspace);
  }

  /**
   * #624: the buffers the editor shows now came to know their files. T-Lisp keeps the times
   * (`save-know-buffers`, in editor/commands/save): every buffer with a file which knows no time yet knows
   * it as of now; a buffer of CHANGED (its file changed since a dated save, a load of a workspace tells
   * it) is refused at a save until it reads the disk again or the save is forced.
   *
   * Runs when this stack holds no evaluation of T-Lisp: every door which shows a workspace to the editor
   * awaits before `applyWorkspaceToEditor` (a file is read, a workspace is saved), so the synchronous
   * `execute` here never enters the evaluator from inside an evaluation. A form which did not run is
   * written to the log and costs the protection alone: a buffer which knows no time saves as before.
   */
  private buffersKnowTheirFiles(changed: string[]): void {
    const interpreter = this.editor.getInterpreter();
    // The names are quoted for the reader of T-Lisp (`tlispStringOf`), as every string handed to it is.
    const code = `(save-know-buffers (list ${changed.map((name) => tlispStringOf(name)).join(' ')}))`;
    const known = interpreter.execute(code);
    if (Either.isLeft(known)) {
      const failure = known.left as { message?: string };
      this.editor.logMessage(`The times of the files of the buffers were not kept: ${failure.message ?? String(known.left)}`, 'warn');
    }
  }

  /**
   * Apply a workspace to the editor of this daemon, and remember that this daemon opened it.
   *
   * SPEC-504 (#504): only a workspace opened here is written by a door which writes on its own
   * (the shutdown, the timer, the debounce, the save before a switch). A workspace registered
   * without being applied (under `--clean`, where the saved workspace is put aside and never
   * opened) was written over at the exit by what the editor exported in its place.
   */
  private applyWorkspaceToEditor(workspace: WorkspaceState): void {
    // SPEC-504 (round 9, F-49; round 11, F-54): THE place where the editor is shown a workspace, by
    // whichever door it is asked for (the activation of a frame, the switch, the move of a window, the
    // restoring after an override, the start). A sentence of the piece which is on the status line is
    // about a buffer, or the buffers, of a workspace: it follows that workspace.
    const another = this.workspaceShown !== workspace.metadata.name;
    // BEFORE. Another workspace comes: the sentence on the line goes to its own workspace and the line
    // is made empty, so that it is not carried into the next one. The same workspace comes again, with
    // other buffers (a move of a window took one away): the sentence on the line is read to be judged.
    let held: SentenceOfPiece | undefined;
    if (another) this.setAsideSentenceOfPiece();
    else held = this.sentenceOfPieceOnLine();
    // #624: a workspace this daemon shows for the first time tells which of its buffers come with a file
    // which changed since a dated save; one shown again tells nothing (what its buffers know stays).
    const firstShow = !this.appliedWorkspaces.has(workspace.metadata.name);
    this.appliedWorkspaces.add(workspace.metadata.name);
    this.editor.applyWorkspace(workspace);
    this.workspaceShown = workspace.metadata.name;
    if (this.saveTimesReady) this.buffersKnowTheirFiles(firstShow ? (workspace.restoreChanged ?? []) : []);
    // AFTER. The sentence on the line, if it is about the workspace shown, is judged against what the
    // workspace shows now: gone when it is no longer true, saying what is true when it is true of fewer
    // buffers. When the line holds no sentence of the piece about the workspace shown, one kept for
    // that workspace comes back if it is still true.
    if (held !== undefined && held.workspace === workspace.metadata.name) {
      const trueNow = this.sentenceStillTrue(held);
      if (trueNow === undefined) this.emptyTheLineOf(held.sentence);
      else if (trueNow.sentence !== held.sentence) this.sayOnTheLine(trueNow);
    } else if (held === undefined) {
      this.giveBackSentenceOfPiece();
    }
  }

  /**
   * The sentence of THIS piece which is on the status line, and the workspace it is about (round 11,
   * F-54), or undefined when the line holds none: the one a first frame put there, known by its words
   * (`frameSentence`); or the sentence of a kept open, which is the one built for the buffer the editor
   * shows while that buffer still keeps its text (`statusHoldsKeptOpenSentence`).
   */
  private sentenceOfPieceOnLine(): SentenceOfPiece | undefined {
    const sentence = this.editor.getState().statusMessage;
    if (!sentence) return undefined;
    const frame = this.frameSentence;
    if (frame !== undefined && frame.sentence === sentence) return frame;
    const workspace = this.workspaceShown;
    if (workspace === undefined || !this.statusHoldsKeptOpenSentence(sentence)) return undefined;
    const buffer = this.currentBufferName(this.editor.getState());
    const file = buffer === null ? undefined : this.editor.exportWorkspace().bufferMetadata.get(buffer)?.filename;
    if (buffer === null || file === undefined) return undefined;
    return { kind: 'kept-open', workspace, sentence, buffer, file };
  }

  /**
   * The editor is about to be shown another workspace, or the line is about to say something else
   * (round 9, F-49; round 11, F-54): the sentence of the piece which is on the status line, if one is
   * there, is kept for the workspace it is about, and the line is made empty.
   *
   * The sentence of the clean session is not kept: it is true of a workspace only while that workspace
   * was never applied to the editor, and it is applied when it is shown.
   */
  private setAsideSentenceOfPiece(): void {
    const held = this.sentenceOfPieceOnLine();
    if (held === undefined) return;
    if (held.kind !== 'clean') this.sentencesAside.set(held.workspace, held);
    this.emptyTheLineOf(held.sentence);
  }

  /** A workspace is shown: the sentence kept for it comes back on the status line if it is still true, and is dropped otherwise (round 9, F-49; round 11, F-54). */
  private giveBackSentenceOfPiece(): void {
    const shown = this.workspaceShown;
    const aside = shown === undefined ? undefined : this.sentencesAside.get(shown);
    if (shown === undefined || aside === undefined) return;
    this.sentencesAside.delete(shown);
    const trueNow = this.sentenceStillTrue(aside);
    if (trueNow !== undefined) this.sayOnTheLine(trueNow);
  }

  /**
   * The server itself puts a sentence of the piece on the status line (round 11, F-54): on the line of
   * the editor, and on the line of every frame of its workspace which has nothing to say — a frame
   * gives its own line back to the editor at its next sync, so one which holds no message must not
   * take this one away. It is known by its words from now on (`frameSentence`).
   */
  private sayOnTheLine(sentence: SentenceOfPiece): void {
    this.editor.applyUpdate({ type: "SetStatusMessage", message: sentence.sentence });
    for (const frame of this.frames.values()) {
      if (frame.workspaceId === sentence.workspace && frame.statusMessage === '') frame.statusMessage = sentence.sentence;
    }
    this.frameSentence = sentence;
  }

  /**
   * Whether a sentence of the piece is STILL true of the workspace the editor shows, and its words then
   * (round 9, F-49; round 11, F-54): a kept open, while its buffer keeps its text; the buffers told,
   * naming those which still keep theirs, and saying nothing when none does; the clean session, while
   * its workspace was never applied.
   *
   * @param sentence - The sentence as it was on the line, or as it was set aside
   * @returns The sentence as it is true now, or undefined when it is no longer true
   */
  private sentenceStillTrue(sentence: SentenceOfPiece): SentenceOfPiece | undefined {
    if (sentence.kind === 'clean') return this.cleanStart && !this.appliedWorkspaces.has(sentence.workspace) ? sentence : undefined;
    const live = this.editor.exportWorkspace();
    if (sentence.kind === 'kept-open') return this.bufferKeepsItsText(live, sentence.buffer, sentence.file) ? sentence : undefined;
    const names = sentence.names.filter((name) => {
      const file = live.bufferMetadata.get(name)?.filename;
      return file !== undefined && this.bufferKeepsItsText(live, name, file);
    });
    return names.length === 0 ? undefined : { ...sentence, names, sentence: toldSentenceOf(names) };
  }

  /**
   * A sentence of the piece leaves the status line (round 11, F-54): the line of the editor is made
   * empty when it holds that sentence, and so is the line of every frame which holds a copy of it (a
   * frame gives its line back to the editor at its next sync: a copy left in a frame would come back);
   * the record of the server no longer names it.
   *
   * @param sentence - The sentence which is on the line, or was
   */
  private emptyTheLineOf(sentence: string): void {
    if (this.frameSentence !== undefined && this.frameSentence.sentence === sentence) this.frameSentence = undefined;
    if (this.editor.getState().statusMessage === sentence) this.editor.applyUpdate({ type: "SetStatusMessage", message: '' });
    for (const frame of this.frames.values()) {
      if (frame.statusMessage === sentence) frame.statusMessage = '';
    }
  }

  /**
   * A workspace was renamed: the state this daemon keeps under the NAME of a workspace follows
   * under the new one (whether it was applied here, the hash and the date of its last write, and
   * its pending debounce).
   *
   * SPEC-504 (#504, round 1): a name which stays behind means a workspace the daemon opened is
   * taken for one it never opened, and no door which writes on its own writes it again; the hash
   * and the date start over; a debounce pending fires on a name which is no longer there.
   */
  private moveWorkspaceKey(oldName: string, newName: string): void {
    // SPEC-504 (round 2): a rename to the same name moves nothing (the manager answers Right for
    // it, and a move under one name deleted what it kept).
    if (oldName === newName) return;
    if (this.workspaceShown === oldName) this.workspaceShown = newName;
    if (this.appliedWorkspaces.delete(oldName)) this.appliedWorkspaces.add(newName);
    // SPEC-504 (round 4): the workspaces which have had a frame are state under the name too.
    if (this.framedWorkspaces.delete(oldName)) this.framedWorkspaces.add(newName);
    const move = <T>(keyed: Map<string, T>): void => {
      const value = keyed.get(oldName);
      if (value !== undefined) {
        keyed.set(newName, value);
        keyed.delete(oldName);
      }
    };
    move(this.lastSaveHashes);
    move(this.lastSavedAt);
    // Round 9 (F-49), round 11 (F-54): the sentences kept for the workspace follow its name.
    move(this.sentencesAside);
    if (this.frameSentence?.workspace === oldName) this.frameSentence.workspace = newName;
    // A debounce pending under the old name would fire on a name which is no longer there.
    const timer = this.debouncedSaveTimers.get(oldName);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.debouncedSaveTimers.delete(oldName);
      this.scheduleDirtyWorkspaceSave(newName);
    }
  }

  /** A workspace was killed: the state kept under its name goes with it (SPEC-504, #504, round 1). */
  private dropWorkspaceKey(name: string): void {
    const timer = this.debouncedSaveTimers.get(name);
    if (timer !== undefined) clearTimeout(timer);
    this.framedWorkspaces.delete(name);
    this.appliedWorkspaces.delete(name);
    this.lastSaveHashes.delete(name);
    this.lastSavedAt.delete(name);
    this.debouncedSaveTimers.delete(name);
    // Round 6: the buffers told at its load go with it (read before the entry leaves the map).
    const id = this.workspaces.get(name)?.metadata.id;
    if (id !== undefined) this.toldById.delete(id);
    // Round 9 (F-49), round 11 (F-54): the sentences kept for it go too; one still on the status line
    // names buffers of a workspace which is no more (round 11).
    this.sentencesAside.delete(name);
    if (this.frameSentence?.workspace === name) this.emptyTheLineOf(this.frameSentence.sentence);
  }

	  private captureActiveWorkspace(): void {
	    const current = this.workspaces.get(this.activeWorkspaceId);
	    if (!current) return;
	    this.workspaces.set(this.activeWorkspaceId, this.editor.exportWorkspace(current));
	  }

  private clearWorkspaceModifiedFlags(workspace: WorkspaceState): void {
	    for (const [bufName, meta] of workspace.bufferMetadata.entries()) {
	      if (meta.modified) {
	        workspace.bufferMetadata.set(bufName, { ...meta, modified: false });
	      }
	    }
	    if (workspace.metadata.name === this.activeWorkspaceId) {
	      this.editor.clearModifiedFlags();
	    }
	  }

  private cloneWorkspace(workspace: WorkspaceState): WorkspaceState {
    const buffers = new Map<string, TextBuffer>();
    for (const [name, buffer] of workspace.buffers.entries()) {
      const content = buffer.getContent();
      // #393: the fixed lines and the fixed prefix go with the text.
      buffers.set(name, TextBufferImpl.again(buffer, Either.isRight(content) ? content.right : ''));
    }

    const resolveBuffer = (bufferName: string | undefined, fallback?: TextBuffer) => {
      if (bufferName && buffers.has(bufferName)) return buffers.get(bufferName)!;
      return fallback ?? buffers.get('*scratch*') ?? TextBufferImpl.create('');
    };

    return {
      metadata: { ...workspace.metadata },
      buffers,
      bufferMetadata: new Map(Array.from(workspace.bufferMetadata.entries()).map(([name, metadata]) => [name, { ...metadata }])),
      bufferModeStates: new Map(Array.from(workspace.bufferModeStates.entries()).map(([name, modeState]) => [name, {
        majorMode: modeState.majorMode,
        minorModes: modeState.minorModes ? [...modeState.minorModes] : undefined,
        lighters: modeState.lighters ? [...modeState.lighters] : undefined,
      }])),
      windows: workspace.windows.map(window => ({
        ...window,
        buffer: resolveBuffer(window.bufferName),
        scrollback: window.scrollback ? structuredClone(window.scrollback) : undefined,
      })),
      tabs: workspace.tabs.map(tab => ({
        ...tab,
        buffer: resolveBuffer(tab.bufferName),
      })),
      cursorState: { ...workspace.cursorState },
      viewportState: { ...workspace.viewportState },
      currentBufferName: workspace.currentBufferName,
      currentFilename: workspace.currentFilename,
      currentMajorMode: workspace.currentMajorMode,
      activeMinorModes: workspace.activeMinorModes ? [...workspace.activeMinorModes] : undefined,
      activeMinorModeLighters: workspace.activeMinorModeLighters ? [...workspace.activeMinorModeLighters] : undefined,
      restoreWarnings: workspace.restoreWarnings ? [...workspace.restoreWarnings] : undefined,
      restoreConflicts: workspace.restoreConflicts ? [...workspace.restoreConflicts] : undefined,
    };
  }

  /**
   * SPEC-504 (#504): whether a write of the workspace `name` reaches the disk.
   *
   * - No frame was connected to this daemon yet: never, by no door. A start is not a session: a
   *   daemon started by a call (`tmax -e`, a capture) shows the workspace to nobody and must not
   *   write the saved workspaces of the home. It used to write them about five seconds after the
   *   call (the debounce), by the timer, and at its exit.
   * - A door which writes ON ITS OWN (`asked` false: the shutdown, the timer, the debounce, the
   *   save before a switch) writes a workspace only after this daemon applied it to its editor
   *   (`applyWorkspaceToEditor`).
   * - A door ASKED IN WORDS (`workspace-save`, `workspace-move-window`) writes any workspace
   *   once a frame came.
   *
   * @param name - The name of the workspace
   * @param asked - Whether the write was asked for in words
   * @returns Whether the write goes to the disk
   */
  private workspaceWriteGoes(name: string, asked: boolean): boolean {
    return this.frameSeen && (asked || this.appliedWorkspaces.has(name));
  }

  /** Write a workspace as it is given. Answers whether the write went to the disk (SPEC-504). */
  private async saveWorkspaceSnapshot(workspace: WorkspaceState, asked: boolean = false): Promise<boolean> {
    if (!this.workspaceWriteGoes(workspace.metadata.name, asked)) return false;
    const result = await this.workspaceManager.saveWithContentHash(workspace, { force: true }).run();
    if (Either.isLeft(result)) throw new Error(result.left);
    this.lastSaveHashes.set(workspace.metadata.name, result.right.contentHash);
    this.lastSavedAt.set(workspace.metadata.name, Date.now());
    return true;
  }

  /** Write the workspace `name` of this daemon. Answers whether the write went to the disk (SPEC-504). */
  private async saveWorkspace(name: string, asked: boolean = false): Promise<boolean> {
    const workspace = this.workspaces.get(name);
    if (!workspace) return false;
    return this.saveWorkspaceSnapshot(workspace, asked);
  }

  private async saveAllWorkspaces(): Promise<void> {
    this.captureActiveWorkspace();
    for (const name of this.workspaces.keys()) {
      await this.saveWorkspace(name);
    }
  }

	  private async saveDirtyWorkspace(name: string): Promise<void> {
	    // SPEC-504: nothing is captured and nothing is written before a frame came, or for a workspace this daemon never opened.
	    if (!this.workspaceWriteGoes(name, false)) return;
	    if (name === this.activeWorkspaceId) this.captureActiveWorkspace();
	    const workspace = this.workspaces.get(name);
	    if (!workspace) return;
	    const hasDirty = Array.from(workspace.bufferMetadata.values()).some(m => m.modified);
    const lastHash = this.lastSaveHashes.get(name);
    const lastSaved = this.lastSavedAt.get(name) ?? 0;
    const maxDirtyElapsed = Date.now() - lastSaved >= this.maxDirtyIntervalMs;
    const dirtyBuffers = Array.from(workspace.bufferMetadata.entries())
      .filter(([, meta]) => meta.modified)
      .map(([bufferName]) => bufferName);
    if (hasDirty) this.clearWorkspaceModifiedFlags(workspace);
    const result = await this.workspaceManager.saveWithContentHash(workspace, {
      lastHash,
      force: maxDirtyElapsed,
    }).run();
    if (Either.isLeft(result)) {
	      for (const bufferName of dirtyBuffers) {
	        const meta = workspace.bufferMetadata.get(bufferName);
	        if (meta) workspace.bufferMetadata.set(bufferName, { ...meta, modified: true });
	      }
	      if (name === this.activeWorkspaceId) {
	        this.editor.markBuffersModified(dirtyBuffers);
	      }
      this.editor.logMessage(`Auto-save failed for workspace "${name}": ${result.left}`, 'error');
      return;
    }
    this.lastSaveHashes.set(name, result.right.contentHash);
    this.lastSavedAt.set(name, Date.now());
    // SPEC-055: record successful autosave at debug (silent by default; does
    // not mirror into *Messages* because debug < warn). Available for
    // forensics when minLevel is lowered. Failures already log at error.
    this.editor.logProgram('autosave', {
      level: 'debug', text: `Auto-saved workspace "${name}"`,
    });
  }

	  // I1: save only dirty workspaces (called by auto-save timer)
	  private async saveAllDirtyWorkspaces(): Promise<void> {
	    this.captureActiveWorkspace();
	    for (const name of this.workspaces.keys()) {
	      await this.saveDirtyWorkspace(name);
	    }
	  }

	  private scheduleDirtyWorkspaceSave(name: string): void {
	    const existing = this.debouncedSaveTimers.get(name);
	    if (existing) clearTimeout(existing);
	    const timer = setTimeout(async () => {
	      this.debouncedSaveTimers.delete(name);
	      await this.saveDirtyWorkspace(name);
	    }, this.debounceSaveMs);
	    if (typeof timer === 'object' && 'unref' in timer) timer.unref();
	    this.debouncedSaveTimers.set(name, timer);
	  }

  // C6: persist last-active workspace name to disk
  private async updateLastWorkspace(name: string): Promise<void> {
    // SPEC-504 (#504): a daemon which shows the workspace to nobody does not choose the workspace of the next start.
    if (!this.frameSeen) return;
    try {
      const dir = path.dirname(this.lastWorkspaceFile);
      await fsPromises.mkdir(dir, { recursive: true });
      await fsPromises.writeFile(this.lastWorkspaceFile, name, 'utf-8');
    } catch {
      // Non-critical: last-workspace persistence is best-effort
    }
  }

  // C6: read last-active workspace name from disk
  private async readLastWorkspace(): Promise<string | undefined> {
    try {
      const content = await fsPromises.readFile(this.lastWorkspaceFile, 'utf-8');
      return content.trim() || undefined;
    } catch {
      return undefined;
    }
  }

  private async activateFrameWorkspace(frame?: Frame, requestedWorkspaceId?: string): Promise<void> {
    await this.activateWorkspace(requestedWorkspaceId ?? frame?.workspaceId ?? this.activeWorkspaceId);
  }

  private isWorkspaceOverride(frame: Frame | undefined, requestedWorkspaceId: unknown): requestedWorkspaceId is string {
    return typeof requestedWorkspaceId === 'string'
      && requestedWorkspaceId.length > 0
      && requestedWorkspaceId !== (frame?.workspaceId ?? this.activeWorkspaceId);
  }

  private async restoreWorkspaceAfterOverride(workspaceOverride: boolean, workspaceId: string, frameId: string | null): Promise<void> {
    if (!workspaceOverride) return;
    if (this.activeWorkspaceId !== workspaceId) {
      await this.activateWorkspace(workspaceId);
    }
    this.activeFrameId = frameId;
  }

  /**
   * Get frame by id, throw if not found
   */
  private getFrame(id: string): Frame {
    const frame = this.frames.get(id);
    if (!frame) throw new Error(`Frame not found: ${id}`);
    return frame;
  }

  /** Non-throwing frame lookup (issue #27). */
  private getFrameOption(id: string): Frame | undefined {
    return this.frames.get(id);
  }

  /**
   * Resolve frame from params or fall back to active frame
   */
  private resolveFrame(params: FrameTarget): Frame {
    if (params?.frameId) return this.getFrame(params.frameId);
    if (this.activeFrameId) return this.getFrame(this.activeFrameId);
    throw new Error('No active frame');
  }

  /**
   * Non-throwing variant: returns undefined when no frame is active (issue #27).
   * Uses getFrameOption directly — no try/catch needed.
   */
  private resolveFrameOptional(params: FrameTarget): Frame | undefined {
    if (params?.frameId) return this.getFrameOption(params.frameId);
    if (this.activeFrameId) return this.getFrameOption(this.activeFrameId);
    return undefined;
  }

  /**
   * Sync frame state TO the editor (before operations that use editor state)
   */
  private syncFrameToEditor(frame: Frame): void {
    const currentState = this.editor.getState();
    const resolvedBufferName = frame.currentBufferName && currentState.buffers?.has(frame.currentBufferName)
      ? frame.currentBufferName
      : frame.currentBuffer
        ? Array.from(currentState.buffers?.entries() ?? []).find(([, buffer]) => buffer === frame.currentBuffer)?.[0]
        : undefined;
    const resolvedBuffer = resolvedBufferName && currentState.buffers?.has(resolvedBufferName)
      ? currentState.buffers.get(resolvedBufferName)
      : currentState.currentBuffer;
    const workspaceId = frame.workspaceId ?? this.activeWorkspaceId;
    const workspaceFilename = resolvedBufferName
      ? this.workspaces.get(workspaceId)?.bufferMetadata.get(resolvedBufferName)?.filename
      : undefined;
    const currentStateBufferName = this.currentBufferName(currentState) ?? undefined;
    const currentStateFilename = resolvedBufferName === currentStateBufferName
      ? currentState.currentFilename
      : undefined;
    const resolvedFilename = frame.currentFilename ?? workspaceFilename ?? currentStateFilename;
    this.editor.setEditorState({
      currentBuffer: resolvedBuffer,
      cursorPosition: { ...frame.cursorPosition },
      mode: frame.mode,
      statusMessage: frame.statusMessage,
      viewportTop: frame.viewportTop,
      viewportLeft: frame.viewportLeft,
      config: currentState.config,
      commandLine: frame.commandLine,
      mxCommand: frame.mxCommand,
      currentFilename: resolvedFilename,
      currentMajorMode: frame.currentMajorMode,
      activeMinorModes: frame.activeMinorModes,
      activeMinorModeLighters: frame.activeMinorModeLighters,
      minibufferState: cloneJsonValue(frame.minibufferState),
      minibufferView: frame.minibufferView ? structuredClone(frame.minibufferView) : undefined,
      cursorFocus: frame.cursorFocus,
      // #807: the popup at a point is the frame's own (the frames share one editor)
      atPointPopup: frame.atPointPopup ?? null,
    });
    this.markFrameSync(frame.id, 'frame-to-editor');
  }

  /**
   * Sync editor state back TO the frame (after operations that mutated editor)
   */
  private syncEditorToFrame(frame: Frame): void {
    const state = this.editor.getState();
    frame.cursorPosition = { ...state.cursorPosition };
    frame.viewportTop = state.viewportTop;
    frame.viewportLeft = state.viewportLeft ?? 0;
    frame.mode = state.mode;
    frame.commandLine = state.commandLine;
	    frame.mxCommand = state.mxCommand;
	    frame.currentFilename = state.currentFilename;
	    frame.currentBuffer = state.currentBuffer;
	    frame.currentBufferName = this.currentBufferName(state) ?? undefined;
	    frame.ghostText = state.ghostText;
	    frame.ghostAnchor = state.ghostAnchor;
	    frame.atPointPopup = state.atPointPopup ?? null;
	    frame.statusMessage = state.statusMessage;
    frame.currentMajorMode = state.currentMajorMode ?? 'fundamental';
    frame.activeMinorModes = state.activeMinorModes ?? [];
    frame.activeMinorModeLighters = state.activeMinorModeLighters ?? [];
    frame.minibufferState = cloneJsonValue(state.minibufferState);
    frame.minibufferView = state.minibufferView ? structuredClone(state.minibufferView) : undefined;
    frame.cursorFocus = state.cursorFocus ?? 'buffer';
    frame.lastActivity = new Date();
    this.markFrameSync(frame.id, 'editor-to-frame');
  }

  /**
   * #908: LINES lines were written into the buffer NAME above its line FROM, so every line of that buffer
   * from FROM on went down by LINES. A frame is the keeper of its own cursor: each frame that shows that
   * buffer with its cursor on one of the lines that went down moves its cursor with them (the same line of
   * text, the same column); the view follows the cursor as it draws. A frame that shows another buffer, or
   * whose cursor is on a line above FROM, is not touched.
   */
  private framesFollowLines(name: string, from: number, lines: number): void {
    if (!Number.isInteger(lines) || lines <= 0 || !Number.isInteger(from) || from < 0) return;
    for (const frame of this.frames.values()) {
      if (frame.currentBufferName !== name || frame.cursorPosition.line < from) continue;
      frame.cursorPosition = { line: frame.cursorPosition.line + lines, column: frame.cursorPosition.column };
    }
  }

  /**
   * Sync editor state to every connected frame after daemon-side mutations.
   */
  private syncEditorToAllFrames(): void {
    for (const frame of this.frames.values()) {
      if ((frame.workspaceId ?? this.activeWorkspaceId) !== this.activeWorkspaceId) continue;
      const activeMinibuffer = frame.minibufferState === undefined ? undefined : {
        mode: frame.mode,
        mxCommand: frame.mxCommand,
        cursorFocus: frame.cursorFocus,
        state: cloneJsonValue(frame.minibufferState),
        view: frame.minibufferView ? structuredClone(frame.minibufferView) : undefined,
      };
      this.syncEditorToFrame(frame);
      if (activeMinibuffer) {
        frame.mode = activeMinibuffer.mode;
        frame.mxCommand = activeMinibuffer.mxCommand;
        frame.cursorFocus = activeMinibuffer.cursorFocus;
        frame.minibufferState = activeMinibuffer.state;
        frame.minibufferView = activeMinibuffer.view;
      }
    }
  }

  private markFrameSync(frameId: string, direction: 'frame-to-editor' | 'editor-to-frame'): void {
    const obs = this.frameObservability.get(frameId);
    if (!obs) return;
    obs.lastSyncDirection = direction;
    obs.lastSyncAt = new Date();
  }

  private recordError(source: string, error: unknown, clientId?: string, frameId?: string, diagnostic?: DiagnosticResult, requestId?: string | number | null): void {
    const message = error instanceof Error ? error.message : String(error);
    this.recentErrors.push({
      timestamp: new Date().toISOString(),
      source,
      message,
      clientId,
      frameId,
      requestId,
      diagnostic,
    });
    if (this.recentErrors.length > 50) {
      this.recentErrors = this.recentErrors.slice(-50);
    }
    if (clientId) {
      const client = this.clients.get(clientId);
      if (client) client.lastError = message;
    }
    if (frameId) {
      const frame = this.frameObservability.get(frameId);
      if (frame) frame.lastError = message;
    }
  }

  private currentBufferName(state: EditorState): string | null {
    // #253's modelToEditorState already resolves the buffer NAME from the
    // live model (reference-true, before the buffers map is cloned out of
    // the state). Re-deriving it from the CLONED state's references always
    // missed — the modeline fell back to *scratch* over named buffers
    // (fikra modeline, codex r25-r31).
    return state.currentBufferName ?? state.currentFilename ?? null;
  }

  private frameStatus(frame: Frame): FrameStatusResult {
    const obs = this.frameObservability.get(frame.id);
    return {
      id: frame.id,
      clientId: obs?.clientId,
      clientType: obs?.clientType ?? 'unknown',
      ready: obs?.ready ?? false,
      mode: frame.mode,
      currentFilename: frame.currentFilename ?? null,
      bufferName: frame.currentFilename ?? null,
      workspaceId: frame.workspaceId ?? this.activeWorkspaceId,
      cursorPosition: frame.cursorPosition,
      statusMessage: frame.statusMessage,
      currentMajorMode: frame.currentMajorMode ?? 'fundamental',
      activeMinorModes: frame.activeMinorModes ?? [],
      activeMinorModeLighters: frame.activeMinorModeLighters ?? [],
      firstRenderAt: obs?.firstRenderAt?.toISOString() ?? null,
      lastRenderAt: obs?.lastRenderAt?.toISOString() ?? null,
      renderCount: obs?.renderCount ?? 0,
      rawModeReady: obs?.rawModeReady ?? false,
      terminalSize: obs?.terminalSize ?? null,
      lastSyncDirection: obs?.lastSyncDirection ?? null,
      lastSyncAt: obs?.lastSyncAt?.toISOString() ?? null,
      lastError: obs?.lastError ?? null,
    };
  }

  private clientStatus(client: ClientConnection): ClientStatusResult {
    return {
      id: client.id,
      clientType: client.clientType,
      clientName: client.clientName ?? null,
      connectedAt: client.connectedAt.toISOString(),
      lastRequestAt: client.lastRequestAt?.toISOString() ?? null,
      requestCount: client.requestCount,
      lastError: client.lastError ?? null,
      frameId: client.frameId ?? null,
      metadata: client.metadata ?? {},
    };
  }

  private buildStatus(): StatusResult {
    const state = this.editor.getEditorState();
    const clients = Array.from(this.clients.values()).map(client => this.clientStatus(client));
    const frames = Array.from(this.frames.values()).map(frame => this.frameStatus(frame));
    return {
      daemonReady: this.isRunning,
      status: this.isRunning ? 'running' : 'starting',
      server: 'tmax',
      protocolVersion: PROTOCOL_VERSION,
      uptimeMs: Date.now() - this.startedAt.getTime(),
      startedAt: this.startedAt.toISOString(),
      socketPath: this.socketPath,
      clientCount: this.clients.size,
      frameCount: this.frames.size,
      activeFrameId: this.activeFrameId,
      activeWorkspaceId: this.activeWorkspaceId,
      workspaceCount: this.workspaces.size,
      editor: {
        mode: state.mode,
        currentFilename: state.currentFilename ?? null,
        bufferName: this.currentBufferName(state),
        cursorPosition: state.cursorPosition,
        statusMessage: state.statusMessage,
        currentMajorMode: state.currentMajorMode ?? 'fundamental',
        activeMinorModes: state.activeMinorModes ?? [],
        activeMinorModeLighters: state.activeMinorModeLighters ?? [],
      },
      clients,
      frames,
      recentErrors: this.recentErrors,
    };
  }

  /**
   * Delete a frame (on client disconnect)
   */
  private deleteFrame(id: string): void {
    this.frames.delete(id);
    this.frameObservability.delete(id);
    // RFC-043, Phase 1: the report of the owner, the revisions that only it
    // named, its buffer and its state in T-Lisp go away with the frame.
    const debugState = this.editor.getInterpreter().getDebugState();
    if (debugState.getLastOwnerReport(id)) {
      debugState.forgetOwner(id);
      this.editor.getInterpreter().execute(`(editor/commands/debugger/debugger-owner-gone "${id}")`);
      this.editor.killBuffer(`*Backtrace:${id}*`);
    }
    if (this.activeFrameId === id) {
      // Pick the most recent remaining frame
      let latest: Frame | null = null;
      for (const f of this.frames.values()) {
        if (!latest || f.lastActivity > latest.lastActivity) latest = f;
      }
      this.activeFrameId = latest?.id ?? null;
    }
    this.editor.logMessage(`Frame deleted: ${id}`, 'info', undefined, id);
  }

  /**
   * Get the default socket path for the server
   */
  private getDefaultSocketPath(): string {
    return defaultSocketPath();
  }

  /**
   * Is a server listening on this.socketPath? #380: a server is there as
   * soon as it ACCEPTS the connection. An answer that comes later than the
   * probe's 500 ms (a busy daemon, a loaded machine) is a slow server, not a
   * stale socket file — the caller must leave the file alone. A connection
   * that nothing accepts is then judged by `removeRefusedSocket`: refused
   * alone does not make a file stale either.
   */
  private async probeDaemon(): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = new Socket();
      let accepted = false;
      let settled = false;
      const finish = (live: boolean): void => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.destroy();
        resolve(live);
      };
      const timer = setTimeout(() => finish(accepted), 500);
      socket.on('connect', () => {
        accepted = true;
        socket.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: {} }) + '\n');
      });
      socket.on('data', () => finish(true));
      // Before the connection: nothing listens (stale). After it: the server
      // closed without answering — still a server (live).
      socket.on('error', () => finish(accepted));
      socket.on('end', () => finish(accepted));
      socket.connect(this.socketPath);
    });
  }

  /**
   * Remove the socket file after a connection to it was refused — only when
   * nobody holds it (#380). A refused connection does not prove that the file
   * is stale: a live daemon whose accept queue is full refuses connections
   * too, and removing its socket cuts it off from every later client. Who
   * holds the file is decided by `socketInUse` (lsof, then the lock beside
   * the socket); "not known" keeps the file. The file is removed only when
   * it is still the file that was examined.
   */
  private removeRefusedSocket(): void {
    const examined = fileIdentity(this.socketPath);
    const use = socketInUse(this.socketPath);
    if (use.inUse) {
      throw new Error(`Daemon already running at ${this.socketPath}: ${use.detail}; the socket refused the connection`);
    }
    if (examined !== null && fileIdentity(this.socketPath) !== examined) {
      throw new Error(`Daemon already running at ${this.socketPath}: the socket changed while it was examined`);
    }
    removeFile(this.socketPath);
  }

  /**
   * Acquire ownership of the socket path.
   * Uses atomic filesystem lock to prevent startup races.
   * Throws if a live daemon already owns it.
   * Removes stale socket/lock files when safe.
   */
  private async acquireSocket(): Promise<void> {
    const lockPath = lockPathFor(this.socketPath);

    // Check for a live daemon at the socket path
    if (existsSync(this.socketPath)) {
      if (await this.probeDaemon()) {
        throw new Error(`Daemon already running at ${this.socketPath}`);
      }
      await this.removeRefusedSocket();
    }

    // Atomically acquire the lock. If it fails, check if stale and retry once.
    const lockData: LockData = {
      pid: process.pid,
      socketPath: this.socketPath,
      startedAt: new Date().toISOString(),
      cwd: process.cwd(),
    };

    if (tryAcquireLock(lockPath, lockData)) {
      this.ownsLock = true;
      return;
    }

    // Lock exists — check if stale. We only reach here when the socket file is
    // absent (a live, serving daemon would have thrown at the probe above). So a
    // lock whose holder is "alive" but has no socket is a hung/zombie daemon
    // that lost its socket — reclaim it rather than deadlocking startup.
    const existing = readLock(lockPath);
    if (
      existing.kind === 'ok' &&
      isProcessAlive(existing.data.pid) &&
      existing.data.socketPath === this.socketPath &&
      existsSync(this.socketPath) &&
      await this.probeDaemon()
    ) {
      throw new Error(`Daemon starting (pid ${existing.data.pid}) at ${this.socketPath}`);
    }

    // Stale lock (dead PID, wrong path, or live-but-not-serving) — remove and retry.
    removeFile(lockPath);
    if (!tryAcquireLock(lockPath, lockData)) {
      throw new Error(`Cannot acquire lock at ${lockPath}`);
    }
    this.ownsLock = true;
  }

  /**
   * Convert a Frame into an EditorState suitable for editorStateToJson.
   * Uses frame-local state (mode, cursor, minibuffer, etc.) and shared
   * editor display metadata (windows, tabs, buffers).
   */
	  private frameToEditorState(frame: Frame): EditorState {
	    const shared = this.editor.getState();
	    const workspaceId = frame.workspaceId ?? this.activeWorkspaceId;
	    const workspace = workspaceId === this.activeWorkspaceId
	      ? undefined
	      : this.workspaces.get(workspaceId);
	    // SPEC-422: the buffers of the frame's OWN workspace — of the editor itself when that is the
	    // active one, so that a frame is shown the buffer as it is now, not an instance it kept.
	    const workspaceBuffers = workspaceId === this.activeWorkspaceId ? shared.buffers : workspace?.buffers;
	    const bufferName = frame.currentBufferName ?? workspace?.currentBufferName;
	    const frameBuffer = bufferName && workspaceBuffers?.has(bufferName)
	      ? workspaceBuffers.get(bufferName)
	      : frame.currentBuffer;
	    return {
	      // #201 (BUG-84): terminal mode renders the PTY screen — the frame
      // doesn't carry it, so pull the injected fields off the live editor.
      ...(frame.mode === "terminal"
        ? (({ terminalLines, terminalCursor }) => ({ terminalLines, terminalCursor }))(
            this.editor.getEditorState() as unknown as {
              terminalLines?: string[]; terminalCursor?: { row: number; col: number };
            },
          )
        : {}),
      currentBuffer: frameBuffer,
      // The modeline name: frameToEditorState computed bufferName for the
      // BUFFER resolution but never exposed it — every keypress response
      // fell through to the *scratch* fallback over a named chat buffer
      // (fikra modeline; codex r25-r31).
      currentBufferName: bufferName ?? undefined,
      ghostText: frame.ghostText,
      ghostAnchor: frame.ghostAnchor,
	      cursorPosition: { ...frame.cursorPosition },
	      mode: frame.mode,
	      statusMessage: frame.statusMessage,
	      viewportTop: frame.viewportTop,
	      viewportLeft: frame.viewportLeft,
	      config: shared.config,
      commandLine: frame.commandLine,
      mxCommand: frame.mxCommand,
      currentFilename: frame.currentFilename,
      currentMajorMode: frame.currentMajorMode,
      activeMinorModes: frame.activeMinorModes,
      activeMinorModeLighters: frame.activeMinorModeLighters,
      minibufferState: cloneJsonValue(frame.minibufferState),
      minibufferView: frame.minibufferView ? structuredClone(frame.minibufferView) : undefined,
      cursorFocus: frame.cursorFocus,
	      buffers: workspaceBuffers ?? shared.buffers,
	      windows: workspace?.windows ?? shared.windows,
	      currentWindowIndex: shared.currentWindowIndex,
	      tabs: workspace?.tabs ?? shared.tabs,
	      currentTabIndex: shared.currentTabIndex,
		      whichKeyActive: shared.whichKeyActive,
		      whichKeyPrefix: shared.whichKeyPrefix,
		      whichKeyBindings: shared.whichKeyBindings,
		      whichKeyPopup: shared.whichKeyPopup,
		      // #807: the popup at a point is the frame's own, never the one the editor holds for another frame
	      atPointPopup: frame.atPointPopup ?? null,
		      // #231: flash spans ride frame render-state too.
		      flashSpans: shared.flashSpans,
		      // SPEC-423: the spans of the faces of the buffer THIS frame shows (not those of the
		      // current buffer of the editor: an inactive frame shows another buffer).
		      faceSpans: faceSpansOf(frameBuffer),
		      // #681: the view of a terminal, when the buffer of the frame is the buffer of the editor (its lines were
		      // made for the top of the view of the editor; a frame is brought back to it by its next key)
		      terminalView: frameBuffer === shared.currentBuffer ? shared.terminalView : undefined,
		      // SPEC-421: the selection of the editor, for THIS frame while ITS mode is visual and while
		      // it shows the buffer the editor's selection is in (the current buffer of the editor): an
		      // inactive frame that stayed in the visual mode shows none once the editor left it or
		      // went to another buffer.
		      visualSelection: frame.mode === "visual" && frameBuffer === shared.currentBuffer ? shared.visualSelection : undefined,
		      // SPEC-422: the matches of the search the editor holds, for THIS frame while it shows the buffer
		      // they are cells of — compared as the buffer ITSELF with the current buffer of the editor (the
		      // matches of its state are those of that buffer only): a frame left on another buffer carries
		      // none, a buffer of another workspace that carries the same name included.
		      searchMatches: frameBuffer !== undefined && frameBuffer === shared.currentBuffer ? shared.searchMatches : undefined,
		      // SPEC-423, piece 2: the lines the buffer of the frame declares in a language.
		      bufferLanguages: languagesOf(frameBuffer),
		      // SPEC-423, piece 2: the tokens of those lines, made here where the whole buffer is.
		      languageSpans: languageSpansOf(frameBuffer),
	    };
	  }

  /**
   * Initialize editor (load bindings + init file).
   * Called by start() or directly for embedded use.
   */
  async startEditor(): Promise<void> {
    this.editor.logMessage('Server started', 'info');
    await this.initializeWorkspaces();

    // --clean skips workspace restore. But it must NOT discard a file the
    // embedded editor was explicitly opened with (tmax file.md) — only force
    // *scratch* when no file buffer is present (bare `tmax`). BUG-58: this
    // unconditional buffer-switch was resetting currentBuffer to *scratch*
    // after main.ts had already loaded the file, so :w saved nothing.
    if (this.cleanStart && !this.editor.getState().currentFilename) {
      this.editor.getInterpreter().execute('(buffer-switch "*scratch*")');
      this.editor.logMessage('Clean start (--clean): opened *scratch*', 'info');
    }

    await this.editor.ensureCoreBindingsLoadedPublic();
    // #624: the buffers which were in the editor before the bindings could record them (the workspace of
    // the start, the file the entry of a terminal opened) know their files now, as of this start.
    this.saveTimesReady = true;
    // Only a workspace this daemon SHOWS tells which buffers come with a changed file: the workspace of
    // the start is registered under `--clean` and never shown (the editor of a terminal, `tmax --clean`).
    this.buffersKnowTheirFiles(this.appliedWorkspaces.has(this.activeWorkspaceId) ? datedConflictsOf(this.workspaces.get(this.activeWorkspaceId)) : []);
    await this.editor.loadInitFilePublic(this.initFilePath);
    this.registerWorkspaceBuiltins();

    // Adopt an empty current *scratch*: the initial message and the interaction mode (#805, in T-Lisp).
    this.editor.adoptScratchIfEmpty();

    // SPEC-504 (round 2, F-11): the editor of a terminal which is no frame (the embedded editor)
    // never gets the sentence of the first frame. Its session is saved in no workspace — with or
    // without --clean (an embedded editor brings no workspace back, src/main.ts). Said once, where
    // such a session begins, in the status line and in *Messages*.
    if (this.serverMode === "embedded") {
      this.editor.applyUpdate({ type: "SetStatusMessage", message: NO_WORKSPACE_SENTENCE });
      this.editor.logMessage(NO_WORKSPACE_SENTENCE, 'warn');
    }

    // I1: auto-save timer — save dirty workspaces every 30s
	    this.autoSaveTimer = setInterval(async () => {
	      await this.saveAllDirtyWorkspaces();
	    }, this.autoSaveIntervalMs);
    // N5: don't prevent process exit if only the timer remains
    if (this.autoSaveTimer && typeof this.autoSaveTimer === 'object' && 'unref' in this.autoSaveTimer) {
      this.autoSaveTimer.unref();
    }
  }

  private registerWorkspaceBuiltins(): void {
    const interpreter = this.editor.getInterpreter();
    const err = (error: unknown) => Either.left({
      type: 'EvalError' as const,
      variant: 'RuntimeError' as const,
      message: error instanceof Error ? error.message : String(error),
    });
    const stringArg = (args: TLispValue[], index: number, name: string): string => {
      const value = args[index];
      if (!value || value.type !== 'string') {
        throw new Error(`${name} argument ${index + 1} must be a string`);
      }
      return value.value as string;
    };
    const asTlisp = (value: any): TLispValue => {
      if (value === null || value === undefined) return createNil();
      if (typeof value === 'string') return createString(value);
      if (typeof value === 'boolean') return createBoolean(value);
      if (Array.isArray(value)) return createList(value.map(asTlisp));
      if (typeof value === 'object') {
        return createHashmap(Object.entries(value).map(([key, item]) => [key, asTlisp(item)]));
      }
      return createString(String(value));
    };
    const asyncBuiltin = (
      name: string,
      fn: (args: TLispValue[]) => Promise<TLispValue>,
    ) => {
      interpreter.defineAsyncBuiltin(
        name,
        () => Either.right(createNil()),
        async (args) => {
          try {
            return Either.right(await fn(args));
          } catch (error) {
            return err(error);
          }
        },
      );
    };

    // CHORE-44 Change 5: workspace-* T-Lisp builtins delegate to the same
    // domain handlers as the JSON-RPC route (no duplicated bodies). Built
    // fresh here because the interpreter is a one-time registration site.
    const ws = createWorkspaceHandlers(this.serverContext());
    asyncBuiltin('workspace-list', async () => asTlisp(await ws['workspace-list']()));
    asyncBuiltin('workspace-new', async (args) => {
      return asTlisp(await ws['workspace-new']({ name: stringArg(args, 0, 'workspace-new') }));
    });
    asyncBuiltin('workspace-switch', async (args) => {
      return asTlisp(await ws['workspace-switch']({ name: stringArg(args, 0, 'workspace-switch') }));
    });
    asyncBuiltin('workspace-save', async () => asTlisp(await ws['workspace-save']({})));
    asyncBuiltin('workspace-load', async (args) => {
      return asTlisp(await ws['workspace-load']({ name: stringArg(args, 0, 'workspace-load') }));
    });
    asyncBuiltin('workspace-kill', async (args) => {
      return asTlisp(await ws['workspace-kill']({ name: stringArg(args, 0, 'workspace-kill') }));
    });
	    asyncBuiltin('workspace-rename', async (args) => {
	      return asTlisp(await ws['workspace-rename']({
	        oldName: stringArg(args, 0, 'workspace-rename'),
	        newName: stringArg(args, 1, 'workspace-rename'),
	      }));
	    });
	    asyncBuiltin('workspace-move-window', async (args) => {
	      return asTlisp(await ws['workspace-move-window']({ target: stringArg(args, 0, 'workspace-move-window') }));
	    });
	    // SPEC-504 (#504, rounds 5 and 6): the T-Lisp door of an open (find-file-open) asks the same
	    // fact as the RPC: the name of the buffer which keeps a text which is not in this file, or nil.
	    // What is shown and said is decided in find-file-open (T-Lisp owns the logic).
	    interpreter.defineBuiltin('workspace-kept-buffer', (args) => {
	      // SYNC: a condition-case evaluates its body on the sync path, where an async builtin answers nil.
	      const name = this.keptBufferForFile(stringArg(args, 0, 'workspace-kept-buffer'));
	      return Either.right(name === undefined ? createNil() : createString(name));
	    });
  }

  /**
   * Start the socket listener.
   * Called by start() or non-blocking for embedded use.
   */
  /**
   * Bind the daemon socket. QUIET suppresses the "listening" stdout line —
   * required in the embedded editor path (#252): startSocket is fire-and-forget
   * there, and the async console.log lands at the hardware cursor AFTER the
   * TUI's first frame, clobbering the first rendered line (cursor sits at
   * L1 C1). Foreground --daemon keeps the banner (it owns the terminal).
   */
  async startSocket(quiet = false): Promise<void> {
    // Ensure the socket directory exists
    const socketDir = this.socketPath.substring(0, this.socketPath.lastIndexOf('/'));
    mkdirSync(socketDir, { recursive: true });

    // Acquire socket ownership (fails if live daemon already holds it)
    await this.acquireSocket();

    this.server.on('connection', this.handleConnection.bind(this));

    await new Promise<void>((resolve, reject) => {
      this.server.on('error', (err) => {
        if (!this.testMode) {
          console.error('Server error:', err);
          process.exit(1);
        }
        reject(err);
      });

      this.server.listen(this.socketPath, () => {
        if (!quiet) console.log(`tmax server listening on ${this.socketPath}`);
        this.isRunning = true;
        this.ownsSocket = true;
        resolve();
      });
    });

    // Handle graceful shutdown
    process.on('SIGTERM', () => this.shutdown());
    process.on('SIGINT', () => this.shutdown());
    // #243: drop reclaimable caches when the OS reports memory pressure
    // (Bun 1.4; levels "warning" | "critical"). Removed in shutdown() so test
    // servers sharing a process don't accumulate listeners.
    process.on('memoryPressure', this.onMemoryPressure);
  }

  /**
   * Start the server (editor + socket). Backward-compatible.
   */
  async start(): Promise<void> {
    await this.startEditor();
    console.log('Core bindings and init file loaded');
    await this.startSocket();
  }

  /**
   * Handle incoming client connections
   */
  private handleConnection(conn: Socket): void {
    const clientId = `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    let clientFrameId: string | null = null;

    const client: ClientConnection = {
      id: clientId,
      pid: conn.remotePort ? parseInt(conn.remotePort.toString()) : undefined,
      socket: conn,
      connectedAt: new Date(),
      clientType: 'cli',
      requestCount: 0,
      inputBuffer: '',
    };

    this.clients.set(clientId, client);
    // Record the connection in the *daemon* event buffer (SPEC-047). Falls back
    // to a no-op in standalone-daemon mode where no editor is attached.
    this.editor?.logDaemonEvent('client-connected', clientId);

    // Set up connection handlers with per-connection input buffering
    conn.on('data', async (data) => {
      client.inputBuffer += data.toString();

      let newline = client.inputBuffer.indexOf('\n');
      while (newline >= 0) {
        const line = client.inputBuffer.slice(0, newline).trim();
        client.inputBuffer = client.inputBuffer.slice(newline + 1);
        newline = client.inputBuffer.indexOf('\n');

        if (!line) continue;

        let request: JSONRPCRequest;
        try {
          request = JSON.parse(line);
        } catch {
          if (conn.writable) {
            conn.write(JSON.stringify({
              jsonrpc: '2.0',
              id: null,
              error: { code: -32700, message: 'Parse error: malformed JSON' }
            }) + '\n');
          }
          continue;
        }

        try {
          client.lastRequestAt = new Date();
          client.requestCount++;

          // Auto-create frame on connect-frame request
          if (request.method === 'connect-frame') {
            // Protocol-version gate (RFC-025 #1 / SPEC-070). connect-frame
            // bypasses routeRequest, so the handshake is gated here via the
            // same validateProtocolVersion helper — a mismatched attach is
            // refused before any frame/workspace mutation, with no side effects.
            const protocolError = validateProtocolVersion(request);
            if (protocolError) {
              if (conn.writable) conn.write(JSON.stringify(protocolError) + '\n');
              continue;
            }
            const params = (request.params ?? {}) as Record<string, unknown>;
            const clientTypeParam = typeof params.clientType === 'string' ? params.clientType : undefined;
            const clientNameParam = typeof params.clientName === 'string' ? params.clientName : undefined;
            const metadataParam = (params.metadata && typeof params.metadata === 'object' && !Array.isArray(params.metadata))
              ? params.metadata as Record<string, JsonValue>
              : {};
            client.clientType = clientTypeParam ?? 'tui';
            client.clientName = clientNameParam;
            client.metadata = metadataParam;
	            const requestedWorkspace = (typeof params.workspaceId === 'string' ? params.workspaceId : undefined)
	              ?? (typeof params.workspace === 'string' ? params.workspace : undefined)
	              ?? (await this.readLastWorkspace()) ?? this.activeWorkspaceId;
	            const explicitWorkspace = typeof params.workspaceId === 'string' || typeof params.workspace === 'string';
	            await this.activateWorkspace(requestedWorkspace);
	            // #298: record the CLIENT's launch directory on the serving
	            // editor (after workspace activation so it lands on the editor
	            // this frame actually uses). fikra threads resolve their project
	            // root from this client context, never the daemon cwd.
	            const clientCwd = typeof params.clientCwd === 'string' ? params.clientCwd : undefined;
	            if (clientCwd) {
	              // Degenerate re-handshake on one connection (raw JSON-RPC
	              // surface): release the PRIOR registration first so the
	              // refcount cannot skew (verify-gate r4).
	              if (client.launchDirSet) this.releaseLaunchDir(client);
	              this.editor?.setClientLaunchDir(clientCwd);
	              client.launchDirSet = clientCwd;
	              this.launchDirCounts.set(clientCwd, (this.launchDirCounts.get(clientCwd) ?? 0) + 1);
	            }
	            clientFrameId = this.createFrameForWorkspace(clientId, client.clientType, requestedWorkspace);
	            // SPEC-504 (#504): after the frame is made. The marker is written by a daemon which
	            // shows the workspace to a person, and that begins with this frame.
	            if (explicitWorkspace) await this.updateLastWorkspace(requestedWorkspace);
            client.frameId = clientFrameId;
            if (conn.writable) {
              conn.write(JSON.stringify({
                jsonrpc: '2.0',
                id: request.id,
                result: { clientId, frameId: clientFrameId, protocolVersion: PROTOCOL_VERSION }
              }) + '\n');
            }
            continue;
          }

          const incomingParams = (request.params && typeof request.params === 'object' && !Array.isArray(request.params))
            ? request.params as Record<string, unknown>
            : {};
          const requestParams: Record<string, unknown> = { ...incomingParams, clientId };
          request.params = requestParams;

          // Inject frameId into frame-aware methods if client has a frame
          if (clientFrameId && !requestParams.frameId) {
            if (['keypress', 'render-state', 'client-event'].includes(request.method)) {
              requestParams.frameId = clientFrameId;
              request.params = requestParams;
            }
          }

          const response = await this.processRequest(request);

          if (conn.writable) {
            conn.write(JSON.stringify(response) + '\n');
          }
        } catch (error) {
          console.error('Error processing client request:', error);
          this.recordError('request', error, clientId, clientFrameId ?? undefined);
          const rawDiag = (error instanceof Error && (error as Error & { diagnostic?: unknown }).diagnostic)
            ? (error as Error & { diagnostic?: unknown }).diagnostic
            : undefined;
          const errorResponse: JSONRPCResponse = {
            jsonrpc: '2.0',
            id: request?.id ?? undefined,
            error: {
              code: -32603,
              message: `Internal error: ${error instanceof Error ? error.message : 'Unknown error'}`,
              ...(rawDiag ? {
                data: {
                  kind: 'tlisp-diagnostic',
                  diagnostic: rawDiag as JsonValue,
                } as JsonValue
              } : {})
            }
          };

          if (conn.writable) {
            conn.write(JSON.stringify(errorResponse) + '\n');
          }
        }
      }
    });

    conn.on('close', () => {
      this.editor?.logDaemonEvent('client-disconnected', clientId);
      // #298 (verify-gate r2): a disconnected client's context must not
      // outlive it — unless another connected client shares the same cwd
      // (codex r1: value-refcounted release).
      this.releaseLaunchDir(client);
      if (clientFrameId) this.deleteFrame(clientFrameId);
      this.clients.delete(clientId);
    });

    conn.on('error', (err) => {
      console.error(`Client ${clientId} error:`, err);
      this.recordError('client-socket', err, clientId, clientFrameId ?? undefined);
      // Same #298 release as close (error paths tear the conn too).
      this.releaseLaunchDir(client);
      if (clientFrameId) this.deleteFrame(clientFrameId);
      this.clients.delete(clientId);
    });
  }

  /** #298: decrement the disconnecting client's launch-dir refcount; clear
   *  the editor's recorded dir only when no connected client still holds
   *  that value AND the editor currently shows it (a later client that
   *  overwrote the dir keeps theirs). */
  private releaseLaunchDir(client: ClientConnection): void {
    const dir = client.launchDirSet;
    if (!dir) return;
    client.launchDirSet = undefined;
    const next = (this.launchDirCounts.get(dir) ?? 1) - 1;
    if (next > 0) {
      this.launchDirCounts.set(dir, next);
      return;
    }
    this.launchDirCounts.delete(dir);
    if (this.editor?.getClientLaunchDir() === dir) {
      this.editor.setClientLaunchDir(undefined);
    }
  }

  /**
   * Build the typed RPC handler table (CHORE-44 Change 5 AC5.2/AC5.9).
   *
   * Each method declared in `RpcMethodMap` maps to a handler built by one of
   * the four domain handler modules (handlers/{editing,frames,workspaces,
   * lifecycle}.ts). The handler bodies live THERE; `TmaxServer` supplies the
   * shared `ServerContext` (editor + frame/workspace state + sync helpers +
   * lifecycle) and the router owns version/lookup/param/error handling.
   */
  private rpcHandlers(): RpcHandlers {
    const ctx = this.serverContext();
    const editing = createEditingHandlers(ctx);
    const frames = createFramesHandlers(ctx);
    const workspaces = createWorkspaceHandlers(ctx);
    const lifecycle = createLifecycleHandlers(ctx);
    const serverIdentity = lifecycle["server-identity"];
    const confirmation = createConfirmationHandlers(ctx);
    const agents = createAgentHandlers(ctx);
    return {
      open: editing.open,
      eval: editing.eval,
      command: editing.command,
      query: editing.query,
      insert: editing.insert,
      keypress: editing.keypress,
      'render-state': frames['render-state'],
      'client-event': frames['client-event'],
      'save-file': editing['save-file'],
      capture: frames.capture,
      ping: lifecycle.ping,
      'server-identity': serverIdentity,
      status: frames.status,
      clients: frames.clients,
      frames: frames.frames,
      shutdown: lifecycle.shutdown,
      'workspace-list': workspaces['workspace-list'],
      'workspace-new': workspaces['workspace-new'],
      'workspace-switch': workspaces['workspace-switch'],
      'workspace-save': workspaces['workspace-save'],
      'workspace-kill': workspaces['workspace-kill'],
      'workspace-rename': workspaces['workspace-rename'],
      'workspace-load': workspaces['workspace-load'],
      'workspace-move-window': workspaces['workspace-move-window'],
      'confirmation/mediate': confirmation['confirmation/mediate'],
      'agent-report': agents['agent-report'],
    };
  }

  /**
   * The typed `ServerContext` adapter. Exposes the shared daemon/editor state
   * and every helper the domain handlers need, as closures over `this`. This
   * is the single bridge between the concrete `TmaxServer` (socket/lifecycle
   * owner) and the handler modules (which never import `server.ts`). Handlers
   * declare their dependencies via the `ServerContext` interface only.
   */
  private serverContext(): ServerContext {
    return {
      editor: this.editor,
      frames: this.frames,
      workspaces: this.workspaces,
      frameObservability: this.frameObservability,
      clients: this.clients as unknown as Map<string, ClientRecord>,
      getActiveWorkspaceId: () => this.activeWorkspaceId,
      setActiveWorkspaceId: (id) => { this.activeWorkspaceId = id; },
      getActiveFrameId: () => this.activeFrameId,
      setActiveFrameId: (id) => { this.activeFrameId = id; },
      workspaceManager: this.workspaceManager,
      isDaemonRunning: () => this.isRunning,
      getServerMode: () => this.serverMode,
      aFrameCame: () => this.frameSeen,
      getStartedAt: () => this.startedAt,
      getSocketPath: () => this.socketPath,

      getFrame: (id) => this.getFrame(id),
      resolveFrameOptional: (params) => this.resolveFrameOptional(params),
      syncFrameToEditor: (frame) => this.syncFrameToEditor(frame),
      syncEditorToFrame: (frame) => this.syncEditorToFrame(frame),
      syncEditorToAllFrames: () => this.syncEditorToAllFrames(),

      isWorkspaceOverride: (frame, id) => this.isWorkspaceOverride(frame, id),
      activateFrameWorkspace: (frame, id) => this.activateFrameWorkspace(frame, id),
      activateWorkspace: (id) => this.activateWorkspace(id),
      applyWorkspaceToEditor: (ws) => this.applyWorkspaceToEditor(ws),
      keptBufferForFile: (filename) => this.keptBufferForFile(filename),
      fileIsNotText: (filename) => this.fileIsNotText(filename),
      moveWorkspaceKey: (oldName, newName) => this.moveWorkspaceKey(oldName, newName),
      dropWorkspaceKey: (name) => this.dropWorkspaceKey(name),
      restoreWorkspaceAfterOverride: (override, wsId, frameId) =>
        this.restoreWorkspaceAfterOverride(override, wsId, frameId),
      captureActiveWorkspace: () => this.captureActiveWorkspace(),
      loadWorkspace: (name) => this.loadWorkspace(name),
      saveWorkspace: (name, asked) => this.saveWorkspace(name, asked),
      saveWorkspaceSnapshot: (ws, asked) => this.saveWorkspaceSnapshot(ws, asked),
      cloneWorkspace: (ws) => this.cloneWorkspace(ws),
      scheduleDirtyWorkspaceSave: (name) => this.scheduleDirtyWorkspaceSave(name),
      updateLastWorkspace: (name) => this.updateLastWorkspace(name),
      workspaceDirtyBuffers: (ws) => this.workspaceDirtyBuffers(ws),
      clearWorkspaceModifiedFlags: (ws) => this.clearWorkspaceModifiedFlags(ws),

      frameToEditorState: (frame) => this.frameToEditorState(frame),
      currentBufferName: (state) => this.currentBufferName(state),
      frameStatus: (frame) => this.frameStatus(frame),
      clientStatus: (client) => this.clientStatus(client as unknown as ClientConnection),
      buildStatus: () => this.buildStatus(),
      bufferDetailsForWorkspace: (ws, name) => this.bufferDetailsForWorkspace(ws, name),

      tlispValueToJson: (value) => this.tlispValueToJson(value),
      diagnosticToJSON: (d) => this.diagnosticToJSON(d),
      getTlispFunctions: () => this.getTlispFunctions(),
      getTlispVariables: () => this.getTlispVariables(),
      getFunctionDocumentation: (name) => this.getFunctionDocumentation(name),
      getVariableDocumentation: (name) => this.getVariableDocumentation(name),
      findCommandsByPattern: (pattern) => this.findCommandsByPattern(pattern),
      findFunctionUsages: (name) => this.findFunctionUsages(name),

      recordError: (source, error, clientId, frameId, diagnostic, requestId) =>
        this.recordError(source, error, clientId, frameId, diagnostic, requestId ?? undefined),
      logMessage: (message, level, namespace, frameId) =>
        this.editor.logMessage(message, level, namespace, frameId),

      scheduleShutdown: (delayMs = 50) => {
        setTimeout(() => { void this.shutdown(); }, delayMs);
      },
    };
  }

  /**
   * Process a JSON-RPC request (AC5.8). The router owns version validation
   * (`-32600`), method lookup (`-32601`), parameter validation (`-32602`),
   * dispatch, request-ID preservation, and wire error mapping (`-32010` with
   * T-Lisp diagnostic data). `TmaxServer` only supplies the handler table and
   * the error-recording hook for its observability buffer.
   */
  private async processRequest(request: JSONRPCRequest): Promise<JSONRPCResponse> {
    // #220 (RFC-027 §Security): stamp the FACT the approval resolve guard
    // reads — which KIND of client is driving this dispatch. Pure logic in
    // computeResolverKind (unit-tested); "interactive" requires an ATTACHED
    // FRAME (a frameless keypress — forgeable by any same-uid process
    // writing raw JSON-RPC to the socket — is NOT interactive; gate catch).
    const params = typeof request.params === "object" && request.params !== null ? request.params as Record<string, unknown> : {};
    confirmationService.resolverHint =
      computeResolverKind(confirmationService.resolverHint, request.method, params, this.frames);
    return routeRequest(this.rpcHandlers(), request, (info) => {
      this.recordError(
        info.method,
        info.error,
        info.clientId,
        info.frameId,
        info.diagnostic,
        info.requestId ?? undefined,
      );
    });
  }

  // ────────────────────────────────────────────────────────────────────────
  // CHORE-44 Change 5 (AC5.9): the domain handle* bodies (open/eval/command/
  // query/insert/keypress/render-state/client-event/capture/status/clients/
  // frames/save-file/ping/shutdown and every workspace-* method) now live in
  // src/server/rpc/handlers/{editing,frames,workspaces,lifecycle}.ts. They
  // operate on the `ServerContext` built by `serverContext()` above.
  //
  // The helpers below remain on TmaxServer because the handlers call them
  // THROUGH the context (ctx.tlispValueToJson, ctx.frameStatus, etc.). They
  // are infrastructure — serialization, observability, T-Lisp bridge helpers
  // — not domain handler logic.
  // ────────────────────────────────────────────────────────────────────────

  private diagnosticToJSON(d: unknown): DiagnosticResult {
    const diag = (d ?? {}) as Record<string, unknown>;
    return {
      severity: diag.severity as JsonValue,
      code: diag.code as JsonValue,
      message: diag.message as JsonValue,
      ...(diag.source ? { source: diag.source as JsonValue } : {}),
      ...(diag.primarySpan ? { primarySpan: diag.primarySpan as JsonValue } : {}),
      ...(diag.expected ? { expected: diag.expected as JsonValue } : {}),
      ...(diag.actual ? { actual: diag.actual as JsonValue } : {}),
      ...(diag.help ? { help: diag.help as JsonValue } : {}),
      ...(diag.stack ? { stack: diag.stack as JsonValue } : {}),
    };
  }

  // handleInsert/handleKeypress/handleRenderState/handleCapture/handleClientEvent/
  // handleStatus/handleClients/handleFrames moved to handlers/{editing,frames}.ts.
  // workspaceNameFromParams moved to handlers/workspaces.ts (and re-exported for
  // any future callers).

	  private workspaceDirtyBuffers(workspace: WorkspaceState): string[] {
	    return Array.from(workspace.bufferMetadata.entries())
	      .filter(([, metadata]) => metadata.modified)
	      .map(([name]) => name);
	  }

	  private bufferDetailsForWorkspace(workspace: WorkspaceState, currentBufferName?: string): BufferDetails[] {
	    return Array.from(workspace.buffers.entries()).map(([name, buffer]) => {
	      const content = buffer.getContent();
	      const text = Either.isRight(content) ? content.right : '';
	      const lineCount = buffer.getLineCount();
	      const metadata = workspace.bufferMetadata.get(name);
	      const modeState = workspace.bufferModeStates.get(name);
	      return {
	        name,
	        content: text,
	        ...(metadata?.filename ? { filename: metadata.filename } : {}),
	        majorMode: modeState?.majorMode ?? metadata?.majorMode ?? 'fundamental',
	        modified: metadata?.modified ?? false,
	        characters: text.length,
	        lines: Either.isRight(lineCount) ? lineCount.right : 0,
	        current: name === currentBufferName,
	        special: name.startsWith('*') && name.endsWith('*'),
	        recency: 0,
	      };
	    });
	  }

  // All handleWorkspace* bodies (list/new/switch/save/kill/rename/load/move-window)
  // moved to handlers/workspaces.ts. The T-Lisp async builtins in
  // registerWorkspaceBuiltins() call those handlers directly.

  /**
   * Get documentation for a variable
   */
  private getVariableDocumentation(variableName: string): VariableDocumentation {
    const value = this.editor.lookupGlobalBinding(variableName);

    if (value === undefined) {
      return {
        name: variableName,
        value: null,
        type: 'unknown',
        documentation: `Variable ${variableName} is not defined.`,
        file: 'unknown',
        line: 0,
        customizable: false,
        defaultValue: null
      };
    }

    // Get the type and value
    const type = value.type || 'unknown';
    const jsonValue = this.tlispValueToJson(value);

    return {
      name: variableName,
      value: jsonValue,
      type: type,
      documentation: `Variable ${variableName} of type ${type}.`,
      file: 'tmax-interpreter',
      line: 0,
      customizable: variableName.startsWith('*') && variableName.endsWith('*'),
      defaultValue: null
    };
  }

  /**
   * Find commands matching a pattern
   */
  private findCommandsByPattern(pattern: string): AproposCommandResult {
    const allFunctions = this.getTlispFunctions();

    // Convert pattern to regex (handle * wildcards)
    const regexPattern = pattern.replace(/\*/g, '.*');
    const regex = new RegExp(regexPattern, 'i');
    const matches = allFunctions.filter(fn => regex.test(fn));

    return {
      matches: matches.map(name => {
        // Try to get keybinding for this function
        const bindings = this.editor.getKeyMappings();
        let binding = 'unknown';

        for (const [key, mappings] of bindings.entries()) {
          const mapping = mappings.find(m => m.command === name);
          if (mapping) {
            binding = key;
            break;
          }
        }

        return {
          name: name,
          binding: binding,
          documentation: `Function ${name}.`
        };
      })
    };
  }

  /**
   * Find usages of a function
   */
  private findFunctionUsages(functionName: string): FunctionUsagesResult {
    // For now, return an empty array as we don't track function call locations
    // This would require parsing all loaded T-Lisp files and tracking call sites
    return {
      function: functionName,
      usages: []
    };
  }

  /**
   * Convert T-Lisp value to JSON-serializable value
   */
  private tlispValueToJson(value: any): any {
    return tlispValueToJsonImpl(value);
  }

  /**
   * Get all variables from T-Lisp environment
   */
  private getTlispVariables(): NamedJsonValues {
    const variables: NamedJsonValues = {};

    // Get all variable bindings (using *name* convention)
    const rawVars = this.editor.getGlobalVariables();
    for (const [name, value] of Object.entries(rawVars)) {
      variables[name] = this.tlispValueToJson(value);
    }

    return variables;
  }

  /**
   * Get all functions from T-Lisp environment
   */
  private getTlispFunctions(): string[] {
    return this.editor.getGlobalFunctionNames();
  }

  /**
   * Handle query request
   */
  /**
   * Get documentation for a specific function
   */
  private getFunctionDocumentation(functionName: string): FunctionDocumentation {
    const value = this.editor.lookupGlobalBinding(functionName);

    if (value === undefined || (value.type !== 'function' && value.type !== 'macro')) {
      return {
        name: functionName,
        signature: `(${functionName} ...)`,
        documentation: `Function ${functionName} is not defined.`,
        file: 'unknown',
        line: 0,
        examples: [],
        relatedFunctions: []
      };
    }

    // For built-in functions, try to get documentation from function metadata
    // For now, return basic information
    return {
      name: functionName,
      signature: `(${functionName} ...)`,
      documentation: `Function ${functionName}.`,
      file: 'tmax-interpreter',
      line: 0,
      examples: [],
      relatedFunctions: []
    };
  }

  /**
   * React to an OS memory-pressure notification (#243): drop re-derivable
   * caches before the OS kills the long-running daemon. Only the interpreter
   * parse cache (#234, LRU of ASTs, ~µs to rebuild) is reclaimable here —
   * workspace/buffer snapshots are persisted user state, never dropped. The
   * body is defensive by contract: a memory-pressure hook must never throw.
   * Public for direct testing; registered via `onMemoryPressure` in startSocket.
   */
  handleMemoryPressure(level: "warning" | "critical"): void {
    const interp = this.editor?.getInterpreter();
    let dropped = 0;
    try {
      dropped = interp?.parseCacheSize?.() ?? 0;
      interp?.clearParseCache?.();
    } catch { /* best-effort reclaim — never fatal */ }
    try {
      this.editor?.logDaemonEvent('memory-pressure', `level=${level} parse-cache-dropped=${dropped}`);
    } catch { /* best-effort observability */ }
  }

  /**
   * Shutdown the server gracefully. Idempotent.
   */
  async shutdown(): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;
    console.log('Shutting down tmax server...');

    // #243: detach the memory-pressure listener first — a shut-down server
    // (especially in tests, where many share one process) must not react.
    process.off('memoryPressure', this.onMemoryPressure);

	    if (this.autoSaveTimer) {
	      clearInterval(this.autoSaveTimer);
	      this.autoSaveTimer = null;
	    }
	    for (const timer of this.debouncedSaveTimers.values()) {
	      clearTimeout(timer);
	    }
	    this.debouncedSaveTimers.clear();

    try {
      await this.saveAllWorkspaces();
    } catch (error) {
      console.error('Error saving workspaces during shutdown:', error);
    }

    // SPEC-055: flush the observability log on graceful shutdown. Append-per-write
    // already persists every entry, so this is belt-and-suspenders; it also serves
    // as the documented hook for a future periodic-flush strategy.
    try {
      this.editor.flushLog();
    } catch { /* best-effort */ }

    // Close all client connections
    for (const [clientId, client] of this.clients) {
      try {
        client.socket.destroy();
      } catch (error) {
        console.error(`Error closing client ${clientId}:`, error);
      }
    }

    this.clients.clear();

    // Close the server
    await new Promise<void>((resolve) => {
      this.server.close(() => {
        console.log('tmax server closed');
        resolve();
      });
      // Ensure resolve fires even if close doesn't callback
      setTimeout(resolve, 2000);
    });

    // Clean up socket and lock if we own them
    if (this.ownsSocket) {
      removeFile(this.socketPath);
      this.ownsSocket = false;
    }
    if (this.ownsLock) {
      const lockPath = lockPathFor(this.socketPath);
      const lock = readLock(lockPath);
      // Only remove if lock still identifies this process
      if (lock.kind === 'ok' && lock.data.pid === process.pid && lock.data.socketPath === this.socketPath) {
        removeFile(lockPath);
      }
      this.ownsLock = false;
    }

    // Only exit process if not in test mode
    if (!this.testMode) {
      process.exit(0);
    }
  }

  /**
   * Get the socket path
   */
  getSocketPath(): string {
    return this.socketPath;
  }

  /**
   * Check if server is running
   */
  isServerRunning(): boolean {
    return this.isRunning;
  }
}

// Main entry point when run directly
if (import.meta.main) {
  // Honor --init-file when server.ts is the entry (e.g. bin/tmax ensure_daemon
  // runs `bun src/server/server.ts`); threaded to loadInitFilePublic via the
  // TmaxServer initFilePath ctor arg. #56 / BUG-38.
  const argv = process.argv.slice(2);
  const initIdx = argv.indexOf("--init-file");
  const initFilePath = initIdx !== -1 ? argv[initIdx + 1] : undefined;
  const cleanStart = argv.includes("--clean");
  const server = new TmaxServer(process.env.TMAX_SOCKET, false, undefined, initFilePath, cleanStart);
  server.start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
