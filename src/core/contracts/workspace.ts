/**
 * @file workspace.ts
 * @description Canonical workspace, frame, and persistence contracts.
 *
 * These were previously interleaved with runtime/IO contracts in the
 * 777-line `src/core/types.ts`. Workspace JSON format and buffer
 * serialization shapes are preserved byte-for-byte (CHORE-44 AC9.5).
 */

import type { Position } from "./primitives.ts";
import { facesOf, languagesOf, type BufferRange, type FaceRange, type LanguageRange, type TextBuffer } from "./buffer.ts";
import type {
  Window,
  Tab,
  JsonValue,
  MinibufferRenderView,
  EditorState,
} from "./editor.ts";

/**
 * Scrollback buffer interface for terminal windows.
 *
 * This is the workspace-serialization shape (a ring buffer of lines with
 * search capabilities) — distinct from the live `ScrollbackBufferState`
 * in `src/core/scrollback.ts`, which is the runtime ring-buffer state.
 */
export interface ScrollbackBuffer {
  lines: string[];  // Circular buffer of lines
  capacity: number;  // Maximum number of lines (typically 50,000)
  head: number;  // Index of the oldest line
  tail: number;  // Index where next line will be written
  size: number;  // Current number of lines in buffer
  viewportOffset: number;  // Current viewport scroll position
  searchResults?: number[];  // Indices of matching lines from last search
  searchIndex?: number;  // Current position in search results
}

/**
 * Workspace metadata — persisted identification and tracking information.
 */
export interface WorkspaceMetadata {
  id: string;  // UUID unique to this workspace
  name: string;  // Human-readable name matching /^[a-zA-Z0-9_-]{1,64}$/
  projectRoot?: string;  // Optional path to project root directory
  createdAt: string;  // ISO 8601 timestamp of workspace creation
  lastAccessed: string;  // ISO 8601 timestamp of last access
  formatVersion: number;  // Workspace data format version (for migration)
}

/**
 * Buffer metadata for serialization.
 */
export interface BufferMetadata {
  name: string;  // Buffer name
  filename?: string;  // Associated file path, if any
  modified: boolean;  // Whether buffer has unsaved changes
  majorMode?: string;  // Active major mode
  cursorLine: number;  // Saved cursor line position
  cursorColumn: number;  // Saved cursor column position
}

/**
 * Per-buffer mode state for serialization.
 */
export interface BufferModeState {
  majorMode?: string;
  minorModes?: string[];
  lighters?: string[];
}

/**
 * Viewport state for serialization.
 */
export interface ViewportState {
  top: number;
  left?: number;
}

/**
 * Complete workspace state — in-memory representation with live buffer objects.
 */
export interface WorkspaceState {
  metadata: WorkspaceMetadata;
  buffers: Map<string, TextBuffer>;  // Buffer name → buffer instance
  bufferMetadata: Map<string, BufferMetadata>;  // Buffer name → metadata
  bufferModeStates: Map<string, BufferModeState>;  // Buffer name → mode state
  windows: Window[];  // Array of windows in this workspace
  /** #260: binary split tree over `windows` (mixed-axis layout). Absent on
   *  legacy workspaces — the flat single-axis layout applies. */
  windowLayout?: import("./editor.ts").LayoutNode;
  tabs: Tab[];  // Array of tabs (reserved for future use)
  cursorState: Position;  // Current cursor position
  viewportState: ViewportState;  // Current viewport state
  currentBufferName?: string;
  /** §8.8: the dim inline completion at the cursor (transient render state). */
  currentFilename?: string;  // Filename of currently active buffer
  currentMajorMode?: string;  // Active major mode
  activeMinorModes?: string[];  // Active minor modes
  activeMinorModeLighters?: string[];  // Mode line lighters
  restoreWarnings?: string[];  // Non-fatal warnings produced while loading workspace state
  /** SPEC-504 (#504): the file-backed buffers whose file on disk does not hold the text that was
   *  saved. The buffer keeps its saved text; `restoreWarnings` holds one line by buffer. */
  restoreConflicts?: string[];
  /** #624: the buffers of `restoreConflicts` whose saved record holds a date of its file: the file
   *  changed on the disk since a save which matched it. A buffer of `restoreConflicts` which is not here
   *  has no date: its file differs from its saved text, and nothing can tell a change from a text which
   *  was never written to the file. */
  restoreChanged?: string[];
}

/**
 * What a file was when the workspace was saved (SPEC-504, #504): its size, its time of
 * modification in milliseconds and its number of inode, as `stat` gives them.
 */
export interface FileStamp {
  size: number;
  mtimeMs: number;
  ino: number;
}

/**
 * Workspace data — JSON-serializable form for persistence.
 * Buffer contents are stored as strings, not `TextBuffer` instances.
 */
export interface WorkspaceData {
  /** SPEC-504 (#504, round 7, F-39): the hash of the TEXTS of the buffers (name, file, text), carried
   *  by the file so that a write which changes no text replaces it in place and moves no version.
   *  ABSENT in a file saved before this field existed: the next write moves the versions once. */
  textHash?: string;
  metadata: WorkspaceMetadata;
  buffers: Array<{  // Serialized buffer list
    name: string;
    filename?: string;
    content: string;  // Buffer content as plain string
    modified: boolean;
    majorMode?: string;
    cursorLine: number;
    cursorColumn: number;
    minorModes?: string[];
    lighters?: string[];
    /** #393: how many lines at the top are fixed (0 when absent). */
    fixedLines?: number;
    /** #393: how many characters at the start of the first line that is free are fixed too (0 when absent). */
    fixedPrefixColumns?: number;
    /** SPEC-495: the ranges of the buffer with a face, as plain JSON; ABSENT when it has none. */
    faces?: FaceRange[];
    /** SPEC-495: the ranges of lines declared in a language, as plain JSON; ABSENT when it has none. */
    languages?: LanguageRange[];
    /** SPEC-504 (#504): the file of the buffer as it was when its saved text was the text of that
     *  file (the date of the last save which matched). A load compares it with the file on disk: the
     *  same, and the file did not change since then. ABSENT when the file could not be read at the
     *  save, when the saved text is not the text of the file and no earlier save matched, and in a
     *  workspace saved before this field existed. Not part of the content hash: a file changed on
     *  disk alone is no change of the workspace. */
    fileStamp?: FileStamp;
  }>;
  windows: Array<{  // Serialized window list
    id: string;
    bufferName: string;  // Reference to buffer by name
    cursorLine: number;
    cursorColumn: number;
    viewportTop: number;
    viewportLeft: number;
    splitType?: 'horizontal' | 'vertical';
    height?: number;
    width?: number;
    row?: number;
    col?: number;
    scrollback?: {  // Serialized scrollback state
      capacity: number;
      lines: string[];
      size: number;
      head: number;
      tail: number;
      viewportOffset: number;
    };
  }>;
  /** #260: serialized split tree (JSON-shaped LayoutNode). */
  layout?: import("./editor.ts").LayoutNode;
  tabs: Array<{
    id: string;
    label: string;
    bufferName: string;
  }>;
  cursorState: Position;
  viewportState: ViewportState;
  currentBufferName?: string;
  currentFilename?: string;
  currentMajorMode?: string;
  activeMinorModes?: string[];
  activeMinorModeLighters?: string[];
  searchMatches?: Array<{  // Serialized search ranges
    start: { line: number; column: number };
    end: { line: number; column: number };
  }>;
  foldRanges?: Array<{  // Serialized fold ranges
    startLine: number;
    endLine: number;
  }>;
  dirtyHash?: string;  // Content hash for dirty state detection
  lastSaveHash?: string;  // Last saved content hash
}

/**
 * Current workspace data format version.
 * Increment when `WorkspaceData` schema changes incompatibly.
 */
export const CURRENT_WORKSPACE_FORMAT_VERSION = 1;

/** The fields of the data of a buffer that hold its ranges (SPEC-495). */
export type BufferRangesData = Pick<WorkspaceData["buffers"][number], "faces" | "languages">;

/**
 * The fields of the data of a saved buffer that hold its ranges (SPEC-495). NONE when the buffer has
 * no range: an absent field is not written to the file, so the file of a workspace whose buffers
 * have no range is what it was. The positions are copies.
 */
export const rangesToData = (buffer: TextBuffer): BufferRangesData => {
  const faces = facesOf(buffer);
  const languages = languagesOf(buffer);
  if (faces.length === 0 && languages.length === 0) return {};
  const copy = <T extends Position>(p: T): Position => ({ line: p.line, column: p.column });
  return {
    faces: faces.map((range) => ({ start: copy(range.start), end: copy(range.end), face: range.face })),
    languages: languages.map((range) => ({ start: copy(range.start), end: copy(range.end), language: range.language })),
  };
};

/**
 * Whether a buffer is WRITTEN to the file of a workspace (#805). Every buffer is, but the scratch
 * buffer that has no file: its text is not saved ("follow the emacs model for the scratch buffer",
 * the word of the user of 2026-12-21), and the reader makes the buffer again when it is gone. A
 * buffer named `*scratch*` that gained a file (`:w PATH`) is a file buffer like any other: it is
 * told from the scratch by its FILE, never by its name alone. The one door: both conversions of a
 * workspace to its data ask it (`src/core/workspace.ts`, `src/server/serialize.ts`).
 * @param name - The name of the buffer
 * @param filename - The file of the buffer, or undefined when it has none
 * @returns Whether the buffer has a row in the data of the workspace
 */
export const isWrittenToWorkspace = (name: string, filename: string | undefined): boolean =>
  name !== '*scratch*' || filename !== undefined;

/**
 * The major mode of a buffer as the data of a saved workspace carries it (SPEC-496, #496): the
 * first of the STATES given which names a mode other than the fundamental one — the state of the
 * modes of the buffer in the workspace, which is where the export of the editor writes it, and
 * else its metadata, which the readers fill as well — or NONE when none does: an entry without the
 * field means the fundamental mode, as it does in a workspace saved before this field was written.
 * The name is carried as it is: whether THIS editor knows the mode is asked by nobody here
 * (SPEC-496, Q-3).
 * @param states - The states of a buffer which may name its major mode, the first asked first
 * @returns The name of the major mode, or undefined for the fundamental mode and for no state
 */
export const majorModeToData = (...states: ReadonlyArray<{ majorMode?: string } | undefined>): string | undefined =>
  states.find((state) => state?.majorMode !== undefined && state.majorMode !== "fundamental")?.majorMode;

/**
 * The ranges the data of a buffer holds (SPEC-495): its faces, then its languages. Data saved
 * before has no such field: none. A field that is not an array is none; what each element is,
 * `rangesWithin` decides when the buffer is made.
 */
export const rangesOfData = (data: BufferRangesData): BufferRange[] => [
  ...(Array.isArray(data.faces) ? data.faces : []),
  ...(Array.isArray(data.languages) ? data.languages : []),
];

/**
 * Who is behind a connection: a human at a terminal, or an agent. A request
 * says it in its `clientKind` field (decision 17 of
 * SPEC-DBG-SCHEDULER-DESIGN).
 */
export type ClientKind = "human" | "agent";

/**
 * The kind a value names, or undefined when it declares nothing: a value that
 * is neither of the two words is no declaration.
 * @param value - A value from the wire
 * @returns The kind, or undefined
 */
export const readClientKind = (value: unknown): ClientKind | undefined =>
  value === "human" || value === "agent" ? value : undefined;

/**
 * Frame — per-client viewport state (like an Emacs frame).
 * Each TUI client gets its own `Frame`. Frames share buffers, interpreter, config.
 */
export interface Frame {
  id: string;
  cursorPosition: Position;
  viewportTop: number;
  viewportLeft: number;
  mode: EditorState["mode"];
  commandLine: string;
  mxCommand: string;
  currentFilename?: string;
  currentBuffer?: TextBuffer;
  currentBufferName?: string;  // Name of the current buffer within the frame workspace
  /** §8.8: the dim inline completion at the cursor (transient render state). */
  ghostText?: string;
  ghostAnchor?: { line: number; column: number };
  /** #807: the popup at a point of the buffer THIS frame opened (`popup-at-point-show`); the frames of a
   *  daemon share one editor, so each keeps its own. */
  atPointPopup?: import("./editor.ts").AtPointPopup | null;
  statusMessage: string;
  cursorFocus: 'buffer' | 'command';
  lastActivity: Date;
  currentMajorMode?: string;
  activeMinorModes?: string[];
  activeMinorModeLighters?: string[];
  minibufferState?: JsonValue;
  minibufferView?: MinibufferRenderView;
  workspaceId?: string;  // ID of the workspace this frame is bound to (RFC-014)
}
