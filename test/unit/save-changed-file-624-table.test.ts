import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join } from "node:path";
import { Editor } from "../../src/editor/editor.ts";
import { Either } from "../../src/utils/task-either.ts";
import { TerminalIOImpl } from "../../src/core/terminal.ts";
import { FileSystemImpl } from "../../src/core/filesystem.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { createEditingHandlers } from "../../src/server/rpc/handlers/editing.ts";
import type { ServerContext } from "../../src/server/rpc/handlers/context.ts";

// SPEC-624 (#624), the TABLE file. The server of a daemon and the embedded editor, in this process. Every row
// has a REAL private home folder and a private temp folder (the `.gitconfig` of the account copied in), and
// HOME, TMPDIR and the path of the message log point at them until the row ends. No row reads or writes the
// home, the temp folder or the log of the account.

const ACCOUNT_HOME = process.env.HOME;
/** Read once: a row points TMPDIR at its own folder and removes it at its end. */
const SYSTEM_TMP = tmpdir();
const SETTINGS = ["HOME", "TMPDIR", "TMAX_LOG_PATH", "TMAX_WORKSPACE_AUTOSAVE_MS", "TMAX_WORKSPACE_DEBOUNCE_MS"] as const;
const BEFORE: Partial<Record<(typeof SETTINGS)[number], string | undefined>> = {};
for (const key of SETTINGS) BEFORE[key] = process.env[key];

beforeAll(() => {
  // No timer of the workspace writes during a row.
  process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
  process.env.TMAX_WORKSPACE_DEBOUNCE_MS = "2147483647";
});
afterAll(() => {
  for (const key of SETTINGS) {
    if (BEFORE[key] === undefined) delete process.env[key];
    else process.env[key] = BEFORE[key];
  }
});

const PREFIX = { home: "s6th-", tmp: "s6tt-" } as const;
interface Places { home: string; tmp: string }
/** A private home and a private temp folder for one row, with short names. */
const privatePlaces = (): Places => {
  const home = mkdtempSync(join(SYSTEM_TMP, PREFIX.home));
  const tmp = mkdtempSync(join(SYSTEM_TMP, PREFIX.tmp));
  const gitconfig = join(ACCOUNT_HOME ?? "/", ".gitconfig");
  if (existsSync(gitconfig)) copyFileSync(gitconfig, join(home, ".gitconfig"));
  process.env.HOME = home;
  process.env.TMPDIR = tmp;
  process.env.TMAX_LOG_PATH = join(tmp, "messages.jsonl");
  return { home, tmp };
};
/** Remove the two folders of a row: only paths this file made. */
const release = (p: Places): void => {
  if (!own(p.home, "home") || !own(p.tmp, "tmp")) throw new Error(`not the folders of this file: ${p.home}, ${p.tmp}`);
  rmSync(p.home, { recursive: true, force: true });
  rmSync(p.tmp, { recursive: true, force: true });
};
const own = (path: string, kind: keyof typeof PREFIX): boolean =>
  isAbsolute(path) && dirname(path) === SYSTEM_TMP && path !== SYSTEM_TMP && basename(path).startsWith(PREFIX[kind]);

const ORIGINAL = "ORIGINAL\n";
const OTHER = "WRITTEN BY ANOTHER PROGRAM\n";
const REFUSED = "File changed on disk since open — use :w! to force";

interface Saved { name: string; disk?: string; content: string; modified?: boolean; dated?: boolean }
/** A saved workspace of the given name under the home of the row: each file written, each file buffer dated unless `dated` is false. */
const seedWorkspace = (p: Places, name: string, buffers: Saved[]): void => {
  const dir = join(p.home, ".config/tmax/workspaces");
  mkdirSync(dir, { recursive: true });
  const now = new Date().toISOString();
  for (const b of buffers) if (b.disk !== undefined) writeFileSync(join(p.home, b.name), b.disk);
  const file = join(dir, `${name}.json`);
  writeFileSync(file, JSON.stringify({
    metadata: { id: name === "default" ? "11111111-1111-4111-8111-111111111111" : "22222222-2222-4222-8222-222222222222", name, createdAt: now, lastAccessed: now, formatVersion: 1 },
    buffers: buffers.map((b) => {
      const path = join(p.home, b.name);
      const stamp = b.disk === undefined ? undefined : statSync(path);
      return {
        name: b.name, filename: b.disk === undefined ? undefined : path, content: b.content, modified: b.modified ?? false, majorMode: "text-mode", cursorLine: 0, cursorColumn: 0,
        ...(stamp === undefined || b.dated === false ? {} : { fileStamp: { size: stamp.size, mtimeMs: stamp.mtimeMs, ino: stamp.ino } }),
      };
    }),
    windows: [{ id: "window-main", bufferName: buffers[0]?.name ?? "*scratch*", cursorLine: 0, cursorColumn: 0, viewportTop: 0, viewportLeft: 0 }],
    tabs: [], cursorState: { line: 0, column: 0 }, viewportState: { top: 0 }, currentBufferName: buffers[0]?.name ?? "*scratch*",
  }, null, 2));
};

/** Another program writes a file: its text, and its time put two seconds ahead. The time of the file is answered. */
const anotherProgramWrites = (path: string, text: string): number => {
  writeFileSync(path, text);
  const later = new Date(Date.now() + 2000);
  utimesSync(path, later, later);
  return statSync(path).mtimeMs;
};
const untitled = (path: string, mtime: number): unknown[] => [readFileSync(path, "utf8"), statSync(path).mtimeMs === mtime];

interface Row { editor: ServerContext["editor"]; server: TmaxServer; p: Places; handlers: ReturnType<typeof createEditingHandlers>; json: (code: string) => Promise<unknown> }
/**
 * A daemon in this process on the private folders of the row, started as the entry starts one (`startEditor`:
 * the workspace of the start, then the bindings, then the init file). `embedded` is the editor of a terminal:
 * a file of `ORIGINAL` is opened at `file` BEFORE the start, as the entry opens the file of its command line,
 * and the embedded editor brings no workspace back. `workspaces` are saved under the home before the start;
 * `beforeStart` runs between that and the start (another program at work while the daemon is down). The
 * server is shut down on every way out, then the two folders are removed.
 */
const withServer = async (options: { embedded?: boolean; file?: string; workspaces?: Array<{ name: string; buffers: Saved[] }>; beforeStart?: (p: Places) => void }, run_: (row: Row) => Promise<void>): Promise<void> => {
  const p = privatePlaces();
  let server: TmaxServer | undefined;
  try {
    for (const workspace of options.workspaces ?? []) seedWorkspace(p, workspace.name, workspace.buffers);
    options.beforeStart?.(p);
    let own: Editor | undefined;
    if (options.embedded) {
      own = new Editor(new TerminalIOImpl(true), new FileSystemImpl());
      // `file` is a name under the home of the row.
      const opened = options.file === undefined ? undefined : join(p.home, options.file);
      if (opened !== undefined) {
        writeFileSync(opened, ORIGINAL);
        await own.openOrCreateFile(opened);
      }
      server = new TmaxServer(join(p.tmp, "s"), true, own, undefined, true);
      server.setEmbeddedMode();
    } else {
      server = new TmaxServer(join(p.tmp, "s"), true, undefined, undefined, false);
    }
    await server.startEditor();
    const live = server;
    const ctx = (live as unknown as { serverContext: () => ServerContext }).serverContext();
    const json = async (code: string): Promise<unknown> => {
      const result = await ctx.editor.getInterpreter().executeAsync!(code);
      if (Either.isLeft(result)) throw new Error(`T-Lisp failed: ${code}: ${JSON.stringify(result.left)}`);
      return JSON.parse(JSON.stringify(ctx.tlispValueToJson(result.right)));
    };
    await run_({ editor: ctx.editor, server: live, p, handlers: createEditingHandlers(ctx), json });
  } finally {
    await server?.shutdown().catch(() => undefined);
    release(p);
    void own;
  }
};

const keys = async (editor: Row["editor"], sequence: string[]): Promise<void> => {
  for (const key of sequence) await editor.handleKey(key);
};
const said = (editor: Row["editor"]): string => editor.getState().statusMessage ?? "";
/** `i X Escape`: the buffer is typed into and modified. */
const typeX = async (editor: Row["editor"], letter = "X"): Promise<void> => { await keys(editor, ["i", letter, "\x1b"]); };
const W = [":", "w", "\r"];
/** Wait until the line says something else than what it says now (a door which writes without waiting). */
const lineChanges = async (editor: Row["editor"], from: string): Promise<string> => {
  for (let tries = 0; tries < 100 && said(editor) === from; tries++) await Bun.sleep(10);
  return said(editor);
};

describe("SPEC-624, the table: the server of a daemon and the editor of a terminal in this process", () => {
  test("C-1 the open at the start of the editor of a terminal: the file was opened before the bindings could record it; the file changes on the disk; i X, then :w is refused", async () => {
    await withServer({ embedded: true, file: "a.txt" }, async ({ editor, p }) => {
      const file = join(p.home, "a.txt");
      const mtime = anotherProgramWrites(file, OTHER);
      await typeX(editor);
      await keys(editor, W);
      expect([editor.getState().currentFilename, ...untitled(file, mtime), said(editor)]).toEqual([file, OTHER, true, REFUSED]);
    });
  }, 30_000);

  test("C-1 the RPC open: the buffer knows its file; i X, then :w is refused; (save-buffer) answers nil", async () => {
    await withServer({}, async ({ editor, handlers, json, p }) => {
      const file = join(p.home, "a.txt");
      writeFileSync(file, ORIGINAL);
      await handlers.open({ filepath: file });
      const mtime = anotherProgramWrites(file, OTHER);
      await typeX(editor);
      await keys(editor, W);
      expect([...untitled(file, mtime), said(editor)]).toEqual([OTHER, true, REFUSED]);
      expect([await json("(save-buffer)"), ...untitled(file, mtime)]).toEqual([null, OTHER, true]);
    });
  }, 30_000);

  test("C-1, C-7 the RPC open of a file which is not there yet; another program makes it; i X, then :w is refused and the file of the other program is there", async () => {
    await withServer({}, async ({ editor, handlers, json, p }) => {
      const file = join(p.home, "new.txt");
      await handlers.open({ filepath: file });
      await typeX(editor);
      const mtime = anotherProgramWrites(file, OTHER);
      await keys(editor, W);
      expect([editor.getState().currentFilename, ...untitled(file, mtime), said(editor), await json("(save-buffer)")]).toEqual([file, OTHER, true, REFUSED, null]);
    });
  }, 30_000);

  test("C-2 save-buffer answers the path when it wrote, nil when it refused, and nil with the words when the buffer has no file", async () => {
    await withServer({}, async ({ editor, handlers, json, p }) => {
      const file = join(p.home, "a.txt");
      writeFileSync(file, ORIGINAL);
      await handlers.open({ filepath: file });
      await typeX(editor);
      const time = statSync(file).mtimeMs;
      expect([await json("(save-buffer)"), readFileSync(file, "utf8") !== ORIGINAL, statSync(file).mtimeMs !== time]).toEqual([file, true, true]);
      anotherProgramWrites(file, OTHER);
      const mtime = statSync(file).mtimeMs;
      expect([await json("(save-buffer)"), ...untitled(file, mtime)]).toEqual([null, OTHER, true]);
      await json('(buffer-switch "*scratch*")');
      expect([await json("(save-buffer)"), said(editor)]).toEqual([null, "Buffer has no associated file"]);
    });
  }, 30_000);

  test("C-8 a workspace shown again does not make its buffers forget what they know: the file changed while the workspace was left; :w is refused when it is shown again", async () => {
    await withServer({ workspaces: [{ name: "default", buffers: [{ name: "a.txt", disk: ORIGINAL, content: ORIGINAL }] }, { name: "other", buffers: [{ name: "n.txt", disk: "NONE\n", content: "NONE\n" }] }] }, async ({ editor, json, p }) => {
      const file = join(p.home, "a.txt");
      await typeX(editor);
      const mtime = anotherProgramWrites(file, OTHER);
      await json('(workspace-switch "other")');
      await json('(workspace-switch "default")');
      expect([editor.getState().currentBufferName, editor.getState().currentFilename]).toEqual(["a.txt", file]);
      await keys(editor, W);
      expect([...untitled(file, mtime), said(editor)]).toEqual([OTHER, true, REFUSED]);
    });
  }, 30_000);

  test("C-8 a record with no date: a modified buffer whose file did not change saves; a change of the file after the load is refused", async () => {
    await withServer({ workspaces: [{ name: "default", buffers: [{ name: "a.txt", disk: ORIGINAL, content: "TYPED BEFORE THE STOP\n", modified: true, dated: false }] }] }, async ({ editor, p }) => {
      const file = join(p.home, "a.txt");
      await keys(editor, W);
      expect([readFileSync(file, "utf8"), said(editor)]).toEqual(["TYPED BEFORE THE STOP\n", `Saved ${file}`]);
      anotherProgramWrites(file, OTHER);
      const mtime = statSync(file).mtimeMs;
      await typeX(editor, "Y");
      await keys(editor, W);
      expect([...untitled(file, mtime), said(editor)]).toEqual([OTHER, true, REFUSED]);
    });
  }, 30_000);

  test("C-8 a buffer whose record holds a date and whose file changed while the daemon was down is refused until revert-buffer reads the disk; then :w writes", async () => {
    await withServer({
      workspaces: [{ name: "default", buffers: [{ name: "a.txt", disk: ORIGINAL, content: "TYPED BEFORE THE STOP\n", modified: true }] }],
      // Another program writes the file between the save of the workspace and the start of the daemon.
      beforeStart: (p) => { anotherProgramWrites(join(p.home, "a.txt"), OTHER); },
    }, async ({ editor, json, p }) => {
      const file = join(p.home, "a.txt");
      const mtime = statSync(file).mtimeMs;
      expect([await json("(save-buffer)"), ...untitled(file, mtime), said(editor)]).toEqual([null, OTHER, true, REFUSED]);
      await json("(revert-buffer)");
      expect(await json("(buffer-text)")).toBe(OTHER);
      await keys(editor, W);
      expect([readFileSync(file, "utf8"), statSync(file).mtimeMs !== mtime, said(editor)]).toEqual([OTHER, true, `Saved ${file}`]);
    });
  }, 30_000);

  test("C-9 the doors of TypeScript answer as the file was written or not: the RPC save-file is rejected with the words of the refusal; the RPC command save-buffer answers a failure with them; (file-save) puts them on the line", async () => {
    await withServer({}, async ({ editor, handlers, json, p }) => {
      const file = join(p.home, "a.txt");
      writeFileSync(file, ORIGINAL);
      await handlers.open({ filepath: file });
      await typeX(editor);
      const mtime = anotherProgramWrites(file, OTHER);
      const refused = async (ask: () => Promise<unknown>): Promise<string> => { try { await ask(); return "answered"; } catch (error) { return error instanceof Error ? error.message : String(error); } };
      expect([await refused(() => handlers["save-file"]({})), await refused(() => handlers["save-file"]({ filename: file }))]).toEqual([REFUSED, REFUSED]);
      expect(await handlers.command({ command: "save-buffer" })).toEqual({ success: false, error: REFUSED });
      await json("(file-save)");
      const line = await lineChanges(editor, "saving...");
      expect([...untitled(file, mtime), line]).toEqual([OTHER, true, REFUSED]);
      // A buffer with no file: the same doors say that nothing was written.
      await json('(buffer-switch "*scratch*")');
      expect([await refused(() => handlers.command({ command: "save-buffer" })), await refused(() => handlers["save-file"]({}))]).toEqual(["No file to save", "No filename to save to (open a file or provide a filename param)"]);
    });
  }, 30_000);
});
