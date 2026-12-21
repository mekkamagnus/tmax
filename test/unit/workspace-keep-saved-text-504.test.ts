import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync, promises as fsPromises } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { TextBufferImpl } from "../../src/core/buffer.ts";
import { facesOf, type FaceRange } from "../../src/core/contracts/buffer.ts";
import type { WorkspaceState } from "../../src/core/contracts/workspace.ts";
import { Either } from "../../src/utils/task-either.ts";
import { WorkspaceManager, type BufferFileCalls } from "../../src/core/workspace.ts";
import { CLEAN_SESSION_SENTENCE, TmaxServer, NO_WORKSPACE_SENTENCE, toldSentenceOf } from "../../src/server/server.ts";
/** The words of the sentence of a session saved in no workspace (the server holds the whole line). */
const NO_WORKSPACE_WORDS = "saved in no workspace";
import { Editor } from "../../src/editor/editor.ts";
import { TerminalIOImpl } from "../../src/core/terminal.ts";
import { FileSystemImpl } from "../../src/core/filesystem.ts";

// SPEC-504 (#504): the text a saved workspace holds is the text the editor gets back, and a daemon
// which nobody sees writes none of it. The TABLE of the piece: the manager of the workspaces and the
// server of a daemon, in this process. Every row has a REAL private home folder and a private temp
// folder (the `.gitconfig` of the account copied in), and the helper proves that the file the manager
// wrote is under that home before the row judges anything.

const ACCOUNT_HOME = process.env.HOME;
/** Read once: a row points TMPDIR at its own folder and removes it at its end, so `tmpdir()` read later would be gone. */
const SYSTEM_TMP = tmpdir();
const SETTINGS = ["HOME", "TMPDIR", "TMAX_WORKSPACE_DIR", "TMAX_WORKSPACE_AUTOSAVE_MS", "TMAX_WORKSPACE_DEBOUNCE_MS"] as const;
type Setting = (typeof SETTINGS)[number];
const BEFORE: Partial<Record<Setting, string | undefined>> = {};
for (const key of SETTINGS) BEFORE[key] = process.env[key];

beforeAll(() => { process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647"; });
afterAll(() => {
  for (const key of SETTINGS) {
    if (BEFORE[key] === undefined) delete process.env[key];
    else process.env[key] = BEFORE[key];
  }
});

/** The sentence a buffer is told by (C-2, C-4). */
const toldLine = (name: string, filename: string): string =>
  `Buffer "${name}" keeps the text saved in the workspace: its file ${filename} on disk is different.`;

/** A private home and a private temp folder for one row; HOME and TMPDIR point at them until `release`. */
const privatePlaces = (): { home: string; tmp: string; release: () => void } => {
  const home = mkdtempSync(join(SYSTEM_TMP, "b4h-"));
  const tmp = mkdtempSync(join(SYSTEM_TMP, "b4t-"));
  const gitconfig = join(ACCOUNT_HOME ?? "/", ".gitconfig");
  if (existsSync(gitconfig)) copyFileSync(gitconfig, join(home, ".gitconfig"));
  process.env.HOME = home;
  process.env.TMPDIR = tmp;
  delete process.env.TMAX_WORKSPACE_DIR;
  return {
    home,
    tmp,
    release: (): void => {
      rmSync(home, { recursive: true, force: true });
      rmSync(tmp, { recursive: true, force: true });
    },
  };
};

// `typed` (round 6): the text the buffer is given after a first save which matched its file.
// `diskBytes` (round 7): the bytes of the file, when they are not a text.
// `asSpelled` (round 8): the file of the buffer, spelled otherwise than by its name under the home: `~/a.txt`;
// `{home}`, the home itself (a folder: the listing of dired carries its absolute path).
interface SavedBuffer { name: string; disk?: string; diskBytes?: Uint8Array; asSpelled?: string; content: string; modified?: boolean; face?: FaceRange; typed?: string }

interface Seeded { home: string; tmp: string; dir: string; file: string; release: () => void }

/**
 * A saved workspace as this piece finds one: `default`, with the buffers given, each file written
 * under the home, saved by the manager. `oldShape` takes the dates of the files out of the file
 * afterwards: the shape of a workspace saved before this piece (C-4). `namedByPath` names each buffer
 * by the path of its file, as a daemon names it (round 6).
 */
const seed = async (buffers: SavedBuffer[], oldShape = false, namedByPath = false): Promise<Seeded> => {
  const p = privatePlaces();
  const manager = new WorkspaceManager();
  const dir = join(p.home, ".config/tmax/workspaces");
  const created = await manager.create("default").run();
  if (Either.isLeft(created)) throw new Error(created.left);
  const workspace = created.right;
  for (const b of buffers) {
    const filename = b.asSpelled?.replace("{home}", p.home) ?? (b.disk === undefined ? undefined : join(p.home, b.name));
    // The file on disk: under the home, named like the buffer, or where a ~ leads.
    const onDisk = b.asSpelled?.startsWith("~") ? `${p.home}${b.asSpelled.slice(1)}` : join(p.home, b.name);
    if (b.disk !== undefined) writeFileSync(onDisk, b.diskBytes ?? b.disk);
    const key = namedByPath ? filename : b.name;
    if (key === undefined) throw new Error(`the buffer ${b.name} has no file to be named by`);
    workspace.buffers.set(key, TextBufferImpl.create(b.content, 0, 0, b.face ? [b.face] : []));
    workspace.bufferMetadata.set(key, { name: key, filename, modified: b.modified ?? false, cursorLine: 0, cursorColumn: 0 });
    workspace.bufferModeStates.set(key, {});
  }
  const saved = await manager.save(workspace).run();
  if (Either.isLeft(saved)) throw new Error(saved.left);
  const file = join(dir, "default.json");
  if (!file.startsWith(p.home) || !existsSync(file)) throw new Error("the setup did not write the workspace under the private home");
  if (oldShape) {
    const data = JSON.parse(readFileSync(file, "utf8")) as { buffers: Array<{ fileStamp?: unknown }> };
    for (const b of data.buffers) delete b.fileStamp;
    writeFileSync(file, JSON.stringify(data, null, 2));
  }
  return { home: p.home, tmp: p.tmp, dir, file, release: p.release };
};

const load = async (home: string): Promise<WorkspaceState> => {
  process.env.HOME = home;
  const loaded = await new WorkspaceManager().load("default").run();
  if (Either.isLeft(loaded)) throw new Error(loaded.left);
  return loaded.right;
};

const textOf = (workspace: WorkspaceState, name: string): string => {
  const content = workspace.buffers.get(name)?.getContent();
  return content !== undefined && Either.isRight(content) ? content.right : "NO BUFFER";
};

type Stamp = { size: number; mtimeMs: number; ino: number };
const stampIn = (file: string, name: string): Stamp | undefined =>
  (JSON.parse(readFileSync(file, "utf8")) as { buffers: Array<{ name: string; fileStamp?: Stamp }> })
    .buffers.find((b) => b.name === name)?.fileStamp;

/** The file with another text and then its own again, until its date of modification has moved. */
const retouch = async (file: string, content: string): Promise<void> => {
  const first = statSync(file).mtimeMs;
  for (let tries = 0; tries < 200; tries++) {
    await new Promise((resolve) => setTimeout(resolve, 5));
    writeFileSync(file, `${content}retouched\n`);
    writeFileSync(file, content);
    if (statSync(file).mtimeMs !== first) return;
  }
  throw new Error("the date of modification of the file did not move in one second");
};

const bytesOf = (dir: string): Record<string, string> =>
  Object.fromEntries(readdirSync(dir).sort().map((name) => [name, readFileSync(join(dir, name), "utf8")]));
/** The previous versions of the workspaces of a folder: the copies `~` and the numbered ones. */
const versionsOf = (dir: string): Record<string, string> =>
  Object.fromEntries(readdirSync(dir).filter((name) => /(~|\.\d+)$/.test(name)).sort().map((name) => [name, readFileSync(join(dir, name), "utf8")]));
/** The date of last access written in a file of a workspace: it changes at each write, whatever the texts. */
const lastAccessedOf = (file: string): string => (JSON.parse(readFileSync(file, "utf8")) as { metadata: { lastAccessed: string } }).metadata.lastAccessed;
const contentOf = (text: string, name: string): string | undefined =>
  (JSON.parse(text) as { buffers: Array<{ name: string; content: string }> }).buffers.find((b) => b.name === name)?.content;

// ── C-1 to C-6: the manager ─────────────────────────────────────────────────

describe("SPEC-504 C-1 to C-6: a load keeps the text that was saved", () => {
  test("C-1 the text of every buffer is the text that was saved when its file did not change since the save: a buffer marked unmodified with a text not in its file, one marked modified, one equal to its file; the range of the first stays", async () => {
    const face: FaceRange = { start: { line: 0, column: 0 }, end: { line: 0, column: 4 }, face: "keyword" };
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false, face },
      { name: "b.txt", disk: "DISK B\n", content: "SAVED ONLY IN THE WORKSPACE B\n", modified: true },
      { name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false },
    ]);
    try {
      const loaded = await load(p.home);
      expect([textOf(loaded, "a.txt"), textOf(loaded, "b.txt"), textOf(loaded, "c.txt")])
        .toEqual(["SAVED ONLY IN THE WORKSPACE A\n", "SAVED ONLY IN THE WORKSPACE B\n", "SAME C\n"]);
      expect(facesOf(loaded.buffers.get("a.txt")!)).toEqual([face]);
      // The files of a.txt and b.txt never held their saved texts and the seed's save is the first
      // (no date of an earlier save which matched to carry): the load reads the files and TELLS
      // (Q-7, "Keep saved text"). c.txt matches: silent.
      expect(loaded.restoreConflicts ?? []).toEqual(["a.txt", "b.txt"]);
      expect(loaded.restoreWarnings?.length).toBe(2);
    } finally { p.release(); }
  });

  test("C-2 a file that changed since the save and does not hold the saved text: the buffer keeps its saved text, its name is in restoreConflicts and ONE line names the buffer and its file (a buffer marked unmodified, and one marked modified)", async () => {
    for (const modified of [false, true]) {
      const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified }]);
      try {
        writeFileSync(join(p.home, "a.txt"), "CHANGED ON DISK, AND LONGER\n");
        const loaded = await load(p.home);
        expect(textOf(loaded, "a.txt")).toBe("SAVED ONLY IN THE WORKSPACE A\n");
        expect(loaded.restoreConflicts).toEqual(["a.txt"]);
        expect(loaded.restoreWarnings).toEqual([toldLine("a.txt", join(p.home, "a.txt"))]);
      } finally { p.release(); }
    }
  });

  test("C-3 a file that changed since the save and holds the saved text says nothing (a buffer marked modified, and one marked unmodified)", async () => {
    for (const modified of [true, false]) {
      const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "DISK A\n", modified }]);
      try {
        await retouch(join(p.home, "a.txt"), "DISK A\n");
        const loaded = await load(p.home);
        expect(textOf(loaded, "a.txt")).toBe("DISK A\n");
        expect([loaded.restoreConflicts ?? [], loaded.restoreWarnings ?? []]).toEqual([[], []]);
      } finally { p.release(); }
    }
  });

  test("C-4 a workspace saved before this piece (no date for its files): the saved text is kept; a line when the file differs, none when it is the same", async () => {
    const differs = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }], true);
    try {
      expect(stampIn(differs.file, "a.txt")).toBeUndefined();
      const loaded = await load(differs.home);
      expect(textOf(loaded, "a.txt")).toBe("SAVED ONLY IN THE WORKSPACE A\n");
      expect(loaded.restoreConflicts).toEqual(["a.txt"]);
      expect(loaded.restoreWarnings).toEqual([toldLine("a.txt", join(differs.home, "a.txt"))]);
    } finally { differs.release(); }
    const same = await seed([{ name: "a.txt", disk: "DISK A\n", content: "DISK A\n", modified: false }], true);
    try {
      const loaded = await load(same.home);
      expect([textOf(loaded, "a.txt"), loaded.restoreConflicts ?? [], loaded.restoreWarnings ?? []]).toEqual(["DISK A\n", [], []]);
    } finally { same.release(); }
  });

  test("C-5 a file that cannot be read at the load (gone; a folder in its place; no right to read it): the saved text is kept and nothing is said", async () => {
    const gone = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    try {
      rmSync(join(gone.home, "a.txt"));
      const loaded = await load(gone.home);
      expect([textOf(loaded, "a.txt"), loaded.restoreConflicts ?? [], loaded.restoreWarnings ?? []]).toEqual(["SAVED ONLY IN THE WORKSPACE A\n", [], []]);
    } finally { gone.release(); }
    const folder = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    try {
      rmSync(join(folder.home, "a.txt"));
      mkdirSync(join(folder.home, "a.txt"));
      const loaded = await load(folder.home);
      expect([textOf(loaded, "a.txt"), loaded.restoreConflicts ?? [], loaded.restoreWarnings ?? []]).toEqual(["SAVED ONLY IN THE WORKSPACE A\n", [], []]);
    } finally { folder.release(); }
    // The third case the criterion names: a file which is there and cannot be read (not under root).
    if (process.getuid?.() !== 0) {
      const locked = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
      try {
        chmodSync(join(locked.home, "a.txt"), 0o000);
        const loaded = await load(locked.home);
        expect([textOf(loaded, "a.txt"), loaded.restoreConflicts ?? [], loaded.restoreWarnings ?? []]).toEqual(["SAVED ONLY IN THE WORKSPACE A\n", [], []]);
        chmodSync(join(locked.home, "a.txt"), 0o600);
      } finally { locked.release(); }
    }
  });

  test("C-6 a save writes the date of the file of a buffer whose text is the text of its file (size, mtimeMs, ino); a buffer whose text differs keeps the date of its last save which matched — none here, no earlier save matched — as does a file which cannot be read (gone; a folder in its place; no right to read it); the date is not part of the content hash: a file changed on disk alone makes no write", async () => {
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
      { name: "gone.txt", disk: "GONE\n", content: "TEXT OF A FILE THAT IS GONE\n", modified: false },
      { name: "folder.txt", disk: "FOLDER\n", content: "TEXT OF A BUFFER WHOSE FILE BECAME A FOLDER\n", modified: false },
      { name: "locked.txt", disk: "LOCKED\n", content: "TEXT OF A BUFFER WHOSE FILE CANNOT BE READ\n", modified: false },
      // One buffer whose text matches its file, for the date which a matching save takes.
      { name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false },
    ]);
    try {
      // Root reads every file: the case of the right is one only for another account.
      const isRoot = process.getuid?.() === 0;
      if (isRoot) console.warn("C-6: run as root, the file without the right to read is readable: that case is not judged here");
      rmSync(join(p.home, "gone.txt"));
      rmSync(join(p.home, "folder.txt"));
      mkdirSync(join(p.home, "folder.txt"));
      chmodSync(join(p.home, "locked.txt"), 0o000);
      const manager = new WorkspaceManager();
      const workspace = await load(p.home);
      const first = await manager.saveWithContentHash(workspace, { force: true }).run();
      if (Either.isLeft(first)) throw new Error(first.left);
      // The text of c.txt matches its file: its date is taken. The texts of a.txt and b.txt do not
      // match and no earlier save matched: their date is carried from no file — absent.
      const stat = statSync(join(p.home, "c.txt"));
      expect(stampIn(p.file, "c.txt")).toEqual({ size: stat.size, mtimeMs: stat.mtimeMs, ino: stat.ino });
      expect(stampIn(p.file, "a.txt")).toBeUndefined();
      expect([stampIn(p.file, "gone.txt"), stampIn(p.file, "folder.txt")]).toEqual([undefined, undefined]);
      // `stat` answers for a file without the right to read: the date is written only when the file can be opened.
      expect(stampIn(p.file, "locked.txt") === undefined).toBe(!isRoot);
      chmodSync(join(p.home, "locked.txt"), 0o600);
      writeFileSync(join(p.home, "c.txt"), "CHANGED ON DISK\n");
      const before = bytesOf(p.dir);
      const again = await manager.saveWithContentHash(await load(p.home), { lastHash: first.right.contentHash }).run();
      if (Either.isLeft(again)) throw new Error(again.left);
      expect([again.right.saved, bytesOf(p.dir)]).toEqual([false, before]);
    } finally { p.release(); }
  });
});

// ── C-11, C-12: the versions ────────────────────────────────────────────────

const N = 5;

/** The writes `first` to `last` of the workspace `default`: write k holds `version k` in notes.txt (the vehicle of the texts; *scratch* is not written any more, #805). Write 1 creates the workspace. */
const writeVersions = async (manager: WorkspaceManager, last: number, first: number = 1): Promise<void> => {
  for (let k = first; k <= last; k++) {
    const workspace = k === 1
      ? (await manager.create("default").run())
      : (await manager.load("default").run());
    if (Either.isLeft(workspace)) throw new Error(workspace.left);
    workspace.right.buffers.set("notes.txt", TextBufferImpl.create(`version ${k}\n`));
    const saved = await manager.save(workspace.right).run();
    if (Either.isLeft(saved)) throw new Error(saved.left);
  }
};

describe("SPEC-504 C-11, C-12: the previous versions of a workspace", () => {
  test("C-11 after N + 2 writes from nothing each of the N + 1 previous versions holds the text of its own write (`~` the last, `.1` the one before, up to `.N`); one write more drops the oldest", async () => {
    const p = privatePlaces();
    try {
      const manager = new WorkspaceManager();
      await writeVersions(manager, N + 2);
      const dir = join(p.home, ".config/tmax/workspaces");
      const names = readdirSync(dir).sort();
      expect(names).toEqual(["default.json", "default.json.1", "default.json.2", "default.json.3", "default.json.4", "default.json.5", "default.json~"]);
      const textAt = (name: string): string | undefined => contentOf(readFileSync(join(dir, name), "utf8"), "notes.txt");
      expect(textAt("default.json")).toBe(`version ${N + 2}\n`);
      expect(textAt("default.json~")).toBe(`version ${N + 1}\n`);
      const older = [1, 2, 3, 4, 5].map((k) => textAt(`default.json.${k}`));
      expect(older).toEqual(["version 5\n", "version 4\n", "version 3\n", "version 2\n", "version 1\n"]);
      await writeVersions(manager, N + 3, N + 3);
      const after = readdirSync(dir).sort().map((name) => contentOf(readFileSync(join(dir, name), "utf8"), "notes.txt"));
      // The order of `readdirSync` sorted: `default.json`, then `.1` to `.5`, then `default.json~`.
      expect(after).toEqual([`version ${N + 3}\n`, "version 6\n", "version 5\n", "version 4\n", "version 3\n", "version 2\n", `version ${N + 2}\n`]);
    } finally { p.release(); }
  });

  test("C-12 list counts no version, and rename renames the file, `~` and the versions", async () => {
    const p = privatePlaces();
    try {
      const manager = new WorkspaceManager();
      await writeVersions(manager, N + 2);
      const dir = join(p.home, ".config/tmax/workspaces");
      const listed = await manager.list().run();
      if (Either.isLeft(listed)) throw new Error(listed.left);
      expect(listed.right.map((m) => m.name)).toEqual(["default"]);
      const renamed = await manager.rename("default", "renamed").run();
      if (Either.isLeft(renamed)) throw new Error(renamed.left);
      expect(readdirSync(dir).sort()).toEqual(["renamed.json", "renamed.json.1", "renamed.json.2", "renamed.json.3", "renamed.json.4", "renamed.json.5", "renamed.json~"]);
      const loaded = await manager.load("renamed").run();
      if (Either.isLeft(loaded)) throw new Error(loaded.left);
      expect(textOf(loaded.right, "notes.txt")).toBe(`version ${N + 2}\n`);
    } finally { p.release(); }
  });

  test("C-12 load falls back to the versions in order (`~`, then `.1`, then `.2`) when the file before cannot be read (gone) or parsed; delete removes the file, `~` and the versions", async () => {
    const p = privatePlaces();
    try {
      const manager = new WorkspaceManager();
      await writeVersions(manager, N + 2);
      const dir = join(p.home, ".config/tmax/workspaces");
      process.env.HOME = p.home;
      expect(await loadText()).toBe(`version ${N + 2}\n`);
      // The main file is GONE: the copy `~` is read.
      rmSync(join(dir, "default.json"));
      expect(await loadText()).toBe(`version ${N + 1}\n`);
      // A file which cannot be parsed counts as one which cannot be read: the next version is read.
      writeFileSync(join(dir, "default.json"), "{ not json");
      expect(await loadText()).toBe(`version ${N + 1}\n`);
      writeFileSync(join(dir, "default.json~"), "{ not json either");
      expect(await loadText()).toBe("version 5\n");
      writeFileSync(join(dir, "default.json.1"), "{ not json");
      expect(await loadText()).toBe("version 4\n");
      const removed = await manager.delete("default").run();
      if (Either.isLeft(removed)) throw new Error(removed.left);
      expect(readdirSync(dir)).toEqual([]);
    } finally { p.release(); }
  });
});

/** What `default` holds in notes.txt after a load by a manager which holds nothing. */
const loadText = async (): Promise<string> => {
  const loaded = await new WorkspaceManager().load("default").run();
  if (Either.isLeft(loaded)) throw new Error(loaded.left);
  return textOf(loaded.right, "notes.txt");
};

// ── C-9, C-10: the server of a daemon without a frame ───────────────────────

type Rpc = (method: string, params?: Record<string, unknown>) => Promise<unknown>;
const rpcOf = (server: TmaxServer): Rpc => async (method, params = {}) => {
  const response = await (server as unknown as { processRequest: (r: unknown) => Promise<{ result?: unknown; error?: { message: string } }> })
    .processRequest({ jsonrpc: "2.0", id: 1, method, params });
  if (response.error) throw new Error(`${method}: ${response.error.message}`);
  return response.result;
};
const markerOf = (home: string): string => join(home, ".config/tmax/last-workspace");

describe("SPEC-504 C-9, C-10: a daemon without a frame writes nothing", () => {
  test("C-9 without a frame: workspace-save answers success false and writes nothing; workspace-switch changes the editor and writes no file; workspace-move-window answers success false with the reason and moves nothing (the buffer is still in the workspace shown); the marker is not written; the shutdown writes nothing", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const before = bytesOf(p.dir);
      const socket = join(p.tmp, "s");
      if (`${socket}`.length > 100) throw new Error(`the socket is too long for the kernel: ${socket}`);
      server = new TmaxServer(socket, true);
      process.env.HOME = p.home;
      await server.startEditor();
      const rpc = rpcOf(server);
      expect(await rpc("workspace-save", {})).toMatchObject({ success: false, name: "default" });
      expect(bytesOf(p.dir)).toEqual(before);
      writeFileSync(join(p.home, "moved.txt"), "TO BE MOVED\n");
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "other" })).toMatchObject({ success: true, activeWorkspaceId: "other" });
      expect(existsSync(markerOf(p.home))).toBe(false);
      expect(await rpc("open", { filepath: join(p.home, "moved.txt") })).toMatchObject({ opened: true });
      expect(await rpc("workspace-new", { name: "third" })).toMatchObject({ success: true });
      const withNew = bytesOf(p.dir);
      expect(Object.keys(withNew).filter((name) => !(name in before))).toEqual(["other.json", "third.json"]);
      const moved = await rpc("workspace-move-window", { target: "third" }) as { success: boolean; message?: string };
      expect([moved.success, moved.message ?? ""]).toEqual([false, expect.stringContaining("no frame")]);
      // Nothing moved: the buffer is still in the workspace shown, and no file was written.
      expect([await rpc("eval", { code: '(buffer-current)' }), await rpc("eval", { code: '(buffer-text)' })]).toEqual([join(p.home, "moved.txt"), "TO BE MOVED\n"]);
      expect(bytesOf(p.dir)).toEqual(withNew);
      await server.shutdown();
      server = undefined;
      // The two workspaces made by `workspace-new` are what `workspace-new` wrote; nothing else was written.
      expect(bytesOf(p.dir)).toEqual(withNew);
      expect(existsSync(markerOf(p.home))).toBe(false);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-10 a workspace registered without being applied (`--clean`, as the embedded editor starts) is written by no door at the exit; and a plain start without a frame writes nothing at its exit either", async () => {
    for (const clean of [true, false]) {
      const p = await seed([
        { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
        { name: "b.txt", disk: "DISK B\n", content: "SAVED ONLY IN THE WORKSPACE B\n", modified: true },
      ]);
      let server: TmaxServer | undefined;
      try {
        const before = bytesOf(p.dir);
        server = new TmaxServer(join(p.tmp, "s"), true, undefined, undefined, clean);
        process.env.HOME = p.home;
        await server.startEditor();
        await server.shutdown();
        server = undefined;
        expect(bytesOf(p.dir)).toEqual(before);
      } finally {
        await server?.shutdown().catch(() => undefined);
        p.release();
      }
    }
  });
});

// ── Round 1: the state under a name, a clean session with a frame, the told buffers of any workspace ──

/** A second saved workspace `name` under the home of `p`, with one buffer whose file differs from its saved text. */
const seedTold = async (p: Seeded, name: string): Promise<void> => {
  process.env.HOME = p.home;
  const manager = new WorkspaceManager();
  const created = await manager.create(name).run();
  if (Either.isLeft(created)) throw new Error(created.left);
  const workspace = created.right;
  const file = join(p.home, `${name}.txt`);
  writeFileSync(file, "DISK\n");
  workspace.buffers.set("x.txt", TextBufferImpl.create("SAVED, NOT IN THE FILE\n"));
  workspace.bufferMetadata.set("x.txt", { name: "x.txt", filename: file, modified: false, cursorLine: 0, cursorColumn: 0 });
  workspace.bufferModeStates.set("x.txt", {});
  const saved = await manager.save(workspace).run();
  if (Either.isLeft(saved)) throw new Error(saved.left);
  writeFileSync(file, "CHANGED ON DISK\n");
};

/**
 * A daemon of the process on the seeded home, with a frame connected or without one.
 * The two timers of the daemon are read by the constructor of the server: a row which waits one
 * of them gives its times here (short and deterministic); a row which waits none leaves them at
 * 2^31-1 ms (the file sets that before any row).
 */
const daemonOf = async (p: Seeded, clean = false, withFrame = true, timers: { autosave?: string; debounce?: string; maxDirty?: string } = {}, fileCalls?: BufferFileCalls, readTextOf?: (filename: string) => string | undefined): Promise<{ server: TmaxServer; rpc: Rpc; frameId: string }> => {
  const socket = join(p.tmp, "s");
  if (socket.length > 100) throw new Error(`the socket is too long for the kernel: ${socket}`);
  const before = { autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS, debounce: process.env.TMAX_WORKSPACE_DEBOUNCE_MS, maxDirty: process.env.TMAX_WORKSPACE_MAX_DIRTY_MS };
  if (timers.autosave !== undefined) process.env.TMAX_WORKSPACE_AUTOSAVE_MS = timers.autosave;
  if (timers.debounce !== undefined) process.env.TMAX_WORKSPACE_DEBOUNCE_MS = timers.debounce;
  // Round 7: the interval after which the timer writes with nothing changed (120 s by default).
  if (timers.maxDirty !== undefined) process.env.TMAX_WORKSPACE_MAX_DIRTY_MS = timers.maxDirty;
  try {
    process.env.HOME = p.home;
    const server = new TmaxServer(socket, true, undefined, undefined, clean, readTextOf);
    // Round 6: a row which counts what a save reads gives the daemon a manager which counts (a private
    // field; the daemon makes its own otherwise), before the start reads the workspace through it.
    if (fileCalls) (server as unknown as { workspaceManager: WorkspaceManager }).workspaceManager = new WorkspaceManager(undefined, fileCalls);
    await server.startEditor();
    const frameId = withFrame ? server.createFrame("client-504-r1", "tui") : "";
    return { server, rpc: rpcOf(server), frameId };
  } finally {
    if (before.autosave === undefined) delete process.env.TMAX_WORKSPACE_AUTOSAVE_MS; else process.env.TMAX_WORKSPACE_AUTOSAVE_MS = before.autosave;
    if (before.debounce === undefined) delete process.env.TMAX_WORKSPACE_DEBOUNCE_MS; else process.env.TMAX_WORKSPACE_DEBOUNCE_MS = before.debounce;
    if (before.maxDirty === undefined) delete process.env.TMAX_WORKSPACE_MAX_DIRTY_MS; else process.env.TMAX_WORKSPACE_MAX_DIRTY_MS = before.maxDirty;
  }
};

describe("SPEC-504, round 1: what a rename, a kill, a clean session with a frame and another workspace do", () => {
  test("C-8 after workspace-rename of the active workspace the daemon goes on writing it under its new name: a text typed after the rename is in the file of the new name at the exit, and nothing is left under the old", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const before = bytesOf(p.dir);
      const { rpc, server: started } = await daemonOf(p, false, true, { autosave: "1500", debounce: "200" });
      server = started;
      writeFileSync(join(p.home, "one.txt"), "ONE\n");
      await rpc("open", { filepath: join(p.home, "one.txt") });
      await sleep(900); // the debounce of the change, at 200 ms, BEFORE the rename: the hash and the date are under the old name
      expect(await rpc("workspace-rename", { oldName: "default", newName: "renamed" })).toMatchObject({ success: true, oldName: "default", newName: "renamed" });
      writeFileSync(join(p.home, "two.txt"), "TWO\n");
      await rpc("open", { filepath: join(p.home, "two.txt") });
      await sleep(900); // the debounce of the change AFTER the rename: renamed.json is written before the exit
      expect(existsSync(join(p.dir, "renamed.json"))).toBe(true);
      expect(existsSync(join(p.dir, "default.json"))).toBe(false);
      const beforeExit = bytesOf(p.dir);
      await sleep(1_500); // one passage of the timer, at 1 500 ms, with no change: it writes nothing more
      expect(bytesOf(p.dir)).toEqual(beforeExit);
      await server.shutdown();
      server = undefined;
      expect(existsSync(join(p.dir, "default.json"))).toBe(false);
      // The buffer of a file opened through the RPC carries the path of the file as its name.
      const saved = readFileSync(join(p.dir, "renamed.json"), "utf8");
      expect([contentOf(saved, join(p.home, "one.txt")), contentOf(saved, join(p.home, "two.txt"))]).toEqual(["ONE\n", "TWO\n"]);
      expect(contentOf(saved, "a.txt")).toBe("SAVED ONLY IN THE WORKSPACE A\n");
      // A previous version holds the file as the rename left it: no buffer of after the rename. (Which
      // version holds it depends on the writes before the exit: one from the debounce of the change made
      // before the rename, or the exit write alone — the row judges both copies.)
      const previous = [readFileSync(join(p.dir, "renamed.json~"), "utf8"), readFileSync(join(p.dir, "renamed.json.1"), "utf8")];
      expect(previous.some((text) => contentOf(text, join(p.home, "two.txt")) === undefined)).toBe(true);
      expect(previous.every((text) => contentOf(text, "a.txt") === "SAVED ONLY IN THE WORKSPACE A\n")).toBe(true);
      expect(Object.keys(before).includes("default.json")).toBe(true);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-8, C-10 after workspace-kill of a workspace this daemon had opened, a workspace made again under the same name is one it never opened: with a frame, its file at the exit is what workspace-new wrote", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p);
      server = started;
      expect(await rpc("workspace-new", { name: "victim" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "victim" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await rpc("workspace-kill", { name: "victim", confirm: true })).toMatchObject({ success: true });
      expect(await rpc("workspace-new", { name: "victim" })).toMatchObject({ success: true });
      const asWritten = readFileSync(join(p.dir, "victim.json"), "utf8");
      await server.shutdown();
      server = undefined;
      expect(readFileSync(join(p.dir, "victim.json"), "utf8")).toBe(asWritten);
      expect(readdirSync(p.dir).filter((name) => name.startsWith("victim"))).toEqual(["victim.json"]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-10, C-13 a daemon started with --clean WITH a frame: a change, then the exit: the saved workspace is not written; the first frame is told that the session is saved in no workspace", async () => {
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
      { name: "b.txt", disk: "DISK B\n", content: "SAVED ONLY IN THE WORKSPACE B\n", modified: true },
    ]);
    let server: TmaxServer | undefined;
    try {
      const before = bytesOf(p.dir);
      const { rpc, frameId, server: started } = await daemonOf(p, true);
      server = started;
      const state = (await rpc("render-state", { frameId })) as { statusMessage: string };
      expect(state.statusMessage).toContain("--clean");
      expect(state.statusMessage).toContain("saved in no workspace");
      writeFileSync(join(p.home, "typed.txt"), "TYPED IN A CLEAN SESSION\n");
      await rpc("open", { filepath: join(p.home, "typed.txt"), frameId });
      await server.shutdown();
      server = undefined;
      expect(bytesOf(p.dir)).toEqual(before);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-8 the half \"asked\" of the rule: on a daemon started with --clean, with a frame, workspace-save in words writes the session (over the saved workspace, whose version before is kept)", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const before = bytesOf(p.dir);
      const { rpc, frameId, server: started } = await daemonOf(p, true);
      server = started;
      writeFileSync(join(p.home, "typed.txt"), "TYPED IN A CLEAN SESSION\n");
      await rpc("open", { filepath: join(p.home, "typed.txt"), frameId });
      expect(await rpc("workspace-save", {})).toMatchObject({ success: true, name: "default" });
      expect(contentOf(readFileSync(p.file, "utf8"), join(p.home, "typed.txt"))).toBe("TYPED IN A CLEAN SESSION\n");
      expect(contentOf(readFileSync(p.file, "utf8"), "a.txt")).toBeUndefined();
      // What was saved before is the version before: nothing of it is lost for good.
      expect(contentOf(readFileSync(`${p.file}~`, "utf8"), "a.txt")).toBe("SAVED ONLY IN THE WORKSPACE A\n");
      expect(bytesOf(p.dir)["default.json~"]).not.toBe(before["default.json~"]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 the first frame is told the buffers of the workspace IT shows: a frame for another workspace than the one of the start, whose file has a buffer to tell, carries the sentence", async () => {
    const p = await seed([{ name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      await seedTold(p, "other");
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("workspace-load", { name: "other" })).toMatchObject({ success: true });
      const frameId = server.createFrameForWorkspace("client-504-r1", "tui", "other");
      const state = (await rpc("render-state", { frameId })) as { statusMessage: string };
      expect(state.statusMessage).toContain('"x.txt"');
      expect(state.statusMessage).toContain("the text saved in the workspace");
      expect(state.statusMessage).not.toContain("c.txt");
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

// ── Round 2: one name for a workspace, a rename to the same name, the sentence of the workspace shown, the doors asked in words, an entry never applied ──

/** One wait of a row (the debounce of the daemon is five seconds in a process; a row drives a write by a change and this wait). */
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("SPEC-504, round 2: one name, a rename to the same name, the sentence of the workspace shown, the doors asked in words, an entry never applied", () => {
  test("C-8, C-10 a workspace renamed on its file while it is not loaded, then loaded: the daemon writes it under the name of its file, and the old file is not born again", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      // A workspace foo with a file of a buffer to tell; then its file renamed to bar (as a call of another daemon would leave it).
      await seedTold(p, "foo");
      renameSync(join(p.dir, "foo.json"), join(p.dir, "bar.json"));
      const { rpc, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      // F-15: the START read the file under the name of its file: the list names bar, and the first frame carries the told line of the workspace loaded.
      const listed = (await rpc("workspace-list", {})) as Array<{ name: string }>;
      expect(listed.map((workspace) => workspace.name).sort()).toEqual(["bar", "default"]);
      const firstFrame = server.createFrame("client-504-f15", "tui");
      const told = (await rpc("render-state", { frameId: firstFrame })) as { statusMessage: string };
      expect(told.statusMessage).toContain('"x.txt"');
      (server as unknown as { deleteFrame: (id: string) => void }).deleteFrame(firstFrame); // private; the row drops the frame it made
      await rpc("workspace-switch", { name: "bar" });
      writeFileSync(join(p.home, "typed.txt"), "TYPED\n");
      await rpc("open", { filepath: join(p.home, "typed.txt") });
      await sleep(900); // the debounce of the change, at 200 ms
      expect(existsSync(join(p.dir, "bar.json"))).toBe(true);
      expect(existsSync(join(p.dir, "foo.json"))).toBe(false);
      expect(contentOf(readFileSync(join(p.dir, "bar.json"), "utf8"), join(p.home, "typed.txt"))).toBe("TYPED\n");
      await server.shutdown();
      server = undefined;
      expect(existsSync(join(p.dir, "foo.json"))).toBe(false);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);

  test("C-8, C-11 a rename to the same name moves nothing: one passage of the timer with no change writes no version", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, true, { autosave: "1500", debounce: "200" });
      server = started;
      writeFileSync(join(p.home, "one.txt"), "ONE\n");
      await rpc("open", { filepath: join(p.home, "one.txt") });
      await sleep(900); // the debounce of the change, at 200 ms
      const afterChange = bytesOf(p.dir);
      expect(await rpc("workspace-rename", { oldName: "default", newName: "default" })).toMatchObject({ success: true });
      await sleep(1_500); // one passage of the timer, at 1 500 ms, with no change
      expect(bytesOf(p.dir)).toEqual(afterChange);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);

  test("C-13 under --clean the sentence of the clean session is said of the workspace the frame shows: no sentence for a workspace applied in words before the first frame", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const server2 = new TmaxServer(join(p.tmp, "s"), true, undefined, undefined, true);
      process.env.HOME = p.home;
      await server2.startEditor();
      server = server2;
      const rpc = rpcOf(server);
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "other" })).toMatchObject({ success: true });
      const frameId = server.createFrame("client-504-r2", "tui");
      const state = (await rpc("render-state", { frameId })) as { statusMessage: string };
      expect(state.statusMessage ?? "").not.toContain("saved in no workspace");
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-8, C-10 the doors asked in words of the move of a window: with a frame, the buffer moves and both files are written", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p);
      server = started;
      writeFileSync(join(p.home, "moved.txt"), "TO BE MOVED\n");
      expect(await rpc("open", { filepath: join(p.home, "moved.txt"), frameId })).toMatchObject({ opened: true });
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      const before = bytesOf(p.dir);
      expect(await rpc("workspace-move-window", { target: "other" })).toMatchObject({ success: true, moved: join(p.home, "moved.txt") });
      const after = bytesOf(p.dir);
      expect(after["other.json"]).toBeDefined();
      expect(contentOf(after["other.json"] as string, join(p.home, "moved.txt"))).toBe("TO BE MOVED\n");
      expect(after["default.json"]).not.toBe(before["default.json"]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-10, C-13 under --clean with a frame, a switch away and back: the saved workspace is what comes back, and the exit writes it, not the session", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, true, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      writeFileSync(join(p.home, "typed.txt"), "TYPED IN THE SESSION\n");
      await rpc("open", { filepath: join(p.home, "typed.txt"), frameId });
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      await sleep(900); // a passage of the debounce of the switch, at 200 ms
      expect(contentOf(readFileSync(p.file, "utf8"), "a.txt")).toBe("SAVED ONLY IN THE WORKSPACE A\n");
      await server.shutdown();
      server = undefined;
      expect(contentOf(readFileSync(p.file, "utf8"), "a.txt")).toBe("SAVED ONLY IN THE WORKSPACE A\n");
      expect(contentOf(readFileSync(p.file, "utf8"), join(p.home, "typed.txt"))).toBeUndefined();
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);
});


describe("SPEC-504, round 3: the sentence of the workspace of the frame, and the embedded editor told", () => {
  test("C-2, C-6 a file that changes on disk BETWEEN two saves of the workspace: the second save keeps the date of the save which matched, and the load tells (F-22 of round 4); a save where the text matches moves the date forward", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "DISK A\n", modified: false }]);
    try {
      process.env.HOME = p.home;
      const manager = new WorkspaceManager();
      // The first save: the text matches the file, the date is taken.
      const first = await manager.load("default").run();
      if (Either.isLeft(first)) throw new Error(first.left);
      expect((await manager.save(first.right).run())._tag).toBe("Right");
      const stampAtSave = stampIn(p.file, "a.txt");
      expect(stampAtSave).toBeDefined();
      // The file changes on disk; the buffer still holds the OLD saved text; a second save for another change (the scratch buffer).
      writeFileSync(join(p.home, "a.txt"), "CHANGED ON DISK AFTER THE SAVE\n");
      const second = await manager.load("default").run();
      if (Either.isLeft(second)) throw new Error(second.left);
      second.right.buffers.set("notes.txt", TextBufferImpl.create("another change\n"));
      expect((await manager.save(second.right).run())._tag).toBe("Right");
      // The date beside the OLD text of a.txt is the one of the save which matched, not the one of the file now.
      const stampKept = stampIn(p.file, "a.txt");
      expect(stampKept).toEqual(stampAtSave);
      // The load: the file differs from the saved text → the buffer is told.
      const loaded = await manager.load("default").run();
      if (Either.isLeft(loaded)) throw new Error(loaded.left);
      expect(loaded.right.restoreConflicts).toEqual(["a.txt"]);
      // A save where the text matches the file moves the date forward.
      loaded.right.buffers.set("a.txt", TextBufferImpl.create("CHANGED ON DISK AFTER THE SAVE\n"));
      expect((await manager.save(loaded.right).run())._tag).toBe("Right");
      const moved = stampIn(p.file, "a.txt");
      expect(moved).toBeDefined();
      expect(moved === undefined || stampAtSave === undefined || moved.ino === stampAtSave.ino).toBe(true);
      expect(moved).not.toEqual(stampAtSave);
    } finally { p.release(); }
  });

  test("C-1, C-6 the everyday case: a matched save, the buffer edited, the file unchanged, a save which carries the date, a load which is silent and keeps the text", async () => {
    const p = await seed([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    try {
      process.env.HOME = p.home;
      const manager = new WorkspaceManager();
      // The matched save: the date is taken.
      const first = await manager.load("default").run();
      if (Either.isLeft(first)) throw new Error(first.left);
      expect((await manager.save(first.right).run())._tag).toBe("Right");
      expect(stampIn(p.file, "a.txt")).toBeDefined();
      // The buffer is edited; the file is NOT touched; a save for another change carries the date.
      const second = await manager.load("default").run();
      if (Either.isLeft(second)) throw new Error(second.left);
      second.right.buffers.set("a.txt", TextBufferImpl.create("EDITED IN THE BUFFER\n"));
      expect((await manager.save(second.right).run())._tag).toBe("Right");
      expect(stampIn(p.file, "a.txt")).toBeDefined();
      // The load: the same date → the file did not change since the text was the file's → silent, text kept.
      const third = await manager.load("default").run();
      if (Either.isLeft(third)) throw new Error(third.left);
      expect(textOf(third.right, "a.txt")).toBe("EDITED IN THE BUFFER\n");
      expect([third.right.restoreConflicts ?? [], third.right.restoreWarnings ?? []]).toEqual([[], []]);
    } finally { p.release(); }
  });

  test("C-13 the sentence is of the workspace of the frame: a second frame for another workspace carries no sentence, and a frame for a told workspace carries its own", async () => {
    const p = await seed([{ name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      await seedTold(p, "told");
      // A PLAIN daemon (no --clean): its clean sentence never applies, so the "no sentence" halves are about the sentence of another workspace.
      const { rpc, server: started } = await daemonOf(p, false, false, { autosave: "2147483647", debounce: "200" });
      server = started;
      // The told workspace is loaded (its lines are logged and kept), then its first frame carries its sentence.
      await rpc("workspace-load", { name: "told" });
      const first = server.createFrameForWorkspace("client-504-r3", "tui", "told");
      const firstState = (await rpc("render-state", { frameId: first })) as { statusMessage: string };
      expect(firstState.statusMessage).toContain('"x.txt"');
      // A second frame for a workspace with nothing to say: NO sentence (the sentence of the first is not carried).
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      const second = server.createFrameForWorkspace("client-504-r3", "tui", "other");
      const secondState = (await rpc("render-state", { frameId: second })) as { statusMessage: string };
      expect(secondState.statusMessage ?? "").not.toContain('their file on disk being different: "x.txt"');
      // A third frame for the workspace of the start (loaded, nothing to say): no sentence either.
      const third = server.createFrameForWorkspace("client-504-r3", "tui", "default");
      const thirdState = (await rpc("render-state", { frameId: third })) as { statusMessage: string };
      expect(thirdState.statusMessage ?? "").not.toContain('their file on disk being different: "x.txt"');
      // A fourth frame for the told workspace again: the sentence was said at its FIRST frame; a later
      // frame carries the status of the editor as it is then (which is what F-16 describes).
      const fourth = server.createFrameForWorkspace("client-504-r3", "tui", "told");
      const fourthState = (await rpc("render-state", { frameId: fourth })) as { statusMessage: string };
      expect(fourthState.statusMessage ?? "").not.toContain('their file on disk being different: "x.txt"');
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-10, C-13 the embedded editor is told, in its status line and in *Messages*, that its session is saved in no workspace; a daemon without a frame is not told; and nothing is written at the exit", async () => {
    for (const embedded of [true, false]) {
      const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
      let server: TmaxServer | undefined;
      // The message log is persisted and TAIL-LOADED at the CONSTRUCTION of an editor (SPEC-055);
      // the preload of the run sets ONE TMAX_LOG_PATH for the whole process, so the daemon of the
      // second iteration would read the sentence the embedded editor of the first wrote. Each
      // iteration takes its own file, set BEFORE the editor is made.
      const beforeLog = process.env.TMAX_LOG_PATH;
      try {
        process.env.TMAX_LOG_PATH = join(p.tmp, "messages.jsonl");
        const editor = new Editor(new TerminalIOImpl(true), new FileSystemImpl());
        editor.createBuffer("*scratch*", "");
        process.env.HOME = p.home;
        const server2 = new TmaxServer(join(p.tmp, "s"), true, editor, undefined, true);
        if (embedded) server2.setEmbeddedMode();
        server = server2;
        await server.startEditor();
        const inMessages = editor.getMessageLog().render().includes(NO_WORKSPACE_WORDS);
        expect(inMessages).toBe(embedded);
        // The status line of the embedded editor carries the whole sentence (the other sentence of
        // a clean daemon holds the same words, so the whole line is compared).
        expect(editor.getState().statusMessage === NO_WORKSPACE_SENTENCE).toBe(embedded);
        const before = bytesOf(p.dir);
        await server.shutdown();
        server = undefined;
        expect(bytesOf(p.dir)).toEqual(before);
      } finally {
        await server?.shutdown().catch(() => undefined);
        if (beforeLog === undefined) delete process.env.TMAX_LOG_PATH; else process.env.TMAX_LOG_PATH = beforeLog;
        p.release();
      }
    }
  });
});

});

// ── Round 4: the sentence follows the name of the workspace, and no file is made without a frame ──

describe("SPEC-504, round 4: the state under a name follows a rename, and no file is made without a frame", () => {
  test("C-13 a framed workspace renamed says its sentence once: a frame for the new name reads no sentence a second time; killed and made again, it reads its sentence again", async () => {
    const p = await seed([{ name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      // A PLAIN daemon, whose start workspace has a buffer to tell: its first frame carries the told sentence.
      await seedTold(p, "told");
      const { rpc, server: started } = await daemonOf(p, false, false, { autosave: "2147483647", debounce: "200" });
      server = started;
      expect(await rpc("workspace-load", { name: "told" })).toMatchObject({ success: true });
      const first = server.createFrameForWorkspace("client-504-r4", "tui", "told");
      const firstState = (await rpc("render-state", { frameId: first })) as { statusMessage: string };
      expect(firstState.statusMessage).toContain('"x.txt"');
      // Renamed: the sentence is said NO SECOND TIME (the state under the name followed). The
      // status of the editor is changed first by a frame for another workspace, so a frame which
      // still carried the old sentence would be seen.
      expect(await rpc("workspace-rename", { oldName: "default", newName: "renamed" })).toMatchObject({ success: true });
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      const other = server.createFrameForWorkspace("client-504-r4", "tui", "other");
      await rpc("render-state", { frameId: other });
      const second = server.createFrameForWorkspace("client-504-r4", "tui", "renamed");
      const secondState = (await rpc("render-state", { frameId: second })) as { statusMessage: string };
      expect(secondState.statusMessage ?? "").not.toContain('"x.txt"');
      // Killed and made again under the first name: a workspace which never had a frame here — its sentence again.
      expect(await rpc("workspace-new", { name: "hold" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "hold" })).toMatchObject({ success: true });
      // The workspace which had a frame is killed and made again: a workspace which never had one — and
      // one with nothing to say: its first frame carries no sentence of another.
      expect(await rpc("workspace-kill", { name: "told", confirm: true })).toMatchObject({ success: true });
      expect(await rpc("workspace-new", { name: "told" })).toMatchObject({ success: true });
      const third = server.createFrameForWorkspace("client-504-r4", "tui", "told");
      const thirdState = (await rpc("render-state", { frameId: third })) as { statusMessage: string };
      expect(thirdState.statusMessage ?? "").not.toContain('"x.txt"');
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-9, C-10 without a frame, a switch, a load or a kill of a name with no file makes no file: the answer names the workspace; with a frame, the switch makes it as before", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const before = bytesOf(p.dir);
      const { rpc, server: started } = await daemonOf(p, false, false, { autosave: "2147483647", debounce: "200" });
      server = started;
      const switched = await rpc("workspace-switch", { name: "typo" }).then(() => "ok", (error: Error) => error.message);
      expect(switched).toContain("typo");
      expect(switched).toContain("nobody");
      const loaded = await rpc("workspace-load", { name: "typo" }).then(() => "ok", (error: Error) => error.message);
      expect(loaded).toContain("typo");
      const killed = await rpc("workspace-kill", { name: "typo", confirm: true }).then(() => "ok", (error: Error) => error.message);
      expect(killed).toContain("typo");
      expect(bytesOf(p.dir)).toEqual(before);
      // With a frame, the switch makes the file as before (C-8).
      server.createFrame("client-504-r4", "tui");
      expect(await rpc("workspace-switch", { name: "typo" })).toMatchObject({ success: true });
      expect(existsSync(join(p.dir, "typo.json"))).toBe(true);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });
});

/**
 * The EVERYDAY case from its matched save: the buffers given are saved with the text of their
 * file (the date is taken), then their text is replaced by `typed` and the workspace is saved
 * once more (the date is carried, C-6). A text typed, kept by the workspace, its file never
 * touched: the load which follows says nothing, so no door is told the buffer's name.
 */
const seedEveryday = async (buffers: SavedBuffer[]): Promise<Seeded> => {
  const p = await seed(buffers);
  process.env.HOME = p.home;
  const manager = new WorkspaceManager();
  const first = await manager.load("default").run();
  if (Either.isLeft(first)) throw new Error(first.left);
  for (const b of buffers) {
    first.right.buffers.set(b.name, TextBufferImpl.create(b.typed ?? ""));
    const meta = first.right.bufferMetadata.get(b.name);
    if (!meta) throw new Error(`no buffer ${b.name}`);
    first.right.bufferMetadata.set(b.name, { ...meta, modified: true });
  }
  const second = await manager.save(first.right).run();
  if (Either.isLeft(second)) throw new Error(second.left);
  for (const b of buffers) expect(stampIn(p.file, b.name)).toBeDefined();
  return p;
};

/** One wait of a row of round 6 (the `sleep` of the rounds before is a const inside their suite). */
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// ── Round 6: the door of an open asks the EDITOR at the time of the open (F-30, F-31, F-33); the switch of an open (F-32, F-37); the words of the guard by mode (F-34) ──

describe("SPEC-504, round 6: the door of an open asks the editor", () => {
  /** A text typed in a buffer and never saved to its file: the everyday case. */
  const TYPED = "TYPED IN THE BUFFER, KEPT BY THE WORKSPACE, NEVER IN ITS FILE\n";
  /** The words of the sentence of a kept open, the same by the two doors. */
  const SENTENCE_WORDS = "keeps a text which is not in its file";
  const sentenceOf = (name: string, filename: string): string =>
    `Buffer "${name}" ${SENTENCE_WORDS} ${filename} on disk (revert-buffer reads the disk).`;
  /** A string for the reader of T-Lisp. */
  const q = (text: string): string => JSON.stringify(text);
  type Ask = (code: string) => Promise<unknown>;
  const askOf = (rpc: Rpc): Ask => async (code) => rpc("eval", { code });
  const messagesOf = (ask: Ask): Promise<string> =>
    ask('(progn (buffer-switch "*Messages*") (buffer-text))') as Promise<string>;
  /** The lines of ONE sentence in *Messages*. The path is part of it: a daemon TAIL-LOADS the message log of the process, which holds the lines of the daemons of the rows before. */
  const linesOf = (messages: string, sentence: string): number => messages.split(sentence).length - 1;

  /** What the editor shows, read through the daemon: the current buffer, its text, where the cursor and the view are, the mode, the modified mark, how many buffers. */
  const shown = async (ask: Ask): Promise<Record<string, unknown>> => ({
    current: await ask("(buffer-current)"),
    text: await ask("(buffer-text)"),
    // Each answer by its own evaluation: a list of several answers read through one comes back short.
    place: [await ask("(cursor-line)"), await ask("(cursor-column)"), await ask("(viewport-top-get)"), await ask("(viewport-left-get)")],
    mode: await ask("(major-mode-get)"),
    modified: await ask("(buffer-modified-p)"),
    buffers: await ask("(buffer-count)"),
  });

  /**
   * Another file buffer is current, in another mode, with its cursor and its view elsewhere. The
   * two modes are read from two files opened as before, and the row proves they differ (it does not
   * guess their names).
   */
  const stageWith = async (ask: Ask, openOther: (file: string) => Promise<unknown>, home: string): Promise<{ textMode: unknown; other: string }> => {
    writeFileSync(join(home, "stage.txt"), "one\ntwo\nthree\nfour\n");
    writeFileSync(join(home, "stage.tlisp"), ";; one\n(+ 1 2)\n;; three\n;; four\n");
    const other = join(home, "stage.tlisp");
    await openOther(join(home, "stage.txt"));
    const textMode = await ask("(major-mode-get)");
    await openOther(other);
    const lispMode = await ask("(major-mode-get)");
    expect(lispMode).not.toBe(textMode);
    await ask("(progn (cursor-move 2 1) (viewport-top-set 1))");
    // The stage took: another buffer, another mode, the cursor and the view elsewhere.
    expect([await ask("(buffer-current)"), await ask("(cursor-line)"), await ask("(cursor-column)"), await ask("(viewport-top-get)"), await ask("(major-mode-get)")])
      .toEqual([other, 2, 1, 1, lispMode]);
    return { textMode, other };
  };

  /** Another buffer is current with its cursor and its view ELSEWHERE, set after the last switch: a switch puts them at their origin (#127, SPEC-420). */
  const elsewhere = async (ask: Ask, other: string): Promise<void> => {
    await ask(`(buffer-switch ${q(other)})`);
    await ask("(progn (cursor-move 2 1) (viewport-top-set 1))");
    expect([await ask("(buffer-current)"), await ask("(cursor-line)"), await ask("(cursor-column)"), await ask("(viewport-top-get)")]).toEqual([other, 2, 1, 1]);
  };

  /** The frame was told what the editor shows: the status line, the cursor, the view, the mode. */
  const frameShows = async (rpc: Rpc, frameId: string, sentence: string, textMode: unknown): Promise<void> => {
    const state = (await rpc("render-state", { frameId })) as { statusMessage: string; cursorPosition: unknown; viewportTop: number; viewportLeft?: number; currentMajorMode: string };
    expect([state.statusMessage, state.cursorPosition, state.viewportTop, state.viewportLeft ?? 0, state.currentMajorMode])
      .toEqual([sentence, { line: 0, column: 0 }, 0, 0, textMode]);
  };

  test("C-1, C-6, C-16 the EVERYDAY case (typed, kept by the workspace, its file unchanged, told by nobody): an open by RPC shows the buffer which is there — its text, the switch of an open (cursor and view at their origin, the mode of its file, its own modified mark), the sentence on the frame and ONE line in *Messages*, no buffer made — and the text is there at the next start", async () => {
    const p = await seedEveryday([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", typed: TYPED }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = askOf(rpc);
      const file = join(p.home, "a.txt");
      // The load said nothing: the first frame carries no sentence.
      const first = (await rpc("render-state", { frameId })) as { statusMessage?: string };
      expect(first.statusMessage ?? "").not.toContain("the text saved in the workspace");
      const countBefore = (await ask("(buffer-count)")) as number;
      const stage = await stageWith(ask, async (path) => rpc("open", { filepath: path, frameId }), p.home);
      const markBefore = await ask('(progn (buffer-switch "a.txt") (buffer-modified-p))');
      // The kept buffer is put LAST in the order of recency before the open: a plain open makes its buffer the most recent.
      expect(await ask('(progn (buffer-bury "a.txt") (nth 0 (buffer-recency-rotation)))')).not.toBe("a.txt");
      await elsewhere(ask, stage.other);
      const opened = (await rpc("open", { filepath: file, frameId })) as Record<string, unknown>;
      // The answer names the buffer SHOWN, not the spelling of the request.
      expect([opened.kept, opened.buffer, opened.opened, opened.line, opened.column]).toEqual([true, "a.txt", true, 1, 1]);
      expect(await ask("(nth 0 (buffer-recency-rotation))")).toBe("a.txt");
      expect(await shown(ask)).toEqual({
        current: "a.txt",
        text: TYPED,
        place: [0, 0, 0, 0],
        mode: stage.textMode,
        modified: markBefore,
        buffers: countBefore + 2,
      });
      await frameShows(rpc, frameId, sentenceOf("a.txt", file), stage.textMode);
      expect(linesOf(await messagesOf(ask), sentenceOf("a.txt", file))).toBe(1);
      // The file is not touched; the debounce writes the text which was kept, not the text of the disk.
      await wait(900);
      expect(readFileSync(file, "utf8")).toBe("SAME A\n");
      expect(contentOf(readFileSync(p.file, "utf8"), "a.txt")).toBe(TYPED);
      // Not on *Messages* at the exit: a window which shows it is a warning at the next load (#264, older than this piece).
      await ask('(buffer-switch "a.txt")');
      // The next start: the same text, and a load which says nothing.
      await server.shutdown();
      server = undefined;
      const again = await load(p.home);
      expect(textOf(again, "a.txt")).toBe(TYPED);
      expect([again.restoreConflicts ?? [], again.restoreWarnings ?? []]).toEqual([[], []]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);

  test("C-1, C-16 the EVERYDAY case by the T-Lisp door (open-file): the buffer which is there is shown with the switch of an open, the sentence on the frame and ONE line in *Messages*, no buffer made; the words are those of the RPC", async () => {
    const p = await seedEveryday([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", typed: TYPED }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = askOf(rpc);
      const file = join(p.home, "a.txt");
      const countBefore = (await ask("(buffer-count)")) as number;
      const stage = await stageWith(ask, async (path) => ask(`(open-file ${q(path)})`), p.home);
      const markBefore = await ask('(progn (buffer-switch "a.txt") (buffer-modified-p))');
      expect(await ask('(progn (buffer-bury "a.txt") (nth 0 (buffer-recency-rotation)))')).not.toBe("a.txt");
      await elsewhere(ask, stage.other);
      // open-file, :e and the status bar go through find-file-open.
      await ask(`(open-file ${q(file)})`);
      expect(await ask("(nth 0 (buffer-recency-rotation))")).toBe("a.txt");
      expect(await shown(ask)).toEqual({
        current: "a.txt",
        text: TYPED,
        place: [0, 0, 0, 0],
        mode: stage.textMode,
        modified: markBefore,
        buffers: countBefore + 2,
      });
      await frameShows(rpc, frameId, sentenceOf("a.txt", file), stage.textMode);
      expect(linesOf(await messagesOf(ask), sentenceOf("a.txt", file))).toBe(1);
      expect(readFileSync(file, "utf8")).toBe("SAME A\n");
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);

  test("C-16 a buffer which kept its text and whose text is now its file's (:w, or revert-buffer) opens AS BEFORE, by RPC and by open-file: no sentence on the frame but `Opened`, no new line in *Messages*, the cursor at its origin, no buffer made", async () => {
    // Four buffers NAMED BY THEIR PATH, as a daemon names them (revert-buffer of a buffer named
    // otherwise makes a second buffer: older than this piece, "Out of this piece").
    const names = ["one.txt", "two.txt", "three.txt", "four.txt"];
    const savedOf = (name: string): string => `SAVED ONLY IN THE WORKSPACE ${name}\n`;
    const p = await seed(names.map((name) => ({ name, disk: `DISK ${name}\n`, content: savedOf(name), modified: false })), false, true);
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = askOf(rpc);
      const status = async (): Promise<string> => ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage;
      const countBefore = (await ask("(buffer-count)")) as number;
      // Each buffer is kept at its first open; then its text becomes its file's; the next open is a plain one.
      const becomesItsFiles: Array<[string, string]> = [["one.txt", "(save-buffer)"], ["two.txt", "(revert-buffer)"], ["three.txt", "(save-buffer)"], ["four.txt", "(revert-buffer)"]];
      for (const [short, makeIt] of becomesItsFiles) {
        const file = join(p.home, short);
        const byRpc = short.startsWith("one") || short.startsWith("two");
        // Whether the open kept the buffer: the answer of the RPC says it; the T-Lisp door says it on the frame.
        const open = async (): Promise<boolean> => {
          if (byRpc) return ((await rpc("open", { filepath: file, frameId })) as { kept?: boolean }).kept === true;
          await ask(`(open-file ${q(file)})`);
          return (await status()).includes(SENTENCE_WORDS);
        };
        expect([short, await open(), await ask("(buffer-current)"), await ask("(buffer-text)")])
          .toEqual([short, true, file, savedOf(short)]);
        // After :w the file holds the text of the buffer; after revert-buffer the buffer holds the text of the file, which did not change.
        const nowInBoth = makeIt === "(save-buffer)" ? savedOf(short) : `DISK ${short}\n`;
        await ask(makeIt);
        expect(readFileSync(file, "utf8")).toBe(makeIt === "(save-buffer)" ? nowInBoth : `DISK ${short}\n`);
        expect(await ask("(buffer-text)")).toBe(nowInBoth);
        const lines = linesOf(await messagesOf(ask), `Buffer "${file}" ${SENTENCE_WORDS}`);
        await ask(`(progn (buffer-switch ${q(file)}) (cursor-move 0 3))`);
        expect([await ask("(cursor-line)"), await ask("(cursor-column)")]).toEqual([0, 3]);
        expect(await open()).toBe(false);
        expect(await shown(ask)).toEqual({
          current: file,
          text: nowInBoth,
          place: [0, 0, 0, 0],
          mode: await ask("(major-mode-get)"),
          modified: await ask("(buffer-modified-p)"),
          buffers: countBefore,
        });
        const said = await status();
        expect([said.includes("Opened"), said.includes(SENTENCE_WORDS)]).toEqual([true, false]);
        expect(linesOf(await messagesOf(ask), `Buffer "${file}" ${SENTENCE_WORDS}`)).toBe(lines);
      }
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);

  test("C-16 the file is matched by what it DENOTES, not by its spelling: by `./`, through `..`, by a symlink, by a relative path, by open-file through `..`, by the path of :e typed against the folder of the current buffer, and (on a disk which folds it) by another case — ONE buffer is shown, told, and no second buffer is made; a buffer renamed is found by its file", async () => {
    const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const file = join(p.home, "a.txt");
      mkdirSync(join(p.home, "sub"));
      symlinkSync(file, join(p.home, "link.txt"));
      // Whether this disk folds the case of a letter is measured, not guessed.
      const foldsCase = existsSync(join(p.home, "A.TXT"));
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = askOf(rpc);
      const stageFile = join(p.home, "stage.txt");
      writeFileSync(stageFile, "STAGE\n");
      const before = (await ask("(buffer-count)")) as number;
      const status = async (): Promise<string> => ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage;
      const spellings: Array<[string, () => Promise<unknown>]> = [
        ["./", () => rpc("open", { filepath: join(p.home, ".", "a.txt"), frameId })],
        ["..", () => rpc("open", { filepath: join(p.home, "sub", "..", "a.txt"), frameId })],
        ["a symlink to the file", () => rpc("open", { filepath: join(p.home, "link.txt"), frameId })],
        ["a relative path", () => rpc("open", { filepath: relative(process.cwd(), file), frameId })],
        ["open-file, through ..", () => ask(`(open-file ${q(join(p.home, "sub", "..", "a.txt"))})`)],
        // Round 8 (F-44): the buffer was named by the path of its file, and is asked by the path spelled with ~.
        ["a path spelled with ~", () => rpc("open", { filepath: "~/a.txt", frameId })],
        ["open-file, by the path spelled with ~", () => ask('(open-file "~/a.txt")')],
        [":e of a path typed against the folder of the current buffer", () => ask('(find-file-accept "link.txt")')],
      ];
      if (foldsCase) spellings.push(["the case of a letter", () => rpc("open", { filepath: join(p.home, "A.TXT"), frameId })]);
      for (const [label, open] of spellings) {
        // Another buffer (stage.txt, in the same folder) is current before each open.
        await rpc("open", { filepath: stageFile, frameId });
        await open();
        expect([label, await ask("(buffer-current)"), await ask("(buffer-text)"), await ask("(buffer-count)"), await ask("(cursor-line)"), await ask("(cursor-column)"), await status()])
          .toEqual([label, "a.txt", "SAVED ONLY IN THE WORKSPACE A\n", before + 1, 0, 0, sentenceOf("a.txt", file)]);
      }
      // The file of the buffer is the one the editor knows, whatever the spelling of the request.
      expect(await ask("(buffer-filename)")).toBe(file);
      // A buffer renamed keeps its file: it is found by it.
      expect(await ask('(rename-buffer "notes")')).toBe("notes");
      await rpc("open", { filepath: stageFile, frameId });
      expect(await rpc("open", { filepath: join(p.home, "link.txt"), frameId })).toMatchObject({ kept: true });
      expect([await ask("(buffer-current)"), await ask("(buffer-text)"), await ask("(buffer-count)"), await ask("(buffer-filename)"), await status()])
        .toEqual(["notes", "SAVED ONLY IN THE WORKSPACE A\n", before + 1, file, sentenceOf("notes", file)]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);

  test("C-5, C-16 a file which cannot be read at the open (gone): a buffer of it which holds a text is shown and told, by RPC and by open-file; a buffer of it which is empty opens as before", async () => {
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
      { name: "empty.txt", disk: "DISK\n", content: "", modified: false },
    ]);
    let server: TmaxServer | undefined;
    try {
      rmSync(join(p.home, "a.txt"));
      rmSync(join(p.home, "empty.txt"));
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = askOf(rpc);
      const file = join(p.home, "a.txt");
      const shows = async (): Promise<unknown[]> => [await ask("(buffer-current)"), await ask("(buffer-text)"), ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage];
      expect(await rpc("open", { filepath: file, frameId })).toMatchObject({ kept: true });
      expect(await shows()).toEqual(["a.txt", "SAVED ONLY IN THE WORKSPACE A\n", sentenceOf("a.txt", file)]);
      const emptyFile = join(p.home, "empty.txt");
      expect(await rpc("open", { filepath: emptyFile, frameId })).not.toMatchObject({ kept: true });
      // The empty buffer opens as before: a new buffer named by the path, empty, and no sentence.
      expect([await ask("(buffer-current)"), await ask("(buffer-text)"), ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage])
        .toEqual([emptyFile, "", `Opened ${emptyFile}`]);
      await ask(`(open-file ${q(file)})`);
      expect(await shows()).toEqual(["a.txt", "SAVED ONLY IN THE WORKSPACE A\n", sentenceOf("a.txt", file)]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 the sentence of the first frame names a buffer told at the load only while it still keeps a text which is not in its file: a buffer saved to its file before the first frame is not named", async () => {
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
      { name: "b.txt", disk: "DISK B\n", content: "SAVED ONLY IN THE WORKSPACE B\n", modified: false },
    ]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      // Both were told at the load (the lines are in *Messages*). a.txt is saved to its file before the first frame comes.
      const messages = await rpc("eval", { code: '(progn (buffer-switch "*Messages*") (buffer-text))' }) as string;
      expect([messages.includes('"a.txt"'), messages.includes('"b.txt"')]).toEqual([true, true]);
      await rpc("eval", { code: '(progn (buffer-switch "a.txt") (save-buffer))' });
      expect(readFileSync(join(p.home, "a.txt"), "utf8")).toBe("SAVED ONLY IN THE WORKSPACE A\n");
      const frameId = server.createFrame("client-504-r6", "tui");
      const state = (await rpc("render-state", { frameId })) as { statusMessage: string };
      expect([state.statusMessage.includes('"b.txt"'), state.statusMessage.includes("a.txt")]).toEqual([true, false]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-9, C-13 without a frame, a switch to a name with no file answers the words of ITS mode and makes no file: the daemon says it shows the workspace to nobody, the embedded editor that it brings no workspace back; neither says the words of the other", async () => {
    const words = {
      embedded: { itsOwn: "brings no workspace back", ofTheOther: "shows the workspace to nobody" },
      daemon: { itsOwn: "shows the workspace to nobody", ofTheOther: "brings no workspace back" },
    };
    for (const embedded of [true, false]) {
      const p = await seed([{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
      let server: TmaxServer | undefined;
      try {
        const before = bytesOf(p.dir);
        const server2 = new TmaxServer(join(p.tmp, "s"), true, undefined, undefined, embedded);
        if (embedded) server2.setEmbeddedMode();
        server = server2;
        process.env.HOME = p.home;
        await server2.startEditor();
        const rpc = rpcOf(server2);
        const error = await rpc("workspace-switch", { name: "typo" }).then(() => "ok", (message: Error) => message.message);
        const { itsOwn, ofTheOther } = embedded ? words.embedded : words.daemon;
        expect([error.includes("typo"), error.includes("does not exist"), error.includes(itsOwn), error.includes(ofTheOther)])
          .toEqual([true, true, true, false]);
        expect(bytesOf(p.dir)).toEqual(before);
      } finally {
        await server?.shutdown().catch(() => undefined);
        p.release();
      }
    }
  });
});

// ── Round 6: the cost of the dates (F-36), and a date carried to a buffer renamed (F-33) ──

/** One call a save made on a file to date it: its name and its path. */
type FileCall = [name: "stat" | "open" | "readFile", path: string];

/**
 * The calls on the files of the buffers, COUNTING: what the rows of the cost give the manager — it
 * takes them by its constructor (round 6). Nothing is put on `fs.promises`: what a later
 * `await import('fs/promises')` gives was fixed at the first import of the process (measured:
 * `GRADE/504/probe-r6e.test.ts`), so a function replaced there is seen by nothing.
 */
const countingFileCalls = (): { calls: BufferFileCalls; seen: () => FileCall[]; forget: () => void } => {
  const seen: FileCall[] = [];
  const counting = <Name extends keyof BufferFileCalls>(name: Name): BufferFileCalls[Name] => {
    const real = fsPromises[name] as unknown as (...args: unknown[]) => unknown;
    return ((target: unknown, ...rest: unknown[]) => {
      seen.push([name, String(target)]);
      return real(target, ...rest);
    }) as unknown as BufferFileCalls[Name];
  };
  return {
    calls: { stat: counting("stat"), open: counting("open"), readFile: counting("readFile") },
    seen: () => [...seen],
    forget: () => { seen.length = 0; },
  };
};

/** What dating a file costs: one stat, one open (is it readable), one read (is its text the buffer's). */
const dating = (file: string): FileCall[] => [["stat", file], ["open", file], ["readFile", file]];

describe("SPEC-504, round 6: the files are read only when a write goes to the disk", () => {
  test("C-6 a passage which writes nothing reads no file: two calls with the same hash make no call on the file of a buffer nor on the file of the workspace; a write makes ONE stat, ONE open and ONE readFile by buffer with a file, and reads the file of the workspace once, only when a buffer carries its date", async () => {
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
      { name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false },
    ]);
    const counting = countingFileCalls();
    try {
      const manager = new WorkspaceManager(undefined, counting.calls);
      const workspace = await load(p.home);
      const a = join(p.home, "a.txt");
      const c = join(p.home, "c.txt");
      const first = await manager.saveWithContentHash(workspace, { force: true }).run();
      if (Either.isLeft(first)) throw new Error(first.left);
      // A write: each buffer with a file is dated once. a.txt is dated first and carries no date (no earlier
      // save matched): the file of the workspace is read once, there; c.txt is dated after and takes the date of now.
      const onWrite: FileCall[] = [...dating(a), ["readFile", p.file], ...dating(c)];
      expect([first.right.saved, counting.seen()]).toEqual([true, onWrite]);
      expect([stampIn(p.file, "c.txt") === undefined, stampIn(p.file, "a.txt")]).toEqual([false, undefined]);
      counting.forget(); // the write above is not what the two passages below are judged on
      const before = bytesOf(p.dir);
      for (let passage = 0; passage < 2; passage++) {
        const again = await manager.saveWithContentHash(workspace, { lastHash: first.right.contentHash }).run();
        if (Either.isLeft(again)) throw new Error(again.left);
        expect(again.right.saved).toBe(false);
      }
      expect([counting.seen(), bytesOf(p.dir)]).toEqual([[], before]);
      // A write which is asked for reads again, once by buffer with a file.
      counting.forget();
      const forced = await manager.saveWithContentHash(workspace, { force: true }).run();
      if (Either.isLeft(forced)) throw new Error(forced.left);
      expect(counting.seen()).toEqual(onWrite);
    } finally {
      p.release();
    }
  });

  test("C-6 on the daemon: with a frame, after the write of one change, three passages of the timer with nothing changed reach the door of the save, read no file of a buffer and not the file of the workspace, and write nothing", async () => {
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
      { name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false },
    ]);
    let server: TmaxServer | undefined;
    let passages: ReturnType<typeof spyOn> | undefined;
    const counting = countingFileCalls();
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "600", debounce: "200" }, counting.calls);
      server = started;
      writeFileSync(join(p.home, "typed.txt"), "TYPED\n");
      await rpc("open", { filepath: join(p.home, "typed.txt"), frameId });
      await wait(1_500); // the debounce of the change, at 200 ms, and its write
      expect(contentOf(readFileSync(p.file, "utf8"), join(p.home, "typed.txt"))).toBe("TYPED\n");
      counting.forget(); // the write of the debounce is not what the row judges
      // What proves that the counter sees the DAEMON: a write asked for in words dates each buffer with a file once.
      expect(await rpc("workspace-save", {})).toMatchObject({ success: true });
      // a.txt is dated first and carries its date: the file of the workspace is read once, there.
      const onWrite: FileCall[] = [...dating(join(p.home, "a.txt")), ["readFile", p.file], ...dating(join(p.home, "c.txt")), ...dating(join(p.home, "typed.txt"))];
      expect(counting.seen()).toEqual(onWrite);
      counting.forget(); // the write asked for is not what the window below is judged on
      const before = bytesOf(p.dir);
      // The row sees the passages it judges: the door the timer goes through is counted (private; the row reaches it for that).
      passages = spyOn(started as unknown as { saveDirtyWorkspace: (name: string) => Promise<void> }, "saveDirtyWorkspace");
      await wait(2_000); // three passages of the timer, at 600 ms
      const counted = passages.mock.calls.length;
      passages.mockRestore();
      passages = undefined;
      expect(counted).toBeGreaterThanOrEqual(3);
      expect([counting.seen(), bytesOf(p.dir)]).toEqual([[], before]);
    } finally {
      passages?.mockRestore();
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);

  test("C-6 a buffer renamed after its load keeps the date carried for its file: the date is found by the filename of the buffer when its name changed; the load which follows says nothing", async () => {
    const p = await seed([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    try {
      const manager = new WorkspaceManager();
      const first = await manager.load("default").run();
      if (Either.isLeft(first)) throw new Error(first.left);
      expect((await manager.save(first.right).run())._tag).toBe("Right");
      const date = stampIn(p.file, "a.txt");
      expect(date).toBeDefined();
      // The buffer is edited AND renamed before the save which carries.
      const second = await manager.load("default").run();
      if (Either.isLeft(second)) throw new Error(second.left);
      const renamed = second.right;
      const rekey = <T>(map: Map<string, T>): Map<string, T> => new Map([...map].map(([key, value]) => [key === "a.txt" ? "notes" : key, value]));
      renamed.buffers = new Map([...renamed.buffers].map(([key, value]) => [key === "a.txt" ? "notes" : key, key === "a.txt" ? TextBufferImpl.create("EDITED IN THE BUFFER, UNDER ANOTHER NAME\n") : value]));
      renamed.bufferMetadata = rekey(renamed.bufferMetadata);
      renamed.bufferModeStates = rekey(renamed.bufferModeStates);
      expect((await manager.save(renamed).run())._tag).toBe("Right");
      expect([stampIn(p.file, "notes"), stampIn(p.file, "a.txt")]).toEqual([date, undefined]);
      const third = await manager.load("default").run();
      if (Either.isLeft(third)) throw new Error(third.left);
      expect([textOf(third.right, "notes"), third.right.restoreConflicts ?? [], third.right.restoreWarnings ?? []])
        .toEqual(["EDITED IN THE BUFFER, UNDER ANOTHER NAME\n", [], []]);
    } finally { p.release(); }
  });
});

// ── Round 7: the kept open made once (F-38, F-42, F-43), a file which is not a text (F-40), one file read by an open (F-41), the versions move for a text (F-39) ──

describe("SPEC-504, round 7: the kept open made once, and what it reads", () => {
  /** The words of the sentence of a kept open, the same by the two doors. */
  const SENTENCE_WORDS = "keeps a text which is not in its file";
  const sentenceOf = (name: string, filename: string): string =>
    `Buffer "${name}" ${SENTENCE_WORDS} ${filename} on disk (revert-buffer reads the disk).`;
  const q = (text: string): string => JSON.stringify(text);
  const askOf = (rpc: Rpc) => async (code: string): Promise<unknown> => rpc("eval", { code });
  const messagesOf = async (rpc: Rpc): Promise<string> => rpc("eval", { code: '(progn (buffer-switch "*Messages*") (buffer-text))' }) as Promise<string>;
  const statusOf = async (rpc: Rpc, frameId: string): Promise<string> => ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage;
  const told = [{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }];

  test("C-13, C-16 a kept open made BEFORE the first frame of its workspace (`tmax file` on a running daemon), on a buffer TOLD at the load: the status line carries the sentence of the buffers told, which names it, and the sentence of the open is in *Messages*, once", async () => {
    const p = await seed(told);
    let server: TmaxServer | undefined;
    try {
      // No frame: the open comes first, as the client of `tmax file` sends it before the TUI attaches.
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      const file = join(p.home, "a.txt");
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      const frameId = server.createFrame("client-504-r7", "tui");
      // Round 8 (F-46): the sentence of the FRAME has the status line; the sentence of the open stays where the open put it.
      expect(await statusOf(rpc, frameId)).toBe(toldSentenceOf(["a.txt"]));
      expect((await messagesOf(rpc)).split(sentenceOf("a.txt", file)).length - 1).toBe(1);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-5, C-16 a file which is not a text holds no text: its EMPTY buffer opens as before and is told nothing, at a load and at an open; a buffer of such a file which holds a text is shown and told", async () => {
    const notText = new Uint8Array([0xff, 0xfe, 0x61]);
    const p = await seed([
      { name: "bin.txt", disk: "", diskBytes: notText, content: "", modified: false },
      { name: "held.txt", disk: "", diskBytes: notText, content: "A TEXT WHICH WAS NEVER IN THAT FILE\n", modified: false },
    ]);
    let server: TmaxServer | undefined;
    try {
      // The load tells the buffer which holds a text, and not the empty one.
      const loaded = await load(p.home);
      expect([loaded.restoreConflicts ?? [], (loaded.restoreWarnings ?? []).join("\n").includes("bin.txt")]).toEqual([["held.txt"], false]);
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = askOf(rpc);
      const bin = join(p.home, "bin.txt");
      const held = join(p.home, "held.txt");
      expect(await rpc("open", { filepath: bin, frameId })).not.toMatchObject({ kept: true });
      expect((await statusOf(rpc, frameId)).includes(SENTENCE_WORDS)).toBe(false);
      await ask(`(open-file ${q(bin)})`);
      expect((await statusOf(rpc, frameId)).includes(SENTENCE_WORDS)).toBe(false);
      expect(await rpc("open", { filepath: held, frameId })).toMatchObject({ kept: true, buffer: "held.txt" });
      expect(await statusOf(rpc, frameId)).toBe(sentenceOf("held.txt", held));
      await rpc("open", { filepath: bin, frameId });
      await ask(`(open-file ${q(held)})`);
      expect(await statusOf(rpc, frameId)).toBe(sentenceOf("held.txt", held));
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-16 an open, by EITHER door, reads the file of ONE buffer, the one asked for; the first frame reads the files of the buffers told at the load, and no other", async () => {
    const p = await seed(["a.txt", "b.txt", "c.txt"].map((name) => ({ name, disk: `DISK ${name}\n`, content: `SAVED ONLY IN THE WORKSPACE ${name}\n`, modified: false })));
    let server: TmaxServer | undefined;
    const asked: string[] = [];
    // What the daemon reads through is counted, as the manager is given its calls on the files.
    const readTextOf = (filename: string): string | undefined => {
      asked.push(filename);
      try { return readFileSync(filename, "utf-8"); } catch { return undefined; }
    };
    try {
      const { rpc, server: started } = await daemonOf(p, false, false, {}, undefined, readTextOf);
      server = started;
      const fileOf = (name: string): string => join(p.home, name);
      const buffersBefore = await rpc("eval", { code: "(buffer-count)" });
      expect(await rpc("open", { filepath: fileOf("b.txt") })).toMatchObject({ kept: true, buffer: "b.txt" });
      expect(asked).toEqual([fileOf("b.txt")]);
      // Round 8 (F-48): the other door reads one file too, the one asked for, and makes no buffer.
      asked.length = 0;
      await rpc("eval", { code: `(open-file ${q(fileOf("b.txt"))})` });
      expect([asked, await rpc("eval", { code: "(buffer-current)" }), await rpc("eval", { code: "(buffer-count)" })]).toEqual([[fileOf("b.txt")], "b.txt", buffersBefore]);
      // Not on the buffer of the kept open when the frame comes: the frame asks about the buffer it shows.
      await rpc("eval", { code: '(buffer-switch "*scratch*")' });
      asked.length = 0;
      server.createFrame("client-504-r7", "tui");
      expect([...asked].sort()).toEqual(["a.txt", "b.txt", "c.txt"].map(fileOf).sort());
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-11 a write which changes no text replaces the file in place and moves no version; each write which changes a text moves them once", async () => {
    const p = await seed([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    try {
      process.env.HOME = p.home;
      const manager = new WorkspaceManager();
      // The seed left the file and its copy (the tilde), and no numbered version.
      const before = versionsOf(p.dir);
      expect(Object.keys(before)).toEqual(["default.json~"]);
      // No text changed: the file is written, the copy `~` keeps its bytes and no version appears.
      const same = await manager.load("default").run();
      if (Either.isLeft(same)) throw new Error(same.left);
      expect((await manager.save(same.right).run())._tag).toBe("Right");
      expect(versionsOf(p.dir)).toEqual(before);
      expect(contentOf(readFileSync(p.file, "utf8"), "a.txt")).toBe("SAME A\n");
      // A text changes: `~` holds the text before, and no numbered version yet.
      const one = await manager.load("default").run();
      if (Either.isLeft(one)) throw new Error(one.left);
      one.right.buffers.set("notes.txt", TextBufferImpl.create("one\n"));
      expect((await manager.save(one.right).run())._tag).toBe("Right");
      const afterOne = versionsOf(p.dir);
      // The copy of the seed moves to `.1`; what was the main file is `~`.
      expect(Object.keys(afterOne).sort()).toEqual(["default.json.1", "default.json~"]);
      // the seed held only *scratch*, which is written no more (#805): the copy holds no vehicle
      expect(contentOf(afterOne["default.json~"]!, "notes.txt")).toBeUndefined();
      expect(contentOf(afterOne["default.json.1"]!, "a.txt")).toBeUndefined();
      // A text changes again: `~` holds "one", and `.1` holds what `~` held.
      const two = await manager.load("default").run();
      if (Either.isLeft(two)) throw new Error(two.left);
      two.right.buffers.set("notes.txt", TextBufferImpl.create("two\n"));
      expect((await manager.save(two.right).run())._tag).toBe("Right");
      const afterTwo = versionsOf(p.dir);
      expect(Object.keys(afterTwo).sort()).toEqual(["default.json.1", "default.json.2", "default.json~"]);
      expect([contentOf(afterTwo["default.json~"]!, "notes.txt"), contentOf(afterTwo["default.json.1"]!, "notes.txt"), contentOf(afterTwo["default.json.2"]!, "a.txt")])
        .toEqual(["one\n", undefined, undefined]);
    } finally { p.release(); }
  });

  test("C-11 on the daemon: with a frame, the forced writes of the timer with nothing changed write the main file and move no version; one change moves them once; the exit with no change moves none", async () => {
    const p = await seed([
      { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false },
      { name: "c.txt", disk: "SAME C\n", content: "SAME C\n", modified: false },
    ]);
    let server: TmaxServer | undefined;
    try {
      // The timer is SLOWER than the forced interval (600 ms against 500): each passage is a write forced by
      // the interval. With a timer faster than it no forced write ever comes: a passage which writes nothing
      // moves `lastSavedAt` all the same (older than this piece: "Out of this piece" of the spec).
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "600", debounce: "200", maxDirty: "500" });
      server = started;
      // One change, written by the debounce: the versions hold what was there before it.
      writeFileSync(join(p.home, "typed.txt"), "TYPED\n");
      await rpc("open", { filepath: join(p.home, "typed.txt"), frameId });
      await wait(1_000);
      expect(contentOf(readFileSync(p.file, "utf8"), join(p.home, "typed.txt"))).toBe("TYPED\n");
      const before = versionsOf(p.dir);
      // The change moved the versions once: the copy of the seed is `.1`, the main file of the seed is `~`.
      expect([Object.keys(before).sort(), contentOf(before["default.json~"]!, "typed.txt"), contentOf(before["default.json.1"]!, "typed.txt")]).toEqual([["default.json.1", "default.json~"], undefined, undefined]);
      const accessedBefore = lastAccessedOf(p.file);
      // Three passages of the timer at least, each a write forced by its interval: the main file is written (its date of access moves)…
      await wait(2_000);
      expect(lastAccessedOf(p.file)).not.toBe(accessedBefore);
      // …and no version moves.
      expect(versionsOf(p.dir)).toEqual(before);
      // One change: the versions move once.
      writeFileSync(join(p.home, "again.txt"), "AGAIN\n");
      await rpc("open", { filepath: join(p.home, "again.txt"), frameId });
      await wait(1_000);
      const after = versionsOf(p.dir);
      // A buffer of a daemon is named by the path of its file.
      const typed = join(p.home, "typed.txt");
      const again = join(p.home, "again.txt");
      expect(Object.keys(after).sort()).toEqual(["default.json.1", "default.json.2", "default.json~"]);
      // The versions moved once: `~` is the main file before the change (the typed file, not the new one).
      expect([contentOf(after["default.json~"]!, again), contentOf(after["default.json~"]!, typed), contentOf(after["default.json.1"]!, typed)]).toEqual([undefined, "TYPED\n", undefined]);
      // Round 8 (F-47): the cursor moved and the view scrolled, and nothing else. A file of four lines is opened
      // first (one change more, written by the debounce); then the cursor goes to its third line and the view
      // scrolls, and two passages of the timer at least go by (each a forced write): the versions keep their
      // bytes, and the main file holds the new place.
      writeFileSync(join(p.home, "scroll.txt"), "one\ntwo\nthree\nfour\n");
      await rpc("open", { filepath: join(p.home, "scroll.txt"), frameId });
      await wait(1_000);
      const beforeTheScroll = versionsOf(p.dir);
      await rpc("eval", { code: "(progn (cursor-move 2 0) (viewport-top-set 1))" });
      await wait(1_500);
      const place = (JSON.parse(readFileSync(p.file, "utf8")) as { cursorState: { line: number; column: number }; viewportState: { top: number; left: number } });
      expect([versionsOf(p.dir), place.cursorState, place.viewportState]).toEqual([beforeTheScroll, { line: 2, column: 0 }, { top: 1, left: 0 }]);
      // The exit, with no change: they keep their bytes.
      await server.shutdown();
      server = undefined;
      expect(versionsOf(p.dir)).toEqual(beforeTheScroll);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 20_000);
});

// ── Round 8: the rules of the editor at the door of an open (F-44: a path spelled `~`; F-45: a file which is not a regular file), the status line of the first frame after a kept open (F-46), the versions move for a text alone (F-47) ──

describe("SPEC-504, round 8: the rules of the editor at the door, and the status line of the first frame", () => {
  /** The words of the sentence of a kept open, the same by the two doors. */
  const SENTENCE_WORDS = "keeps a text which is not in its file";
  const sentenceOf = (name: string, filename: string): string =>
    `Buffer "${name}" ${SENTENCE_WORDS} ${filename} on disk (revert-buffer reads the disk).`;
  const q = (text: string): string => JSON.stringify(text);
  const count = (text: string, part: string): number => text.split(part).length - 1;
  const messagesOf = async (rpc: Rpc): Promise<string> => rpc("eval", { code: '(progn (buffer-switch "*Messages*") (buffer-text))' }) as Promise<string>;
  const statusOf = async (rpc: Rpc, frameId: string): Promise<string> => ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage;
  const toldA = { name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false };
  type Main = { cursorState: unknown; viewportState: unknown; buffers: Array<{ name: string; filename?: string; content: string; cursorLine: number; majorMode?: string; modified: boolean }> };

  test("C-13, C-16 a kept open made before the first frame of a workspace which has NOTHING to say (its buffer was never told: the everyday case): the sentence of the open stays on the status line, and is in *Messages* once", async () => {
    const p = await seedEveryday([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", typed: "TYPED, NEVER SAVED TO THE FILE\n" }]);
    let server: TmaxServer | undefined;
    try {
      // No frame: the open comes first, as the client of `tmax file` sends it before the TUI attaches.
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      const file = join(p.home, "a.txt");
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      const frameId = server.createFrame("client-504-r8a", "tui");
      expect(await statusOf(rpc, frameId)).toBe(sentenceOf("a.txt", file));
      expect(count(await messagesOf(rpc), sentenceOf("a.txt", file))).toBe(1);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 a kept open made before the first frame, on a workspace with TWO buffers told: the status line names both (the sentence of the frame), and the sentence of the open is in *Messages* once", async () => {
    const p = await seed([toldA, { name: "b.txt", disk: "DISK B\n", content: "SAVED ONLY IN THE WORKSPACE B\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      const file = join(p.home, "a.txt");
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      const frameId = server.createFrame("client-504-r8b", "tui");
      expect(await statusOf(rpc, frameId)).toBe(toldSentenceOf(["a.txt", "b.txt"]));
      const messages = await messagesOf(rpc);
      // The sentence of the open is where the open put it; the sentence of the frame is not said twice.
      expect([count(messages, sentenceOf("a.txt", file)), count(messages, "Buffers that keep the text saved in the workspace")]).toEqual([1, 0]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 a daemon under --clean with a kept open made before its first frame: the status line says that the session is saved in no workspace, and the sentence of the open is in *Messages*", async () => {
    const p = await seed([toldA]);
    let server: TmaxServer | undefined;
    try {
      const server2 = new TmaxServer(join(p.tmp, "s"), true, undefined, undefined, true);
      server = server2;
      process.env.HOME = p.home;
      await server2.startEditor();
      const rpc = rpcOf(server2);
      const file = join(p.home, "typed.txt");
      writeFileSync(file, "DISK\n");
      // A buffer which keeps a text, made before any frame (as a text typed by a call would be).
      await rpc("eval", { code: `(progn (buffer-create "typed.txt") (buffer-switch "typed.txt") (set-buffer-filename ${q(file)}) (buffer-insert "TYPED BY A CALL\\n"))` });
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "typed.txt" });
      const frameId = server2.createFrame("client-504-r8e", "tui");
      expect(await statusOf(rpc, frameId)).toBe(CLEAN_SESSION_SENTENCE);
      expect(count(await messagesOf(rpc), sentenceOf("typed.txt", file))).toBe(1);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-16 a buffer whose file is spelled with ~ (made by :e ~/a.txt): when its text is the text of its file, an open by the absolute path and by the ~ path is a plain open, and the file is read under its absolute name alone", async () => {
    const p = await seed([{ name: "~/a.txt", asSpelled: "~/a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    let server: TmaxServer | undefined;
    const asked: string[] = [];
    const readTextOf = (filename: string): string | undefined => {
      asked.push(filename);
      try { return readFileSync(filename, "utf-8"); } catch { return undefined; }
    };
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" }, undefined, readTextOf);
      server = started;
      const absolute = join(p.home, "a.txt");
      for (const spelling of [absolute, "~/a.txt"]) {
        asked.length = 0;
        expect(await rpc("open", { filepath: spelling, frameId })).not.toMatchObject({ kept: true });
        // Read at the fact and at the check of the plain open: under the ABSOLUTE name every time, never under the ~.
        expect([...new Set(asked)]).toEqual([absolute]);
        expect(((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage.includes(SENTENCE_WORDS)).toBe(false);
      }
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-2, C-6, C-16 a buffer whose file is spelled with ~ and keeps a text which is not in it: the load tells it and a save writes the date of its file; an open by the absolute path, then by the ~ path, shows ONE buffer and tells, by the RPC and by open-file", async () => {
    const p = await seed([{ name: "~/a.txt", asSpelled: "~/a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      process.env.HOME = p.home;
      // The load reads the file under the name the editor reads it by: told, as any buffer which keeps a text.
      const loaded = await new WorkspaceManager().load("default").run();
      if (Either.isLeft(loaded)) throw new Error(loaded.left);
      expect(loaded.right.restoreConflicts).toEqual(["~/a.txt"]);
      // And the date of its file is written at a save which matches.
      loaded.right.buffers.set("~/a.txt", TextBufferImpl.create("DISK A\n"));
      expect((await new WorkspaceManager().save(loaded.right).run())._tag).toBe("Right");
      expect(stampIn(p.file, "~/a.txt")).toBeDefined();
      const p2 = await seed([{ name: "~/a.txt", asSpelled: "~/a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }]);
      try {
        const { rpc, frameId, server: started } = await daemonOf(p2, false, true, { autosave: "2147483647", debounce: "200" });
        server = started;
        const absolute = join(p2.home, "a.txt");
        const buffersBefore = await rpc("eval", { code: "(buffer-count)" });
        expect(await rpc("open", { filepath: absolute, frameId })).toMatchObject({ kept: true, buffer: "~/a.txt" });
        expect(await rpc("open", { filepath: "~/a.txt", frameId })).toMatchObject({ kept: true, buffer: "~/a.txt" });
        await rpc("eval", { code: '(open-file "~/a.txt")' });
        const shown = [await rpc("eval", { code: "(buffer-current)" }), await rpc("eval", { code: "(buffer-text)" }), await rpc("eval", { code: "(buffer-count)" })];
        expect(shown).toEqual(["~/a.txt", "SAVED ONLY IN THE WORKSPACE A\n", buffersBefore]);
        expect(((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage).toBe(sentenceOf("~/a.txt", "~/a.txt"));
      } finally {
        await server?.shutdown().catch(() => undefined);
        p2.release();
        server = undefined;
      }
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-5, C-16 a buffer whose file is a FOLDER (the listing of dired carries its folder): the load says nothing; an open of that folder, by the RPC and by open-file, is not kept and tells nothing, and the listing keeps its mode", async () => {
    // As dired names it: the absolute path of the folder (`set-buffer-filename real`).
    const p = await seed([{ name: "*Dired*", asSpelled: "{home}", content: "a listing of the home\n" }]);
    let server: TmaxServer | undefined;
    try {
      process.env.HOME = p.home;
      const loaded = await new WorkspaceManager().load("default").run();
      if (Either.isLeft(loaded)) throw new Error(loaded.left);
      expect([loaded.right.restoreConflicts ?? [], loaded.right.restoreWarnings ?? []]).toEqual([[], []]);
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const modeBefore = await rpc("eval", { code: '(progn (buffer-switch "*Dired*") (major-mode-get))' });
      expect(await rpc("open", { filepath: p.home, frameId })).not.toMatchObject({ kept: true });
      expect(((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage.includes(SENTENCE_WORDS)).toBe(false);
      await rpc("eval", { code: `(open-file ${q(p.home)})` });
      const after = [await rpc("eval", { code: "(buffer-current)" }), ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage.includes(SENTENCE_WORDS), await rpc("eval", { code: '(progn (buffer-switch "*Dired*") (major-mode-get))' })];
      // Not the listing is shown, no sentence is said, and the listing has the mode it had.
      expect(after).toEqual([expect.not.stringMatching(/^\*Dired\*$/), false, modeBefore]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-11 the versions move for a TEXT alone: the cursor, the view, the cursor of a buffer, a mode, the modified mark, a buffer renamed, its file renamed, an empty buffer made or killed, two buffers which exchange their texts and a buffer of the editor changed move none (the file is written all the same); a text changed, emptied or lost moves them once, and the copy holds the text", async () => {
    const p = await seed([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    try {
      process.env.HOME = p.home;
      const manager = new WorkspaceManager();
      const workspace = await new WorkspaceManager().load("default").run();
      if (Either.isLeft(workspace)) throw new Error(workspace.left);
      const ws = workspace.right;
      expect((await manager.save(ws).run())._tag).toBe("Right");
      const versions = versionsOf(p.dir);
      const main = (): Main => JSON.parse(readFileSync(p.file, "utf8")) as Main;
      const save = async (): Promise<void> => { expect((await manager.save(ws).run())._tag).toBe("Right"); };
      const a = ws.bufferMetadata.get("a.txt")!;
      // (1) the cursor alone: written (the main file holds it), and no version moves.
      ws.cursorState = { line: 0, column: 1 };
      await save();
      expect([versionsOf(p.dir), main().cursorState]).toEqual([versions, { line: 0, column: 1 }]);
      // (2) the view alone.
      ws.viewportState = { top: 1 };
      await save();
      expect([versionsOf(p.dir), main().viewportState]).toEqual([versions, { top: 1 }]);
      // (3) the cursor of a buffer alone.
      ws.bufferMetadata.set("a.txt", { ...a, cursorLine: 1 });
      await save();
      expect([versionsOf(p.dir), main().buffers.find((buffer) => buffer.name === "a.txt")!.cursorLine]).toEqual([versions, 1]);
      // (6) a mode alone, then the modified mark alone.
      ws.bufferMetadata.set("a.txt", { ...a, cursorLine: 1, majorMode: "text-mode" });
      await save();
      expect([versionsOf(p.dir), main().buffers.find((buffer) => buffer.name === "a.txt")!.majorMode]).toEqual([versions, "text-mode"]);
      ws.bufferMetadata.set("a.txt", { ...a, cursorLine: 1, majorMode: "text-mode", modified: true });
      await save();
      expect([versionsOf(p.dir), main().buffers.find((buffer) => buffer.name === "a.txt")!.modified]).toEqual([versions, true]);
      // (4) a buffer renamed (its file and its text the same): no text changed, no version moves (round 9, F-51).
      const rekey = <T>(map: Map<string, T>): Map<string, T> => new Map([...map].map(([key, value]) => [key === "a.txt" ? "notes" : key, value]));
      ws.buffers = rekey(ws.buffers);
      ws.bufferMetadata = rekey(ws.bufferMetadata);
      ws.bufferModeStates = rekey(ws.bufferModeStates);
      await save();
      // *scratch* is written no more (#805); the editor makes it again at its start, the manager does not
      expect([versionsOf(p.dir), main().buffers.map((buffer) => buffer.name)]).toEqual([versions, ["notes"]]);
      // (5) its file renamed (another file of the same text): the file is written, no version moves.
      const moved = join(p.home, "moved.txt");
      writeFileSync(moved, "SAME A\n");
      ws.bufferMetadata.set("notes", { ...ws.bufferMetadata.get("notes")!, filename: moved });
      await save();
      expect([versionsOf(p.dir), main().buffers.find((buffer) => buffer.name === "notes")!.filename]).toEqual([versions, moved]);
      // (7) an empty buffer made, then killed: no text came, no text left.
      ws.buffers.set("empty.txt", TextBufferImpl.create(""));
      ws.bufferMetadata.set("empty.txt", { name: "empty.txt", modified: false, cursorLine: 0, cursorColumn: 0 });
      await save();
      expect([versionsOf(p.dir), main().buffers.map((buffer) => buffer.name)]).toEqual([versions, ["notes", "empty.txt"]]);
      ws.buffers.delete("empty.txt");
      ws.bufferMetadata.delete("empty.txt");
      await save();
      expect([versionsOf(p.dir), main().buffers.map((buffer) => buffer.name)]).toEqual([versions, ["notes"]]);
      // (8) two buffers which exchange their texts: no text is lost — no version moves. (A text added, before: the versions moved.)
      const second = join(p.home, "second.txt");
      writeFileSync(second, "SECOND\n");
      ws.buffers.set("second.txt", TextBufferImpl.create("SECOND\n"));
      ws.bufferMetadata.set("second.txt", { name: "second.txt", filename: second, modified: false, cursorLine: 0, cursorColumn: 0 });
      await save();
      const beforeTheExchange = versionsOf(p.dir);
      expect(Object.keys(beforeTheExchange).sort()).toEqual(["default.json.1", "default.json~"]);
      ws.buffers.set("notes", TextBufferImpl.create("SECOND\n"));
      ws.buffers.set("second.txt", TextBufferImpl.create("SAME A\n"));
      await save();
      expect([versionsOf(p.dir), main().buffers.map((buffer) => buffer.content)]).toEqual([beforeTheExchange, ["SECOND\n", "SAME A\n"]]);
      // (9) a buffer of the editor (between stars, but *scratch*) changes: not the text of a person — no version moves.
      ws.buffers.set("*daemon*", TextBufferImpl.create("client-connected\n"));
      ws.bufferMetadata.set("*daemon*", { name: "*daemon*", modified: false, cursorLine: 0, cursorColumn: 0 });
      await save();
      const beforeTheLog = versionsOf(p.dir);
      ws.buffers.set("*daemon*", TextBufferImpl.create("client-connected\nclient-disconnected\n"));
      await save();
      expect([versionsOf(p.dir), main().buffers.find((buffer) => buffer.name === "*daemon*")!.content]).toEqual([beforeTheLog, "client-connected\nclient-disconnected\n"]);
      // The main file as the write in place left it: what the copy will hold after the next move.
      const mainBeforeTheChange = readFileSync(p.file, "utf8");
      // (10) a text changed: the versions move once, and the copy is the file which was there.
      ws.buffers.set("notes", TextBufferImpl.create("SAME A, CHANGED\n"));
      await save();
      const changed = versionsOf(p.dir);
      expect([Object.keys(changed).sort(), changed["default.json~"]]).toEqual([["default.json.1", "default.json.2", "default.json~"], mainBeforeTheChange]);
      // (11) a text emptied: once more; the copy holds the text the buffer had.
      ws.buffers.set("notes", TextBufferImpl.create(""));
      await save();
      const emptied = versionsOf(p.dir);
      expect([Object.keys(emptied).sort(), contentOf(emptied["default.json~"]!, "notes")]).toEqual([["default.json.1", "default.json.2", "default.json.3", "default.json~"], "SAME A, CHANGED\n"]);
    } finally { p.release(); }
  });
});

// ── Round 9: a sentence of a kept open follows its workspace (F-49), the dates read no file which has no date to take (F-50), a link in the path of a file which is not there (F-52). The versions which move for a text alone (F-51) are in the row of round 8, made true ──

describe("SPEC-504, round 9: the sentence of a kept open follows its workspace; the files no text is read from", () => {
  /** The words of the sentence of a kept open, the same by the two doors. */
  const SENTENCE_WORDS = "keeps a text which is not in its file";
  const sentenceOf = (name: string, filename: string): string =>
    `Buffer "${name}" ${SENTENCE_WORDS} ${filename} on disk (revert-buffer reads the disk).`;
  const q = (text: string): string => JSON.stringify(text);
  const statusOf = async (rpc: Rpc, frameId: string): Promise<string> => ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage;
  const evalOf = (rpc: Rpc): ((code: string) => Promise<unknown>) => async (code) => rpc("eval", { code });

  /** The everyday seed: a.txt typed after a matched save, told by nobody at a load. Its file. */
  const everyday = async (): Promise<{ p: Seeded; file: string }> => {
    const p = await seedEveryday([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", typed: "TYPED, NEVER SAVED TO THE FILE\n" }]);
    return { p, file: join(p.home, "a.txt") };
  };

  /** A buffer which keeps a text in the workspace shown, made as a text typed by a call would be: its file holds another text, or is not there at all (no `disk`). */
  const typedBuffer = async (ask: (code: string) => Promise<unknown>, name: string, file: string, disk: string | undefined, text: string): Promise<void> => {
    if (disk !== undefined) writeFileSync(file, disk);
    await ask(`(progn (buffer-create ${q(name)}) (buffer-switch ${q(name)}) (set-buffer-filename ${q(file)}) (buffer-insert ${q(text)}))`);
  };

  test("C-13, C-16 a kept open, then a switch to ANOTHER workspace (the door of the RPC), then back: that workspace carries no sentence of the first, at its first frame and at the next, and the sentence of the open is on the status line of the first frame of the workspace of the open", async () => {
    const { p, file } = await everyday();
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "other" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrameForWorkspace("client-504-r9a", "tui", "other"))).toBe("");
      // A frame of that workspace which is not its first carries no sentence of the first either.
      expect(await statusOf(rpc, server.createFrameForWorkspace("client-504-r9a1", "tui", "other"))).toBe("");
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r9a2", "tui"))).toBe(sentenceOf("a.txt", file));
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 the same, when the buffer was made the text of its file while the editor showed the other workspace: no sentence comes back", async () => {
    const { p, file } = await everyday();
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "other" })).toMatchObject({ success: true });
      writeFileSync(file, "TYPED, NEVER SAVED TO THE FILE\n");
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r9b", "tui"))).toBe("");
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13, C-16 an open which NAMES another workspace than the one shown: its sentence stays with that workspace, and is on the status line of the first frame of that workspace", async () => {
    const { p, file } = await everyday();
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "other" })).toMatchObject({ success: true });
      // For the time of the request the editor shows `default`; then it shows `other` again, with no sentence of the first on its line.
      expect(await rpc("open", { filepath: file, workspaceId: "default" })).toMatchObject({ kept: true, buffer: "a.txt" });
      expect(await statusOf(rpc, server.createFrameForWorkspace("client-504-r9c", "tui", "other"))).toBe("");
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r9c2", "tui"))).toBe(sentenceOf("a.txt", file));
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 two kept opens on two workspaces before any frame: each sentence is on the status line of the first frame of ITS workspace", async () => {
    const { p, file } = await everyday();
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      const ask = evalOf(rpc);
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      expect(await rpc("workspace-new", { name: "second" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "second" })).toMatchObject({ success: true });
      const other = join(p.home, "other.txt");
      await typedBuffer(ask, "other.txt", other, "DISK\n", "KEPT IN THE SECOND WORKSPACE\n");
      expect(await rpc("open", { filepath: other })).toMatchObject({ kept: true, buffer: "other.txt" });
      expect(await statusOf(rpc, server.createFrameForWorkspace("client-504-r9d", "tui", "second"))).toBe(sentenceOf("other.txt", other));
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r9d2", "tui"))).toBe(sentenceOf("a.txt", file));
      // And back once more: the second keeps its sentence.
      expect(await rpc("workspace-switch", { name: "second" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrameForWorkspace("client-504-r9d3", "tui", "second"))).toBe(sentenceOf("other.txt", other));
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 a workspace RENAMED while the sentence of its kept open is kept: the sentence follows the name; a workspace KILLED while its sentence is kept: a workspace made again under that name carries no sentence", async () => {
    const { p, file } = await everyday();
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      // The sentence is kept for `default` while the editor shows `third`.
      expect(await rpc("workspace-new", { name: "third" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "third" })).toMatchObject({ success: true });
      expect(await rpc("workspace-rename", { oldName: "default", newName: "renamed" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "renamed" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r9e", "tui"))).toBe(sentenceOf("a.txt", file));
      // Killed while its sentence is kept: a workspace made again under that name carries none.
      expect(await rpc("workspace-switch", { name: "third" })).toMatchObject({ success: true });
      // Its buffer is modified: the kill asks a confirmation, given here.
      expect(await rpc("workspace-kill", { name: "renamed" })).toMatchObject({ success: false, confirmationRequired: true });
      expect(await rpc("workspace-kill", { name: "renamed", confirm: true })).toMatchObject({ success: true });
      expect(await rpc("workspace-new", { name: "renamed" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "renamed" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrameForWorkspace("client-504-r9e2", "tui", "renamed"))).toBe("");
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-6 the dates read no text from a file which has no date to take: a pipe (not a regular file) is neither opened nor read — a read would wait for a writer — and the date of a file which has one is carried", async () => {
    const p = await seed([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    const calls = { stat: [] as string[], open: [] as string[], readFile: [] as string[] };
    try {
      process.env.HOME = p.home;
      // The first save dates a.txt through the real calls.
      const first = await new WorkspaceManager().load("default").run();
      if (Either.isLeft(first)) throw new Error(first.left);
      expect((await new WorkspaceManager().save(first.right).run())._tag).toBe("Right");
      const date = stampIn(p.file, "a.txt");
      expect(date).toBeDefined();
      // The second: a buffer whose file is a pipe. The calls it makes are counted; a read of the pipe is recorded and throws, as it would wait.
      const pipe = join(p.tmp, "a-pipe");
      const real = fsPromises as unknown as BufferFileCalls;
      const notARegularFile = { size: 0, mtimeMs: 0, ino: 0, isFile: () => false } as unknown as Awaited<ReturnType<typeof fsPromises.stat>>;
      const counting: BufferFileCalls = {
        stat: (async (target: Parameters<typeof fsPromises.stat>[0]) => {
          calls.stat.push(String(target));
          return target === pipe ? notARegularFile : real.stat(target);
        }) as BufferFileCalls["stat"],
        open: (async (target: Parameters<typeof fsPromises.open>[0], ...rest: unknown[]) => {
          calls.open.push(String(target));
          return (real.open as (...args: unknown[]) => unknown)(target, ...rest);
        }) as BufferFileCalls["open"],
        readFile: (async (target: Parameters<typeof fsPromises.readFile>[0], ...rest: unknown[]) => {
          calls.readFile.push(String(target));
          if (target === pipe) throw new Error("a read of a pipe waits for a writer");
          return (real.readFile as (...args: unknown[]) => unknown)(target, ...rest);
        }) as BufferFileCalls["readFile"],
      };
      const manager = new WorkspaceManager(undefined, counting);
      const second = await manager.load("default").run();
      if (Either.isLeft(second)) throw new Error(second.left);
      second.right.buffers.set("pipe.txt", TextBufferImpl.create("THE TEXT OF A BUFFER WHOSE FILE IS A PIPE\n"));
      second.right.bufferMetadata.set("pipe.txt", { name: "pipe.txt", filename: pipe, modified: false, cursorLine: 0, cursorColumn: 0 });
      second.right.bufferModeStates.set("pipe.txt", {});
      calls.stat = []; calls.open = []; calls.readFile = [];
      const saved = await manager.saveWithContentHash(second.right, { force: true }).run();
      if (Either.isLeft(saved)) throw new Error(String(saved.left));
      // Of the pipe: one stat, and nothing else.
      expect([calls.stat.filter((path) => path === pipe).length, calls.open.filter((path) => path === pipe).length, calls.readFile.filter((path) => path === pipe).length]).toEqual([1, 0, 0]);
      // a.txt is dated as before; the pipe has no date.
      expect([stampIn(p.file, "a.txt"), stampIn(p.file, "pipe.txt")]).toEqual([date, undefined]);
    } finally { p.release(); }
  });

  test("C-16 a link in the path of a file which is NOT there (typed, never saved): the buffer made by the real path and the file asked by the path through the link are one file; a link whose target is not there yet is followed", async () => {
    // The private home is made under the temp folder of the account, spelled `/var/…`: a link to `/private/var/…`.
    const p = await seed([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = evalOf(rpc);
      // A buffer made by the REAL path of a file which was typed and never saved (as `:e /private/var/…/new.md` makes one).
      await typedBuffer(ask, "new.md", join(realpathSync.native(p.home), "new.md"), undefined, "TYPED, NEVER SAVED TO ANY FILE\n");
      const buffersBefore = await ask("(buffer-count)");
      expect(await rpc("open", { filepath: join(p.home, "new.md"), frameId })).toMatchObject({ kept: true, buffer: "new.md" });
      expect([await ask("(buffer-current)"), await ask("(buffer-text)"), await ask("(buffer-count)")]).toEqual(["new.md", "TYPED, NEVER SAVED TO ANY FILE\n", buffersBefore]);
      // A link whose target is not there yet: the buffer of the link is the buffer of the target.
      symlinkSync("target.md", join(p.home, "alias.md"));
      await typedBuffer(ask, "alias.md", join(p.home, "alias.md"), undefined, "TYPED THROUGH A LINK WHICH LEADS NOWHERE\n");
      const countWithTheLink = await ask("(buffer-count)");
      expect(await rpc("open", { filepath: join(p.home, "target.md"), frameId })).toMatchObject({ kept: true, buffer: "alias.md" });
      expect([await ask("(buffer-current)"), await ask("(buffer-count)")]).toEqual(["alias.md", countWithTheLink]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });
});

// ── Round 11: every sentence of the piece follows its workspace (F-54, F-55); a cycle of links (F-53); two buffers of one file in the dates (F-56) ──

describe("SPEC-504, round 11: every sentence of the piece follows its workspace; a cycle of links; two buffers of one file", () => {
  /** The words of the sentence of a kept open, the same by the two doors. */
  const SENTENCE_WORDS = "keeps a text which is not in its file";
  const sentenceOf = (name: string, filename: string): string =>
    `Buffer "${name}" ${SENTENCE_WORDS} ${filename} on disk (revert-buffer reads the disk).`;
  const q = (text: string): string => JSON.stringify(text);
  const statusOf = async (rpc: Rpc, frameId: string): Promise<string> => ((await rpc("render-state", { frameId })) as { statusMessage: string }).statusMessage;
  const evalOf = (rpc: Rpc): ((code: string) => Promise<unknown>) => async (code) => rpc("eval", { code });
  /** A buffer of the workspace shown which keeps a text: its file holds another text (`disk`), or is not there. */
  const typedBuffer = async (ask: (code: string) => Promise<unknown>, name: string, file: string, disk: string | undefined, text: string): Promise<void> => {
    if (disk !== undefined) writeFileSync(file, disk);
    await ask(`(progn (buffer-create ${q(name)}) (buffer-switch ${q(name)}) (set-buffer-filename ${q(file)}) (buffer-insert ${q(text)}))`);
  };
  /** The everyday seed: a.txt typed after a matched save, told by nobody at a load. */
  const everyday = async (): Promise<{ p: Seeded; file: string }> => {
    const p = await seedEveryday([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", typed: "TYPED, NEVER SAVED TO THE FILE\n" }]);
    return { p, file: join(p.home, "a.txt") };
  };
  /** The seed of a workspace with ONE buffer told at its load: a.txt, whose file differs from its saved text. */
  const TOLD = [{ name: "a.txt", disk: "DISK A\n", content: "SAVED ONLY IN THE WORKSPACE A\n", modified: false }];
  const told = (): string => toldSentenceOf(["a.txt"]);

  test("C-16 a CYCLE of links which leads nowhere (`ln -s b a; ln -s a b`): a buffer made through one link of the cycle keeps its text, and an open by the other link, and by a link which leads INTO the cycle, shows that buffer by the RPC and by open-file — one name for the cycle by each door; no second buffer is made", async () => {
    const p = await seed([{ name: "a.txt", disk: "SAME A\n", content: "SAME A\n", modified: false }]);
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
      server = started;
      const ask = evalOf(rpc);
      const a = join(p.home, "loop-a");
      const b = join(p.home, "loop-b");
      const into = join(p.home, "into");
      symlinkSync("loop-b", a);
      symlinkSync("loop-a", b);
      symlinkSync("loop-a", into);
      await typedBuffer(ask, "loop-a", a, undefined, "TYPED THROUGH A LINK OF A CYCLE\n");
      const buffersBefore = await ask("(buffer-count)");
      expect([await ask("(buffer-current)"), await ask("(buffer-text)")]).toEqual(["loop-a", "TYPED THROUGH A LINK OF A CYCLE\n"]);
      const doors: Array<[string, () => Promise<unknown>]> = [
        ["the RPC, by the other link", () => rpc("open", { filepath: b, frameId })],
        ["the RPC, by a link into the cycle", () => rpc("open", { filepath: into, frameId })],
        ["open-file, by the other link", () => ask(`(open-file ${q(b)})`)],
        ["open-file, by a link into the cycle", () => ask(`(open-file ${q(into)})`)],
      ];
      for (const [door, open] of doors) {
        // Another buffer is current before each open.
        await ask('(buffer-switch "*scratch*")');
        expect([door, await ask("(buffer-current)")]).toEqual([door, "*scratch*"]);
        const answer = await open().then((value) => value, (error: Error) => `ERROR: ${error.message}`);
        expect([door, answer, await ask("(buffer-current)"), await ask("(buffer-text)"), await ask("(buffer-count)")])
          .toEqual([door, expect.anything(), "loop-a", "TYPED THROUGH A LINK OF A CYCLE\n", buffersBefore]);
      }
      // The open by the RPC answers as a kept open; the file of the buffer is the link it was made by.
      expect(await rpc("open", { filepath: b, frameId })).toMatchObject({ kept: true, buffer: "loop-a" });
      expect(await ask("(buffer-filename)")).toBe(a);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  }, 120_000);

  test("C-13 the sentence of the buffers TOLD follows its workspace at a switch, as the sentence of an open does: after a switch with a `frameId` to a workspace already framed, that frame and a frame made after carry no word of it; shown again, the workspace of the sentence has it back while its buffer keeps its text, and no more once the file holds the saved text", async () => {
    const p = await seed(TOLD);
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      const other = server.createFrameForWorkspace("client-504-r11a", "tui", "other");
      expect(await statusOf(rpc, server.createFrame("client-504-r11a0", "tui"))).toBe(told());
      expect(await rpc("workspace-switch", { name: "other", frameId: other })).toMatchObject({ success: true });
      expect([await statusOf(rpc, other), await statusOf(rpc, server.createFrameForWorkspace("client-504-r11a1", "tui", "other"))]).toEqual(["", ""]);
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r11a2", "tui"))).toBe(told());
      // The buffer no longer keeps a text which is not in its file.
      writeFileSync(join(p.home, "a.txt"), "SAVED ONLY IN THE WORKSPACE A\n");
      expect(await rpc("workspace-switch", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r11a3", "tui"))).toBe("");
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  for (const [toldAtLoad, which] of [[false, "the sentence of a kept open"], [true, "the sentence of the buffers told"]] as const) {
    test(`C-13 a sentence of the piece whose buffer LEAVES the workspace shown by a move of its window is dropped: ${which}, on the line, says nothing of the buffer after the move`, async () => {
      const p = toldAtLoad ? await seed(TOLD) : (await everyday()).p;
      const file = join(p.home, "a.txt");
      let server: TmaxServer | undefined;
      try {
        const { rpc, frameId, server: started } = await daemonOf(p, false, true, { autosave: "2147483647", debounce: "200" });
        server = started;
        // The sentence is on the line of the frame which will ask the move, and the buffer it names is the one that frame shows.
        if (!toldAtLoad) expect(await rpc("open", { filepath: file, frameId })).toMatchObject({ kept: true, buffer: "a.txt" });
        else expect(await rpc("eval", { code: '(buffer-switch "a.txt")', frameId })).toBe("a.txt");
        expect(await statusOf(rpc, frameId)).toBe(toldAtLoad ? told() : sentenceOf("a.txt", file));
        expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
        expect(await rpc("workspace-move-window", { target: "other", frameId })).toMatchObject({ success: true, moved: "a.txt" });
        // The buffer is gone from the workspace shown: the line of the same frame says nothing of it.
        expect([await evalOf(rpc)("(buffer-current)"), await statusOf(rpc, frameId)]).toEqual(["*scratch*", ""]);
      } finally {
        await server?.shutdown().catch(() => undefined);
        p.release();
      }
    });
  }

  test("C-13 the line is EMPTY between a switch and any frame: a kept open, then a switch with a `frameId` to a workspace already framed — that frame, and a frame made after, carry no word of the sentence; back in the workspace of the open, the sentence is on the line again", async () => {
    const { p, file } = await everyday();
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      const other = server.createFrameForWorkspace("client-504-r11c", "tui", "other");
      expect(await statusOf(rpc, other)).toBe("");
      // A request without a frame goes to the frame made last: one of the workspace of the open is made, so that the open is made there.
      await rpc("render-state", { frameId: server.createFrame("client-504-r11c0", "tui") });
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      expect(await rpc("workspace-switch", { name: "other", frameId: other })).toMatchObject({ success: true });
      expect([await statusOf(rpc, other), await statusOf(rpc, server.createFrameForWorkspace("client-504-r11c1", "tui", "other"))]).toEqual(["", ""]);
      expect(await rpc("workspace-switch", { name: "default" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r11c2", "tui"))).toBe(sentenceOf("a.txt", file));
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 TWO frames on one workspace: a sentence of the piece which leaves the status line leaves the line of the other frame too — a frame gives its line back to the editor at its next sync — and a sentence given back is on the line of both", async () => {
    const { p, file } = await everyday();
    let server: TmaxServer | undefined;
    try {
      const { rpc, frameId, server: started } = await daemonOf(p, false, true);
      server = started;
      expect(await rpc("open", { filepath: file, frameId })).toMatchObject({ kept: true, buffer: "a.txt" });
      // A second frame of the same workspace, as a second terminal attached to it: it takes the line as it is then.
      const second = server.createFrame("client-504-r11e", "tui");
      expect([await statusOf(rpc, frameId), await statusOf(rpc, second)]).toEqual([sentenceOf("a.txt", file), sentenceOf("a.txt", file)]);
      expect(await rpc("workspace-new", { name: "other" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "other", frameId })).toMatchObject({ success: true });
      expect([await statusOf(rpc, frameId), await statusOf(rpc, second)]).toEqual(["", ""]);
      expect(await rpc("workspace-switch", { name: "default", frameId })).toMatchObject({ success: true });
      expect([await statusOf(rpc, frameId), await statusOf(rpc, second)]).toEqual([sentenceOf("a.txt", file), sentenceOf("a.txt", file)]);
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-13 a workspace KILLED while the sentence of its kept open is kept, then made again under that name with a buffer of the same name and file which keeps its text: no sentence comes back at the switch — the sentence of the open died with the workspace", async () => {
    const { p, file } = await everyday();
    // What the workspace held at the start: a.txt typed, its file never touched.
    const saved = readFileSync(p.file, "utf8");
    let server: TmaxServer | undefined;
    try {
      const { rpc, server: started } = await daemonOf(p, false, false);
      server = started;
      expect(await rpc("open", { filepath: file })).toMatchObject({ kept: true, buffer: "a.txt" });
      expect(await rpc("workspace-new", { name: "third" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "third" })).toMatchObject({ success: true });
      expect(await rpc("workspace-rename", { oldName: "default", newName: "renamed" })).toMatchObject({ success: true });
      expect(await rpc("workspace-switch", { name: "renamed" })).toMatchObject({ success: true });
      expect(await statusOf(rpc, server.createFrame("client-504-r11d", "tui"))).toBe(sentenceOf("a.txt", file));
      expect(await rpc("workspace-switch", { name: "third" })).toMatchObject({ success: true });
      expect(await rpc("workspace-kill", { name: "renamed", confirm: true })).toMatchObject({ success: true });
      // The workspace is back under that name, as another daemon would have left it: its file of the start, under another ID.
      const again = JSON.parse(saved) as { metadata: { id: string; name: string } };
      again.metadata.id = "made-again-under-the-same-name";
      again.metadata.name = "renamed";
      writeFileSync(join(p.dir, "renamed.json"), JSON.stringify(again, null, 2));
      expect(await rpc("workspace-load", { name: "renamed" })).toMatchObject({ success: true });
      const framed = server.createFrameForWorkspace("client-504-r11d1", "tui", "renamed");
      expect(await rpc("workspace-switch", { name: "renamed", frameId: framed })).toMatchObject({ success: true });
      expect(await statusOf(rpc, framed)).toBe("");
    } finally {
      await server?.shutdown().catch(() => undefined);
      p.release();
    }
  });

  test("C-6 two buffers of ONE file in the dates: a buffer renamed since the last save carries its OWN date (the entry of that file whose name is no more a buffer); a SECOND buffer of that file, which no save matched, carries none and the load tells it; two buffers of that file renamed at once carry none (which was which cannot be known)", async () => {
    const one = "{home}/one.txt";
    const p = await seed([{ name: "a.txt", asSpelled: one, content: "ONE\n" }, { name: "b.txt", asSpelled: one, content: "ONE\n" }]);
    try {
      const file = join(p.home, "one.txt");
      writeFileSync(file, "ONE\n");
      const now = statSync(file);
      const real = { size: now.size, mtimeMs: now.mtimeMs, ino: now.ino };
      const other = { size: real.size + 1, mtimeMs: real.mtimeMs + 1, ino: real.ino };
      // The file of the workspace as two matched saves leave it when the file moved between them (written by hand: the two dates differ).
      const data = JSON.parse(readFileSync(p.file, "utf8")) as { buffers: Array<{ name: string; fileStamp?: Stamp }> };
      const entryOf = (name: string): { name: string; fileStamp?: Stamp } => {
        const entry = data.buffers.find((buffer) => buffer.name === name);
        if (!entry) throw new Error(`no buffer ${name} in the file of the workspace`);
        return entry;
      };
      entryOf("a.txt").fileStamp = real;
      entryOf("b.txt").fileStamp = other;
      writeFileSync(p.file, JSON.stringify(data, null, 2));
      process.env.HOME = p.home;
      const manager = new WorkspaceManager();
      const run = async (workspace: WorkspaceState): Promise<void> => {
        const saved = await manager.save(workspace).run();
        if (Either.isLeft(saved)) throw new Error(saved.left);
      };
      const rekey = <T>(map: Map<string, T>, from: string, to: string): Map<string, T> => new Map([...map].map(([key, value]) => [key === from ? to : key, value]));
      const rename = (workspace: WorkspaceState, from: string, to: string, text: string): void => {
        workspace.buffers = new Map([...rekey(workspace.buffers, from, to)].map(([key, value]) => [key, key === to ? TextBufferImpl.create(text) : value]));
        workspace.bufferMetadata = rekey(workspace.bufferMetadata, from, to);
        workspace.bufferModeStates = rekey(workspace.bufferModeStates, from, to);
      };
      const second = await manager.load("default").run();
      if (Either.isLeft(second)) throw new Error(second.left);
      // (1) b.txt is renamed and edited. The entry of a.txt, with the other date, comes first in the file.
      rename(second.right, "b.txt", "notes", "EDITED IN THE BUFFER, UNDER ANOTHER NAME\n");
      await run(second.right);
      expect([stampIn(p.file, "notes"), stampIn(p.file, "a.txt")]).toEqual([other, real]);
      // (2) A second buffer of the same file, typed and never saved to it.
      const third = await manager.load("default").run();
      if (Either.isLeft(third)) throw new Error(third.left);
      third.right.buffers.set("second.txt", TextBufferImpl.create("TYPED IN A SECOND BUFFER OF THE SAME FILE\n"));
      third.right.bufferMetadata.set("second.txt", { name: "second.txt", filename: file, modified: true, cursorLine: 0, cursorColumn: 0 });
      third.right.bufferModeStates.set("second.txt", {});
      await run(third.right);
      expect([stampIn(p.file, "second.txt"), stampIn(p.file, "notes")]).toEqual([undefined, other]);
      const fourth = await manager.load("default").run();
      if (Either.isLeft(fourth)) throw new Error(fourth.left);
      expect([...(fourth.right.restoreConflicts ?? [])].sort()).toEqual(["notes", "second.txt"]);
      // (3) Two buffers of that file renamed at once: which entry was which cannot be known; both are told at the load.
      rename(fourth.right, "a.txt", "p.txt", "EDITED IN P\n");
      rename(fourth.right, "notes", "q.txt", "EDITED IN THE BUFFER, UNDER ANOTHER NAME\n");
      await run(fourth.right);
      expect([stampIn(p.file, "p.txt"), stampIn(p.file, "q.txt"), stampIn(p.file, "second.txt")]).toEqual([undefined, undefined, undefined]);
      const fifth = await manager.load("default").run();
      if (Either.isLeft(fifth)) throw new Error(fifth.left);
      expect([...(fifth.right.restoreConflicts ?? [])].sort()).toEqual(["p.txt", "q.txt", "second.txt"]);
    } finally { p.release(); }
  });
});
