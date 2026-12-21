/**
 * @file workspace.ts
 * @description Workspace persistence and management for tmax editor
 *
 * Manages workspace CRUD operations, serialization, atomic writes with a backup and numbered
 * previous versions (SPEC-504),
 * format versioning, and name validation per RFC-014.
 *
 * Uses only fs, path, and crypto built-ins (no external dependencies).
 */

import type { FileStamp } from './contracts/workspace.ts';
import type {
  BufferMetadata,
  BufferModeState,
  TextBuffer,
  Window,
  WorkspaceData,
  WorkspaceMetadata,
  WorkspaceState,
} from './types.ts';
import { Either, TaskEither } from '../utils/task-either.ts';
import path from 'path';
import { createHash } from 'crypto';

// N9: single source of truth for format version (defined in types.ts)
import { CURRENT_WORKSPACE_FORMAT_VERSION } from './types.ts';
import { isWrittenToWorkspace } from './contracts/workspace.ts';
import { majorModeToData, rangesOfData, rangesToData } from './contracts/workspace.ts';
import { expandHomePath, isThereAndNotARegularFile, textOfFileBytes } from './file-text.ts';
export { CURRENT_WORKSPACE_FORMAT_VERSION };
const CURRENT_FORMAT_VERSION = CURRENT_WORKSPACE_FORMAT_VERSION;

/**
 * Workspace name validation regex per RFC-014
 * - 1-64 characters
 * - Alphanumeric, underscore, hyphen only
 * - No spaces, no path separators
 */
const WORKSPACE_NAME_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * How many previous versions of a workspace are kept beside the copy `~` (SPEC-504, #504).
 * After a write: `<name>.json` is the workspace, `<name>.json~` the file before the write,
 * `<name>.json.1` the one before that, and so on up to `<name>.json.N`; what was `.N` is dropped.
 * One copy was the only safety before: a second write replaced it too.
 *
 * The versions move for a write which changes a TEXT (round 7, F-39): the file carries the hash of
 * the texts of its buffers (`textHash`), and a write whose texts are those of the file replaces it
 * in place. The timer of a daemon forces a write every two minutes with nothing changed; each such
 * write used to push the versions back, until the six of them were copies of the same text.
 */
export const WORKSPACE_PREVIOUS_VERSIONS = 5;

/**
 * Whether the file of a saved buffer on disk does not hold the text that was saved (SPEC-504, #504).
 *
 * The buffer keeps its saved text in every case; this says whether the person is told. The date of
 * the file written by the save answers first: the same size, the same time of modification and the
 * same inode mean the file did not change since the save, whatever the buffer's flag `modified`
 * says (the autosave of the workspace clears that flag before it writes). A file which changed, or
 * one whose date was never kept (a workspace saved before this piece), is read: the same text, and
 * nothing is said. A file which cannot be read is not a change: nothing is said, as before.
 *
 * @param fs - The module of the files, already loaded
 * @param data - The saved buffer; it has a filename
 * @returns Whether the file differs from the saved text
 */
const fileDiffersFromSaved = async (
  fs: typeof import('fs/promises'),
  data: WorkspaceData['buffers'][number] & { filename: string },
): Promise<boolean> => {
  // The file is read under the name the editor reads it by: a path spelled with `~` leads to the home (round 8, F-44).
  const file = expandHomePath(data.filename);
  const stamp = data.fileStamp;
  if (stamp !== undefined) {
    try {
      const stat = await fs.stat(file);
      if (stat.size === stamp.size && stat.mtimeMs === stamp.mtimeMs && stat.ino === stamp.ino) return false;
    } catch {
      return false;
    }
  }
  // A file which is there and is not a regular file (a folder) is not a change (C-5, round 8, F-45):
  // said by a rule, no longer by the accident of a read which fails.
  if (isThereAndNotARegularFile(file)) return false;
  try {
    // A file which is not a text holds no text (SPEC-504, round 7, F-40): the empty buffer of such a file is not told.
    return (textOfFileBytes(await fs.readFile(file)) ?? '') !== data.content;
  } catch {
    return false;
  }
};

/**
 * The calls on the files of the buffers which a save makes to date them (SPEC-504, round 6): three
 * of `fs/promises`. The manager takes its own by its constructor: a test which counts them reads
 * there what a passage of the timer and of the debounce costs (`withFileStamps`).
 */
export type BufferFileCalls = Pick<typeof import('fs/promises'), 'stat' | 'open' | 'readFile'>;

/**
 * The date of a file for the save (SPEC-504): what `stat` gives, or nothing when the file cannot
 * be read. Nothing is not "absent from the saved buffer": a buffer whose date is not taken here
 * keeps the date it had (`withFileStamps`), absent when there was none.
 *
 * @param files - The calls on the files, already loaded
 * @param filename - The file of the buffer
 * @returns The date, or undefined
 */
const stampOfFile = async (files: BufferFileCalls, filename: string): Promise<FileStamp | undefined> => {
  try {
    const stat = await files.stat(filename);
    // `stat` answers for a folder, and for a file which nobody may read: the question is whether
    // the file can be READ (SPEC-504, round 1). The file is opened for reading, and closed at once.
    if (!stat.isFile()) return undefined;
    const opened = await files.open(filename, 'r');
    await opened.close();
    return { size: stat.size, mtimeMs: stat.mtimeMs, ino: stat.ino };
  } catch {
    return undefined;
  }
};

type SavedBuffer = WorkspaceData['buffers'][number];

/**
 * The entry of the file about to be replaced whose date a buffer carries (SPEC-504, round 11, F-56): the
 * one under its name; else, for a RENAME alone, the one under its file whose name is no more the name of
 * a buffer of that file — when there is one such entry and one such buffer, so that a second buffer of
 * the file never takes a date no save of its own matched.
 *
 * @param previous - The buffers of the workspace file about to be replaced
 * @param buffers - The buffers of the workspace to write
 * @param buffer - The buffer whose date is looked for
 * @returns The entry, or undefined
 */
const entryOfTheBuffer = (previous: SavedBuffer[], buffers: SavedBuffer[], buffer: SavedBuffer): SavedBuffer | undefined => {
  const ofTheFile = (entry: SavedBuffer): boolean => entry.filename === buffer.filename;
  const byName = previous.find((saved) => saved.name === buffer.name && ofTheFile(saved));
  if (byName !== undefined) return byName;
  const withoutAnEntry = buffers.filter((other) => ofTheFile(other) && !previous.some((saved) => saved.name === other.name && ofTheFile(saved)));
  const withoutABuffer = previous.filter((saved) => ofTheFile(saved) && !buffers.some((other) => other.name === saved.name && ofTheFile(other)));
  return withoutAnEntry.length === 1 && withoutABuffer.length === 1 ? withoutABuffer[0] : undefined;
};

/**
 * Whether a buffer is the editor's own: between stars, but `*scratch*` (SPEC-504, round 9, F-51). Such a
 * buffer holds what the editor writes — the events of the connections, the output of a command — not the
 * text of a person: its changes cost no version of the workspace. A `*scratch*` that has no file is not
 * in the data at all (#805, `isWrittenToWorkspace`), so it is not asked; one that has a file is the
 * text of a person, as any file buffer.
 */
const isOfTheEditor = (name: string): boolean => name !== '*scratch*' && name.startsWith('*') && name.endsWith('*');

/**
 * The hash of the TEXTS of the buffers, carried in the file as `textHash` (SPEC-504, round 7, F-39;
 * round 9, F-51). It is what tells a write which changes no text from one which does. A text is the
 * text, not empty, of a buffer of a person: the buffers between stars are the editor's own (the log of
 * the daemon changes at each connection), but `*scratch*`, which is where a person types. A buffer
 * renamed, its file renamed, an empty buffer made or killed change no text, and cost no version; a text
 * added, changed or lost moves the versions. The name of the buffer and the file are not part of it, nor
 * the cursor, the view, a mode or a date; the texts are sorted, so that no name orders the hash. A
 * `*scratch*` without a file has no row in the data (#805): typing in it moves no version.
 *
 * @param data - The data of the workspace to write
 * @returns The hash, as hex
 */
const workspaceTextsHash = (data: WorkspaceData): string => {
  const hash = createHash('sha256');
  for (const text of data.buffers.filter((buffer) => buffer.content !== '' && !isOfTheEditor(buffer.name)).map((buffer) => buffer.content).sort()) {
    hash.update(JSON.stringify(text));
  }
  return hash.digest('hex');
};

/**
 * Default workspace directory
 * Default workspace directory
 * An EMPTY `TMAX_WORKSPACE_DIR` is "not set" (#502): with `??` the folder was `""`, and
 * the workspace files fell into the working folder of the daemon.
 */
function defaultWorkspaceDir(): string {
  return process.env.TMAX_WORKSPACE_DIR || `${process.env.HOME ?? '.'}/.config/tmax/workspaces`;
}

/**
 * Resolve the last-workspace marker file path.
 *
 * Mirrors {@link defaultWorkspaceDir}'s sandbox convention (honors
 * `TMAX_WORKSPACE_DIR`), but the marker is a SIBLING of the workspace dir under
 * the same env root, not a child of it:
 * - Production (`TMAX_WORKSPACE_DIR` unset): root is `~/.config/tmax`, so the
 *   marker is `~/.config/tmax/last-workspace` (the workspace dir's parent —
 *   `defaultWorkspaceDir` appends `workspaces`).
 * - Sandboxed (`TMAX_WORKSPACE_DIR=/tmp/x-ws`): the manager uses the env dir
 *   verbatim (no `workspaces/` suffix), so the marker is `/tmp/x-ws/last-workspace`.
 *
 * Parameterized for hermetic unit testing (defaults to `process.env`).
 * (BUG-73: previously hardcoded to `process.env.HOME`, bypassing the sandbox.)
 */
export function resolveLastWorkspaceFile(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  // An empty `TMAX_WORKSPACE_DIR` is "not set" (#502), as it is for the workspace dir.
  const root = env.TMAX_WORKSPACE_DIR || path.join(env.HOME ?? '.', '.config', 'tmax');
  return path.join(root, 'last-workspace');
}

/**
 * Maximum workspace file size (10MB) to prevent corruption from malformed files
 */
const MAX_WORKSPACE_FILE_SIZE = 10 * 1024 * 1024;

/**
 * Workspace creation options
 */
export interface WorkspaceCreateOptions {
  projectRoot?: string;
  initialContent?: Map<string, string>;  // Buffer name → content
}

/**
 * Workspace manager error type
 */
export type WorkspaceError = string;

export interface WorkspaceSaveResult {
  contentHash: string;
  saved: boolean;
}

/**
 * Workspace manager class
 *
 * Manages workspace persistence with:
 * - CRUD operations (create, list, load, save, delete, rename)
 * - Atomic write with a backup (`~`) and numbered previous versions (SPEC-504)
 * - Format version checking
 * - Name validation
 * - Default workspace creation
 */
export class WorkspaceManager {
  private workspaceDir: string;
  private loadedWorkspaces: Map<string, WorkspaceState>;
  private saveQueues: Map<string, Promise<void>>;
  /** The calls on the files of the buffers; the module `fs/promises` when none was given. */
  private bufferFiles: BufferFileCalls | undefined;

  constructor(workspaceDir?: string, bufferFiles?: BufferFileCalls) {
    this.workspaceDir = workspaceDir ?? defaultWorkspaceDir();
    this.loadedWorkspaces = new Map();
    this.saveQueues = new Map();
    this.bufferFiles = bufferFiles;
  }

  /**
   * Initialize the workspace directory
   */
  init(): TaskEither<WorkspaceError, void> {
    return TaskEither.tryCatch(
      async () => {
        const fs = await import('fs/promises');
        await fs.mkdir(this.workspaceDir, { recursive: true });
      },
      (error) => `Failed to initialize workspace directory: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  /**
   * Validate workspace name against RFC-014 rules
   */
  validateName(name: string): Either<WorkspaceError, string> {
    if (!name || name.trim() === '') {
      return Either.left('Workspace name cannot be empty');
    }

    if (name.length > 64) {
      return Either.left('Workspace name must be 64 characters or less');
    }

    if (!WORKSPACE_NAME_REGEX.test(name)) {
      return Either.left(
        'Workspace name must contain only alphanumeric characters, underscores, and hyphens (no spaces, no path separators)'
      );
    }

    // Check for path separator attempts
    if (name.includes('/') || name.includes('\\') || name.includes('..')) {
      return Either.left('Workspace name cannot contain path separators or ".."');
    }

    return Either.right(name);
  }

  /**
   * Check if a workspace exists on disk
   */
  exists(name: string): TaskEither<WorkspaceError, boolean> {
    const nameValid = this.validateName(name);
    if (Either.isLeft(nameValid)) {
      return TaskEither.left(nameValid.left);
    }

    return TaskEither.tryCatch(
      async () => {
        const fs = await import('fs/promises');
        try {
          await fs.access(this.getWorkspacePath(name));
          return true;
        } catch {
          return false;
        }
      },
      (error) => `Failed to check workspace existence: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  /**
   * Generate a unique UUID for workspace ID
   */
  private generateUUID(): string {
    return globalThis.crypto.randomUUID();
  }

  /**
   * Create a new workspace
   *
   * - Validates name
   * - Checks for duplicates (both in memory and on disk)
   * - Creates workspace with *scratch* buffer
   * - Saves to disk
   * - Optionally associates project root
   */
  create(name: string, options?: WorkspaceCreateOptions): TaskEither<WorkspaceError, WorkspaceState> {
    const nameValid = this.validateName(name);
    if (Either.isLeft(nameValid)) {
      return TaskEither.left(nameValid.left);
    }

    // Check memory first, then disk
    if (this.loadedWorkspaces.has(name)) {
      return TaskEither.left(`Workspace "${name}" already exists`);
    }

    return this.exists(name).flatMap((exists) => {
      if (exists) {
        return TaskEither.left(`Workspace "${name}" already exists`);
      }

      return TaskEither.tryCatch(
        async () => {
          // Create workspace metadata
          const now = new Date().toISOString();
          const metadata: WorkspaceMetadata = {
            id: this.generateUUID(),
            name,
            projectRoot: options?.projectRoot,
            createdAt: now,
            lastAccessed: now,
            formatVersion: CURRENT_FORMAT_VERSION
          };

          // Import here to avoid top-level import issues
          const { TextBufferImpl } = await import('../core/buffer.ts');

          // Create initial buffers with *scratch*
          const buffers = new Map<string, TextBuffer>();
          const bufferMetadata = new Map<string, BufferMetadata>();
          const bufferModeStates = new Map<string, BufferModeState>();

          // Always create *scratch* buffer
          const scratchBuffer = TextBufferImpl.create('');
          buffers.set('*scratch*', scratchBuffer);
          bufferMetadata.set('*scratch*', {
            name: '*scratch*',
            modified: false,
            cursorLine: 0,
            cursorColumn: 0
          });
          bufferModeStates.set('*scratch*', {});

          // Add any initial content buffers
          if (options?.initialContent) {
            for (const [bufferName, content] of options.initialContent.entries()) {
              if (bufferName === '*scratch*') continue; // Already created

              const buffer = TextBufferImpl.create(content);
              buffers.set(bufferName, buffer);
              bufferMetadata.set(bufferName, {
                name: bufferName,
                modified: false,
                cursorLine: 0,
                cursorColumn: 0
              });
              bufferModeStates.set(bufferName, {});
            }
          }

          const workspace: WorkspaceState = {
            metadata,
            buffers,
            bufferMetadata,
            bufferModeStates,
            windows: [],
            tabs: [],
            cursorState: { line: 0, column: 0 },
            viewportState: { top: 0 },
            currentBufferName: '*scratch*'
          };

          // Save to disk before adding to cache
          const saveResult = await this.saveInternal(workspace).run();
          if (Either.isLeft(saveResult)) {
            throw new Error(saveResult.left);
          }

          // Add to cache after successful save
          this.loadedWorkspaces.set(name, workspace);

          return workspace;
        },
        (error) => `Failed to create workspace: ${error instanceof Error ? error.message : String(error)}`
      );
    });
  }

  /**
   * Internal save method that doesn't update lastAccessed
   */
  private saveInternal(workspace: WorkspaceState): TaskEither<WorkspaceError, void> {
    return this.workspaceToData(workspace)
      .flatMap((data) => this.withFileStamps(workspace.metadata.name, data))
      .flatMap((data) => this.writeWorkspaceData(workspace.metadata.name, data));
  }

  private writeWorkspaceData(workspaceName: string, data: WorkspaceData): TaskEither<WorkspaceError, void> {
    return TaskEither.tryCatch(
      async () => {
        const previousSave = this.saveQueues.get(workspaceName) ?? Promise.resolve();
        const operation = previousSave.catch(() => undefined).then(async () => {
          const fs = await import('fs/promises');

          const workspacePath = this.getWorkspacePath(workspaceName);
          const tmpPath = `${workspacePath}.tmp`;
          const backupPath = this.getBackupPath(workspaceName);

          // Serialize to JSON, with the hash of the texts which tells this write from the one before
          data.textHash = workspaceTextsHash(data);
          const jsonContent = JSON.stringify(data, null, 2);

          await fs.mkdir(this.workspaceDir, { recursive: true });

          // SPEC-504 (round 7, F-39): a write whose texts are those of the main file replaces it in
          // place and moves no version. A file which carries no hash (saved before), or which cannot
          // be read or parsed, moves the versions once.
          let carried: string | undefined;
          try { carried = (JSON.parse(await fs.readFile(workspacePath, 'utf-8')) as WorkspaceData).textHash; } catch { carried = undefined; }

          // Write to temporary file
          await fs.writeFile(tmpPath, jsonContent, 'utf-8');

          if (carried !== undefined && carried === data.textHash) {
            await fs.rename(tmpPath, workspacePath);
            return;
          }

          // SPEC-504: the versions move one step back before the main file leaves: `.N-1` becomes
          // `.N`, and the copy `~` becomes `.1`. A rename replaces what is there. A version which
          // is not there yet (ENOENT) is fine; any other failure of a rename fails the write.
          for (let version = WORKSPACE_PREVIOUS_VERSIONS; version >= 1; version--) {
            await fs.rename(this.getVersionPath(workspaceName, version - 1), this.getVersionPath(workspaceName, version)).catch((error: NodeJS.ErrnoException) => {
              if (error.code !== 'ENOENT') throw error;
            });
          }

          // If main file exists, rename it to backup
          try {
            await fs.stat(workspacePath);
            await fs.rename(workspacePath, backupPath);
          } catch {
            // Main file doesn't exist, that's fine
          }

          // Rename temp file to main file
          await fs.rename(tmpPath, workspacePath);
        });
        const release = operation.then(() => undefined, () => undefined);
        this.saveQueues.set(workspaceName, release);
        try {
          await operation;
        } finally {
          if (this.saveQueues.get(workspaceName) === release) {
            this.saveQueues.delete(workspaceName);
          }
        }
      },
      (error) => `Failed to save workspace "${workspaceName}": ${error instanceof Error ? error.message : String(error)}`
    );
  }

  private workspaceDataContentHash(data: WorkspaceData): string {
    const hash = createHash('sha256');
    const buffers = [...data.buffers].sort((a, b) => a.name.localeCompare(b.name));
    for (const buffer of buffers) {
      // SPEC-504: the date of the file (`fileStamp`) is not hashed: a file changed on disk alone
      // is no change of the workspace, and makes no write.
      hash.update(JSON.stringify({
        name: buffer.name,
        filename: buffer.filename,
        content: buffer.content,
        modified: buffer.modified,
        majorMode: buffer.majorMode,
        cursorLine: buffer.cursorLine,
        cursorColumn: buffer.cursorColumn,
        minorModes: buffer.minorModes ?? [],
        lighters: buffer.lighters ?? [],
        fixedLines: buffer.fixedLines ?? 0,
        fixedPrefixColumns: buffer.fixedPrefixColumns ?? 0,
        // SPEC-495: the ranges are part of what a save writes: a change of a range alone is a change.
        faces: buffer.faces ?? [],
        languages: buffer.languages ?? [],
      }));
      hash.update('\n');
    }
    hash.update(JSON.stringify({
      windows: data.windows.map(window => ({
        id: window.id,
        bufferName: window.bufferName,
        cursorLine: window.cursorLine,
        cursorColumn: window.cursorColumn,
        viewportTop: window.viewportTop,
        viewportLeft: window.viewportLeft,
        splitType: window.splitType,
        height: window.height,
        width: window.width,
        row: window.row,
        col: window.col,
        scrollback: window.scrollback,
      })),
      tabs: data.tabs.map(tab => ({
        id: tab.id,
        label: tab.label,
        bufferName: tab.bufferName,
      })),
      cursorState: data.cursorState,
      viewportState: data.viewportState,
      currentBufferName: data.currentBufferName,
      currentFilename: data.currentFilename,
      currentMajorMode: data.currentMajorMode,
      activeMinorModes: data.activeMinorModes ?? [],
      activeMinorModeLighters: data.activeMinorModeLighters ?? [],
    }));
    return hash.digest('hex');
  }

  /**
   * Get file path for a workspace
   */
  private getWorkspacePath(name: string): string {
    return path.join(this.workspaceDir, `${name}.json`);
  }

  /**
   * Get backup file path for a workspace
   */
  private getBackupPath(name: string): string {
    return path.join(this.workspaceDir, `${name}.json~`);
  }

  /**
   * Get the path of a numbered previous version of a workspace (SPEC-504): version 0 is the copy
   * `~`, version k is `<name>.json.k`.
   */
  private getVersionPath(name: string, version: number): string {
    return version === 0
      ? this.getBackupPath(name)
      : path.join(this.workspaceDir, `${name}.json.${version}`);
  }

  /** The numbered versions of a workspace, from `.1` (the newest) to `.N` (the oldest). */
  private versionPaths(name: string): string[] {
    const paths: string[] = [];
    for (let version = 1; version <= WORKSPACE_PREVIOUS_VERSIONS; version++) {
      paths.push(this.getVersionPath(name, version));
    }
    return paths;
  }

  /**
   * List all workspaces from disk
   */
  list(): TaskEither<WorkspaceError, WorkspaceMetadata[]> {
    return TaskEither.tryCatch(
      async () => {
        const fs = await import('fs/promises');

        const entries = await fs.readdir(this.workspaceDir);
        const workspaces: WorkspaceMetadata[] = [];

        for (const entry of entries) {
          // Only process .json files (not backups)
          if (!entry.endsWith('.json') || entry.endsWith('~')) {
            continue;
          }

          const filePath = path.join(this.workspaceDir, entry);
          const stat = await fs.stat(filePath);

          // Skip if too large
          if (stat.size > MAX_WORKSPACE_FILE_SIZE) {
            console.error(`Workspace file ${entry} exceeds maximum size, skipping`);
            continue;
          }

          try {
            const content = await fs.readFile(filePath, 'utf-8');
            const data = JSON.parse(content) as WorkspaceData;

            if (data.metadata && typeof data.metadata === 'object') {
              // SPEC-504 (round 2): the name of the file is the name of the workspace (the start
              // chooses a workspace by what the list gives, and loads it by that name).
              workspaces.push({ ...data.metadata, name: entry.replace(/\.json$/, '') });
            }
          } catch (error) {
            console.error(`Failed to read workspace ${entry}:`, error);
          }
        }

        // Sort by last accessed descending
        workspaces.sort((a, b) =>
          new Date(b.lastAccessed).getTime() - new Date(a.lastAccessed).getTime()
        );

        return workspaces;
      },
      (error) => `Failed to list workspaces: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  /**
   * Load a workspace from disk
   *
   * - Reads the workspace file; when it cannot be read or parsed, the copy `~`, then the numbered
   *   versions (SPEC-504), the first which can be read and parsed
   * - Fills defaults for missing fields (additive schema)
   * - Refuses newer format versions
   */
  load(name: string): TaskEither<WorkspaceError, WorkspaceState> {
    const nameValid = this.validateName(name);
    if (Either.isLeft(nameValid)) {
      return TaskEither.left(nameValid.left);
    }

    const workspacePath = this.getWorkspacePath(name);
    const backupPath = this.getBackupPath(name);

    return this.loadFromFile([workspacePath, backupPath, ...this.versionPaths(name)], name).tap((workspace) => {
      this.loadedWorkspaces.set(name, workspace);
    });
  }

  /**
   * Load a workspace from the first file of `candidates` which can be read and parsed
   */
  private loadFromFile(
    candidates: string[],
    workspaceName: string
  ): TaskEither<WorkspaceError, WorkspaceState> {
    const fsPromise = import('fs/promises');

    return TaskEither.tryCatch(
      async () => {
        const fs = await fsPromise;

        // Try the files in order: the main file first, then the previous versions
        let content: string | undefined;
        let data: WorkspaceData | undefined;
        let loadedFrom: string | undefined;
        let anyRead = false;

        for (const candidate of candidates) {
          let text: string;
          try {
            text = await fs.readFile(candidate, 'utf-8');
          } catch {
            // This file doesn't exist or is unreadable: the next one
            continue;
          }
          anyRead = true;
          try {
            data = JSON.parse(text) as WorkspaceData;
          } catch {
            // This file cannot be parsed: the next one
            continue;
          }
          content = text;
          loadedFrom = candidate;
          break;
        }

        if (content === undefined || data === undefined) {
          throw new Error(anyRead
            ? `Failed to parse workspace file and backup recovery failed`
            : `Workspace "${workspaceName}" not found and no backup available`);
        }

        // Check file size
        if (content.length > MAX_WORKSPACE_FILE_SIZE) {
          throw new Error(`Workspace file exceeds maximum size of ${MAX_WORKSPACE_FILE_SIZE} bytes`);
        }

        // Warn if a previous version was loaded in the place of the main file
        if (loadedFrom !== candidates[0]) {
          console.warn(`Loaded workspace "${workspaceName}" from a previous version (${loadedFrom}) due to the main file being missing or corrupted`);
        }

        // Check format version
        if (data.metadata?.formatVersion === undefined || data.metadata?.formatVersion === null) {
          throw new Error('Workspace file missing format version');
        }

        // SPEC-504 (round 2): the daemon knows a workspace under ONE name, the name of its file.
        // The name written inside the file follows it (it differed for a file renamed on disk but
        // not rewritten: the rule which refuses a workspace the daemon never opened then asked by
        // two names, and the write went to the old name).
        data.metadata = { ...data.metadata, name: workspaceName };

        if (data.metadata.formatVersion > CURRENT_FORMAT_VERSION) {
          throw new Error(
            `Workspace format version ${data.metadata.formatVersion} is newer than current version ${CURRENT_FORMAT_VERSION}. Please upgrade tmax.`
          );
        }

        return data;
      },
      (error) => `Failed to load workspace: ${error instanceof Error ? error.message : String(error)}`
    ).flatMap(this.dataToWorkspace.bind(this));
  }

  /**
   * Convert WorkspaceData to WorkspaceState
   *
   * Reconstructs TextBuffer instances from serialized content
   */
  private dataToWorkspace(data: WorkspaceData): TaskEither<WorkspaceError, WorkspaceState> {
    return TaskEither.tryCatch(
      async () => {
        const { TextBufferImpl } = await import('../core/buffer.ts');

        const fs = await import('fs/promises');
        const restoreWarnings: string[] = [];
        const restoreConflicts: string[] = [];
        // #624: among them, the buffers whose record holds a date of their file.
        const restoreChanged: string[] = [];

        if (data.metadata.projectRoot) {
          try {
            const stat = await fs.stat(data.metadata.projectRoot);
            if (!stat.isDirectory()) {
              restoreWarnings.push(`Workspace project root is not a directory: ${data.metadata.projectRoot}`);
              data.metadata = { ...data.metadata, projectRoot: undefined };
            }
          } catch {
            restoreWarnings.push(`Workspace project root missing: ${data.metadata.projectRoot}`);
            data.metadata = { ...data.metadata, projectRoot: undefined };
          }
        }

        // Reconstruct buffers
        const buffers = new Map<string, TextBuffer>();
        const bufferMetadata = new Map<string, BufferMetadata>();
        const bufferModeStates = new Map<string, BufferModeState>();

        // Handle undefined or empty buffers array
        const buffersList = data.buffers ?? [];

        for (const bufferData of buffersList) {
          // SPEC-504 (#504): the text of the buffer is the text that was saved, always. The text of
          // the file on disk never replaces it (it did for a buffer whose flag `modified` was false,
          // and the autosave of the workspace clears that flag before it writes: the text a person
          // never saved to the file was lost at the next start). The ranges (SPEC-495) were declared
          // for the saved text: they stay with it.
          if (bufferData.filename) {
            const differs = await fileDiffersFromSaved(fs, { ...bufferData, filename: bufferData.filename });
            if (differs) {
              restoreConflicts.push(bufferData.name);
              if (bufferData.fileStamp !== undefined) restoreChanged.push(bufferData.name);
              restoreWarnings.push(
                `Buffer "${bufferData.name}" keeps the text saved in the workspace: its file ${bufferData.filename} on disk is different.`
              );
            }
          }

          const buffer = TextBufferImpl.create(bufferData.content, bufferData.fixedLines ?? 0, bufferData.fixedPrefixColumns ?? 0, rangesOfData(bufferData));
          buffers.set(bufferData.name, buffer);
          bufferMetadata.set(bufferData.name, {
            name: bufferData.name,
            filename: bufferData.filename,
            modified: bufferData.modified,
            majorMode: bufferData.majorMode,
            cursorLine: bufferData.cursorLine,
            cursorColumn: bufferData.cursorColumn
          });
          bufferModeStates.set(bufferData.name, {
            majorMode: bufferData.majorMode,
            minorModes: bufferData.minorModes,
            lighters: bufferData.lighters
          });
        }

        // Ensure *scratch* exists (for old workspaces)
        if (!buffers.has('*scratch*')) {
          const scratchBuffer = TextBufferImpl.create('');
          buffers.set('*scratch*', scratchBuffer);
          bufferMetadata.set('*scratch*', {
            name: '*scratch*',
            modified: false,
            cursorLine: 0,
            cursorColumn: 0
          });
          bufferModeStates.set('*scratch*', {});
        }

        // C4: reconstruct windows with buffer references
        const windows: Window[] = [];
        for (const winData of data.windows ?? []) {
          // #264: a window may reference a buffer absent from the persisted
          // list — serializeWorkspace deliberately excludes *Messages*
          // (regenerated from the log by reconcileWorkspace). Create the
          // named buffer so the binding survives the round-trip; fall back
          // to *scratch* only when the reference has no name at all.
          let resolvedName: string;
          if (winData.bufferName && buffers.has(winData.bufferName)) {
            resolvedName = winData.bufferName;
          } else if (winData.bufferName) {
            buffers.set(winData.bufferName, TextBufferImpl.create(''));
            bufferMetadata.set(winData.bufferName, {
              name: winData.bufferName,
              modified: false,
              cursorLine: 0,
              cursorColumn: 0,
            });
            bufferModeStates.set(winData.bufferName, {});
            restoreWarnings.push(
              `window "${winData.id}" references buffer "${winData.bufferName}" missing from workspace data; restored as an empty buffer`,
            );
            resolvedName = winData.bufferName;
          } else {
            resolvedName = '*scratch*';
          }
          const buffer = buffers.get(resolvedName)!;
          const window: Window = {
            id: winData.id,
            buffer,
            bufferName: resolvedName,
            cursorLine: winData.cursorLine,
            cursorColumn: winData.cursorColumn,
            viewportTop: winData.viewportTop,
            viewportLeft: winData.viewportLeft ?? 0,
            ...(winData.splitType ? { splitType: winData.splitType } : {}),
            ...(winData.height !== undefined ? { height: winData.height } : {}),
            ...(winData.width !== undefined ? { width: winData.width } : {}),
            ...(winData.row !== undefined ? { row: winData.row } : {}),
            ...(winData.col !== undefined ? { col: winData.col } : {}),
            ...(winData.scrollback ? { scrollback: winData.scrollback } : {}),
          };
          windows.push(window);
        }

        // Reconstruct tabs (missing referenced buffers are re-created —
        // same #264 rule as windows: keep the binding, warn observably)
        const tabs: import('./types.ts').Tab[] = [];
        for (const tabData of data.tabs ?? []) {
          let resolvedName: string;
          if (tabData.bufferName && buffers.has(tabData.bufferName)) {
            resolvedName = tabData.bufferName;
          } else if (tabData.bufferName) {
            buffers.set(tabData.bufferName, TextBufferImpl.create(''));
            bufferMetadata.set(tabData.bufferName, {
              name: tabData.bufferName,
              modified: false,
              cursorLine: 0,
              cursorColumn: 0,
            });
            bufferModeStates.set(tabData.bufferName, {});
            restoreWarnings.push(
              `tab "${tabData.id}" references buffer "${tabData.bufferName}" missing from workspace data; restored as an empty buffer`,
            );
            resolvedName = tabData.bufferName;
          } else {
            resolvedName = '*scratch*';
          }
          const buffer = buffers.get(resolvedName)!;
          tabs.push({
            id: tabData.id,
            label: tabData.label,
            buffer,
            bufferName: resolvedName,
          });
        }

        // Reconstruct workspace state
        const workspace: WorkspaceState = {
          metadata: data.metadata,
          buffers,
          bufferMetadata,
          bufferModeStates,
          windows,
          // #260: the split tree round-trips (pruned of windows that no
          // longer resolve — applyWorkspace's flat fallback covers absence).
          windowLayout: data.layout,
          tabs,
          cursorState: data.cursorState || { line: 0, column: 0 },
          viewportState: data.viewportState || { top: 0 },
          currentBufferName: data.currentBufferName || '*scratch*',
          currentFilename: data.currentFilename,
          currentMajorMode: data.currentMajorMode,
          activeMinorModes: data.activeMinorModes,
          activeMinorModeLighters: data.activeMinorModeLighters,
          restoreWarnings,
          restoreConflicts,
          restoreChanged,
        };

        return workspace;
      },
      (error) => `Failed to reconstruct workspace: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  /**
   * Save a workspace to disk with atomic write
   *
   * Process per RFC-014:
   * 1. Serialize to JSON
   * 2. Write to .json.tmp
   * 3. Rename existing .json to .json~
   * 4. Rename .tmp to .json
   */
  save(workspace: WorkspaceState): TaskEither<WorkspaceError, void> {
    // C5: update lastAccessed before serialization
    workspace.metadata.lastAccessed = new Date().toISOString();
    return this.saveInternal(workspace);
  }

  saveWithContentHash(
    workspace: WorkspaceState,
    options: { lastHash?: string; force?: boolean } = {}
  ): TaskEither<WorkspaceError, WorkspaceSaveResult> {
    workspace.metadata.lastAccessed = new Date().toISOString();
    return this.workspaceToData(workspace).flatMap((data) => {
      const contentHash = this.workspaceDataContentHash(data);
      if (!options.force && options.lastHash === contentHash) {
        return TaskEither.right<WorkspaceSaveResult, WorkspaceError>({ contentHash, saved: false });
      }
      // SPEC-504 (round 6, F-36): the files are read only now, between a hash which differs and
      // the write. The data above was built without touching them: a passage of the timer or of
      // the debounce which writes nothing reads no file of any buffer.
      return this.withFileStamps(workspace.metadata.name, data)
        .flatMap((stamped) => this.writeWorkspaceData(workspace.metadata.name, stamped))
        .map((): WorkspaceSaveResult => ({ contentHash, saved: true }));
    });
  }

  /**
   * Put the date of its file on each buffer of `data` which has one (SPEC-504, #504): the date of
   * the last save which matched.
   *
   * - The text of the buffer is the text of its file: the date is taken now.
   * - Otherwise the date is CARRIED from the file of the workspace about to be replaced — which is
   *   read and parsed once, whatever the number of buffers which carry — by the name of the buffer,
   *   or by its filename when the buffer was renamed since (a rename keeps its file). By the file ONLY
   *   for a rename (round 11, F-56): the entry of that file whose name is no more the name of a buffer
   *   of that file, when there is ONE such entry and ONE buffer of that file without an entry. A second
   *   buffer of a file, which no save matched, carries no date; two buffers of one file renamed at once
   *   carry none (which entry was which cannot be known).
   * - A file which cannot be read at the save keeps the date it had. The field is absent only when
   *   there was none: no earlier save matched, or the workspace was saved before this piece.
   *
   * Runs only when a write goes to the disk: the dates are not part of the content hash.
   *
   * @param workspaceName - The name of the workspace whose file is about to be replaced
   * @param data - The data to write, as `workspaceToData` built it (no date on any buffer)
   * @returns The same data, each buffer with a file carrying its date
   */
  private withFileStamps(workspaceName: string, data: WorkspaceData): TaskEither<WorkspaceError, WorkspaceData> {
    return TaskEither.tryCatch(
      async () => {
        const files = this.bufferFiles ?? (await import('fs/promises'));
        let previous: WorkspaceData['buffers'] | undefined;
        for (const buffer of data.buffers) {
          if (buffer.filename === undefined) continue;
          const file = expandHomePath(buffer.filename); // read under the name the editor reads it by (round 8, F-44)
          const now = await stampOfFile(files, file);
          let textOnDisk: string | undefined;
          // The text is read only when the file has a date (round 9, F-50): a file which is not a regular
          // one, not there or not readable is not opened at all — a folder answered nothing by accident,
          // and a pipe would wait for a writer. Such a file carries its date, by the road below.
          try { textOnDisk = now === undefined ? undefined : textOfFileBytes(await files.readFile(file)) ?? ''; } catch { textOnDisk = undefined; }
          if (textOnDisk !== undefined && textOnDisk === buffer.content) {
            if (now !== undefined) buffer.fileStamp = now;
            continue;
          }
          if (previous === undefined) {
            try {
              previous = (JSON.parse(await files.readFile(this.getWorkspacePath(workspaceName), 'utf-8')) as WorkspaceData).buffers;
            } catch { previous = []; }
          }
          const before = entryOfTheBuffer(previous, data.buffers, buffer);
          if (before?.fileStamp !== undefined) buffer.fileStamp = before.fileStamp;
        }
        return data;
      },
      (error) => `Failed to date the files of the workspace "${workspaceName}": ${error instanceof Error ? error.message : String(error)}`
    );
  }

  /**
   * Convert WorkspaceState to WorkspaceData for serialization
   */
  private workspaceToData(workspace: WorkspaceState): TaskEither<WorkspaceError, WorkspaceData> {
    return TaskEither.tryCatch(
      async () => {
        const buffers: WorkspaceData['buffers'] = [];

        for (const [name, buffer] of workspace.buffers.entries()) {
          const meta = workspace.bufferMetadata.get(name);
          const modeState = workspace.bufferModeStates.get(name);
          const filename = meta?.filename;
          // #805: a *scratch* that has no file is not written ("follow the emacs model", the word of the
          // user); the restore makes the buffer again — the invariant that a buffer named *scratch*
          // exists stays with the core. One with a file is written like any file buffer.
          if (!isWrittenToWorkspace(name, filename)) continue;

          const contentResult = buffer.getContent();
          if (Either.isLeft(contentResult)) {
            throw new Error(`Failed to get buffer content for ${name}: ${contentResult.left}`);
          }

          // SPEC-504 (round 6, F-36): no file is read here. The date of the file of a buffer
          // (`fileStamp`) is put on by `withFileStamps`, only when a write goes to the disk: the
          // dates are not part of the content hash, and this conversion runs at every passage of
          // the timer and of the debounce, with nothing changed.
          buffers.push({
            name,
            filename,
            content: contentResult.right,
            modified: meta?.modified ?? false,
            // SPEC-496 (#496): the major mode travels as the minor modes do — read in the states of the modes, where the export of the editor writes it; else in the metadata, as before.
            majorMode: majorModeToData(modeState, meta),
            cursorLine: meta?.cursorLine ?? 0,
            cursorColumn: meta?.cursorColumn ?? 0,
            minorModes: modeState?.minorModes,
            lighters: modeState?.lighters,
            // #393: the fixed lines and the fixed prefix go with the text.
            fixedLines: buffer.getFixedLines(),
            // #393: and the prefix of the line after them.
            fixedPrefixColumns: buffer.fixedPrefix?.columns ?? 0,
            // SPEC-495: the ranges go with the text; no field when the buffer has none.
            ...rangesToData(buffer),
          });
        }

        // C4: serialize windows with proper buffer name resolution
        const windows: WorkspaceData['windows'] = workspace.windows.map(win => {
          // R3-2: use cached bufferName when available (identity check fails after mutations)
          let winBufferName = win.bufferName ?? "";
          if (!winBufferName && win.buffer) {
            for (const [name, buf] of workspace.buffers.entries()) {
              if (buf === win.buffer) { winBufferName = name; break; }
            }
          }
          return {
            id: win.id,
            bufferName: winBufferName,
            cursorLine: win.cursorLine,
            cursorColumn: win.cursorColumn,
            viewportTop: win.viewportTop,
            viewportLeft: win.viewportLeft,
            splitType: win.splitType,
            height: win.height,
            width: win.width,
            row: win.row,
            col: win.col,
            scrollback: win.scrollback ? {
              capacity: win.scrollback.capacity,
              lines: win.scrollback.lines,
              size: win.scrollback.size,
              head: win.scrollback.head,
              tail: win.scrollback.tail,
              viewportOffset: win.scrollback.viewportOffset
            } : undefined
          };
        });

        const tabs: WorkspaceData['tabs'] = workspace.tabs.map(tab => {
          let tabBufferName = tab.bufferName ?? "";
          if (!tabBufferName && tab.buffer) {
            for (const [name, buf] of workspace.buffers.entries()) {
              if (buf === tab.buffer) { tabBufferName = name; break; }
            }
          }
          return { id: tab.id, label: tab.label, bufferName: tabBufferName };
        });

        const data: WorkspaceData = {
          metadata: workspace.metadata,
          buffers,
          windows,
          // #260: the split tree persists (mixed-axis layouts survive).
          layout: workspace.windowLayout,
          tabs,
          cursorState: workspace.cursorState,
          viewportState: workspace.viewportState,
          currentBufferName: workspace.currentBufferName,
          currentFilename: workspace.currentFilename,
          currentMajorMode: workspace.currentMajorMode,
          activeMinorModes: workspace.activeMinorModes,
          activeMinorModeLighters: workspace.activeMinorModeLighters
        };

        return data;
      },
      (error) => `Failed to serialize workspace: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  /**
   * Delete a workspace from disk
   *
   * Removes both .json and .json~ files
   */
  delete(name: string): TaskEither<WorkspaceError, void> {
    const nameValid = this.validateName(name);
    if (Either.isLeft(nameValid)) {
      return TaskEither.left(nameValid.left);
    }

    return TaskEither.tryCatch(
      async () => {
        const fs = await import('fs/promises');

        const workspacePath = this.getWorkspacePath(name);
        const backupPath = this.getBackupPath(name);

        // Remove main file if it exists
        try {
          await fs.unlink(workspacePath);
        } catch {
          // File doesn't exist, that's fine
        }

        // Remove backup if it exists
        try {
          await fs.unlink(backupPath);
        } catch {
          // Backup doesn't exist, that's fine
        }

        // SPEC-504: remove the numbered previous versions too
        for (const versionPath of this.versionPaths(name)) {
          try {
            await fs.unlink(versionPath);
          } catch {
            // This version doesn't exist, that's fine
          }
        }

        // Remove from loaded cache
        this.loadedWorkspaces.delete(name);
      },
      (error) => `Failed to delete workspace "${name}": ${error instanceof Error ? error.message : String(error)}`
    );
  }

  /**
   * Rename a workspace
   *
   * Validates new name and renames the file, the backup `~` and the numbered previous versions
   */
  rename(oldName: string, newName: string): TaskEither<WorkspaceError, void> {
    const oldValid = this.validateName(oldName);
    if (Either.isLeft(oldValid)) {
      return TaskEither.left(oldValid.left);
    }

    const newValid = this.validateName(newName);
    if (Either.isLeft(newValid)) {
      return TaskEither.left(newValid.left);
    }

    if (oldName === newName) {
      return TaskEither.right(undefined);
    }

    return this.exists(newName).flatMap((newExists) => {
      if (newExists) {
        return TaskEither.left(`Workspace "${newName}" already exists`);
      }

      return this.exists(oldName).flatMap((oldExists) => {
        if (!oldExists && !this.loadedWorkspaces.has(oldName)) {
          return TaskEither.left(`Workspace "${oldName}" does not exist`);
        }

      return TaskEither.tryCatch(
        async () => {
          const fs = await import('fs/promises');

          const oldPath = this.getWorkspacePath(oldName);
          const newPath = this.getWorkspacePath(newName);
          const oldBackup = this.getBackupPath(oldName);
          const newBackup = this.getBackupPath(newName);

          // Rename main file (tolerate missing file for in-memory-only workspaces)
          try {
            await fs.rename(oldPath, newPath);
          } catch {
            // File doesn't exist on disk (in-memory-only workspace), that's fine
          }

          // Rename backup if it exists
          try {
            await fs.rename(oldBackup, newBackup);
          } catch {
            // Backup doesn't exist, that's fine
          }

          // SPEC-504: rename the numbered previous versions
          for (let version = 1; version <= WORKSPACE_PREVIOUS_VERSIONS; version++) {
            try {
              await fs.rename(this.getVersionPath(oldName, version), this.getVersionPath(newName, version));
            } catch {
              // This version doesn't exist, that's fine
            }
          }

          // Update loaded workspace metadata if cached
          const loaded = this.loadedWorkspaces.get(oldName);
          if (loaded) {
            loaded.metadata.name = newName;
            this.loadedWorkspaces.delete(oldName);
            this.loadedWorkspaces.set(newName, loaded);
          }
        },
        (error) => `Failed to rename workspace from "${oldName}" to "${newName}": ${error instanceof Error ? error.message : String(error)}`
      );
      }); // close exists(oldName).flatMap
    });
  }

  /**
   * Get a workspace from cache if loaded
   */
  getLoaded(name: string): Either<WorkspaceError, WorkspaceState> {
    const nameValid = this.validateName(name);
    if (Either.isLeft(nameValid)) {
      return nameValid;
    }

    const workspace = this.loadedWorkspaces.get(name);
    if (!workspace) {
      return Either.left(`Workspace "${name}" is not loaded`);
    }

    return Either.right(workspace);
  }

  /**
   * Check if a workspace is currently loaded in memory
   */
  isLoaded(name: string): boolean {
    return this.loadedWorkspaces.has(name);
  }

  /**
   * Unload a workspace from memory (does not delete from disk)
   */
  unload(name: string): Either<WorkspaceError, void> {
    const nameValid = this.validateName(name);
    if (Either.isLeft(nameValid)) {
      return nameValid;
    }

    if (!this.loadedWorkspaces.delete(name)) {
      return Either.left(`Workspace "${name}" is not loaded`);
    }

    return Either.right(undefined);
  }

  /**
   * Get all currently loaded workspace names
   */
  getLoadedNames(): string[] {
    return Array.from(this.loadedWorkspaces.keys());
  }
}
