/**
 * @file file-ops.ts
 * @description File operations for T-Lisp editor API
 */

import * as fs from 'fs';
import { randomBytes } from 'node:crypto';
import { dirname, isAbsolute, join, parse, relative, sep } from 'path';
import type { EvalContext, TLispValue, TLispFunctionImpl } from "../../tlisp/types.ts";
import { createNil, createNumber, createString, createBoolean, createList, createSymbol, createHashmap, createPromise } from "../../tlisp/values.ts";
import { Either } from "../../utils/task-either.ts";
import { validateArgsCount, validateArgType } from "../../utils/validation.ts";
import { createValidationError } from "../../error/types.ts";
import { AppError } from "../../error/types.ts";
import { isAsyncMode } from "../../tlisp/async.ts";
import { runModel, setModelField, type EditorModelAccess } from "./state-context.ts";
import { withoutLoneHalves } from "../../core/character-units.ts";

/**
 * T-Lisp function implementation that returns Either for error handling
 */
export type TLispFunctionWithEither = (args: TLispValue[]) => Either<AppError, TLispValue>;

function fsRuntimeError(operation: string, path: string, error: unknown): AppError {
  const message = error instanceof Error ? error.message : String(error);
  return {
    type: "EvalError",
    variant: "RuntimeError",
    message: `${operation}: ${message}`,
    details: { operation, path, error: message },
  };
}

/**
 * Expand a leading `~` to $HOME for every path-taking builtin (#275).
 * read-file-content always did this inline; the write/mkdir/stat ops did not,
 * so the same path string resolved differently per op — a `~/journal` dir
 * read from $HOME but wrote into a literal `./~/`. Non-`~` paths are
 * byte-identical (regex no-op). Trailing `~` (backup suffix in file-copy)
 * is untouched — only the LEADING tilde is a home reference.
 */
/**
 * Where a destination of a copy leads (#369), read component by component
 * as the kernel reads it — the rule of #376 for what a path names.
 *
 * - Every component is read in order: a link is followed as soon as the
 *   path reaches it, and a `..` after it is the parent of what the path
 *   has reached by then.
 * - `.` and `..` need a folder before them. After a component that is
 *   not there they are no path at all (the kernel answers ENOENT); after
 *   a plain file, ENOTDIR.
 * - From the first component that is not there, the rest is kept as
 *   written: those are the folders a copy of a folder may make.
 * - An entry that is there but leads nowhere (a dead link, a loop), or a
 *   folder that cannot be read, is a dead end: not a missing component.
 * - The last name is never followed (a link of that name is a taken
 *   destination, not a folder to write into).
 *
 * `path.resolve` and `path.join` on the whole path are not used: both
 * fold `..` on the written characters and would name another folder.
 */
export type Destination =
  /** No entry has that name. `parents` are the folders of the written path that do not exist, the outermost first. */
  | { kind: "free"; target: string; parents: string[]; folderAsked: boolean }
  /** An entry has that name: a file, a folder, or a link (also one that leads nowhere). */
  | { kind: "taken"; target: string }
  /** The kernel would refuse the path itself. */
  | { kind: "noPath"; code: string };

function codeOf(error: unknown): string {
  return (error as NodeJS.ErrnoException)?.code ?? String(error);
}

export function readDestination(dest: string): Destination {
  const absolute = isAbsolute(dest) ? dest : `${process.cwd()}${sep}${dest}`;
  const root = parse(absolute).root;
  const names = absolute.slice(root.length).split(sep).filter((part) => part !== "");
  const last = names[names.length - 1];
  const isFolder = (path: string): boolean => {
    try { return fs.statSync(path).isDirectory(); } catch { return false; }
  };
  let current = root;
  let missing = false;
  const parents: string[] = [];
  for (const part of names.slice(0, -1)) {
    if (part === "." || part === "..") {
      if (missing) return { kind: "noPath", code: "ENOENT" };
      if (!isFolder(current)) return { kind: "noPath", code: "ENOTDIR" };
      if (part === "..") current = dirname(current);
      continue;
    }
    const next = join(current, part);
    if (missing) {
      parents.push(next);
      current = next;
      continue;
    }
    try {
      fs.lstatSync(next);
    } catch (error) {
      if (codeOf(error) !== "ENOENT") return { kind: "noPath", code: codeOf(error) };
      missing = true;
      parents.push(next);
      current = next;
      continue;
    }
    // The real name of the component: a link is followed, and on a disk that
    // tells `SRC` from `src` by nothing, the name it has there.
    try {
      current = fs.realpathSync.native(next);
    } catch (error) {
      return { kind: "noPath", code: codeOf(error) };
    }
  }
  if (last === undefined) return { kind: "taken", target: root };
  if (last === "." || last === "..") {
    if (missing) return { kind: "noPath", code: "ENOENT" };
    if (!isFolder(current)) return { kind: "noPath", code: "ENOTDIR" };
    return { kind: "taken", target: last === ".." ? dirname(current) : current };
  }
  // No `..` can follow a missing component here, so `join` folds nothing.
  const target = join(current, last);
  const folderAsked = /\/$/.test(dest);
  if (missing) return { kind: "free", target, parents, folderAsked };
  let entry: fs.Stats;
  try {
    entry = fs.lstatSync(target);
  } catch (error) {
    if (codeOf(error) === "ENOENT") return { kind: "free", target, parents, folderAsked };
    return { kind: "noPath", code: codeOf(error) };
  }
  // A trailing separator asks for a FOLDER. Measured on macOS: `stat` of a
  // plain file written with one answers ENOTDIR; of a link that leads
  // nowhere, ENOENT; of a link to a plain file, the file itself. The
  // reader answers as `stat` does; in every case an entry has the name.
  if (folderAsked) {
    if (entry.isSymbolicLink()) {
      try {
        fs.statSync(target);
      } catch (error) {
        return { kind: "noPath", code: codeOf(error) };
      }
    } else if (!entry.isDirectory()) {
      return { kind: "noPath", code: "ENOTDIR" };
    }
  }
  return { kind: "taken", target };
}

/**
 * #369: is `dest` the source itself or inside it — judged on where both
 * really lead, so a link on the way is seen. `..` and `../x` leave the
 * source; a folder merely NAMED `..hidden` is inside it.
 */
function destinationInsideSource(source: string, dest: string): boolean {
  const rel = relative(source, dest);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
}

// ── #369: how a copy is made ───────────────────────────────────────────────
//
// One procedure decides every call (`copySteps`): what is made, in what
// order the bytes are read and written, and what the undo does. Two
// drivers perform the calls, one with the synchronous functions of `fs`
// and one with the promise functions; neither decides anything. A test
// can act before any call, or answer for it (`CopyHooks`).
//
// Three rules:
//
// 1. NO ENTRY IS WRITTEN OVER. Every entry of the copy is made by a call
//    that refuses a taken name in the kernel: `mkdir` for a folder,
//    `open` with `wx` for a file, `symlink` for a link. The copy has no
//    call that moves anything onto a name and none that copies onto a
//    name: there is no look before a write that another process could
//    slip an entry into.
// 2. EVERY ENTRY MADE IS WRITTEN DOWN FIRST (`note`), before the call
//    that identifies it — WITH ITS NAME: the undo looks at that name
//    only. An entry whose identity was not read is not removed, and its
//    name is reported. An entry is removed only while the entry at its
//    name is still the one the copy made (same device, inode and time of
//    birth); an entry somebody else put at the name is left alone, and
//    so is whatever somebody put into a folder of the copy. An entry of
//    the copy that somebody else moved to another name is not found and
//    not named (`CopyOutcome`).
// 3. THE MODE OF A MADE FOLDER IS PUT ON THROUGH A DESCRIPTOR of that
//    folder (`modeOf`): the folder is opened, identified through the
//    descriptor, and changed through the same descriptor — so the folder
//    changed is the folder identified, whatever sits at the name later.
//    A file is identified and given its mode through the descriptor its
//    own `open` gave.
// 4. A SOURCE ENTRY IS FOUND TO BE THE ENTRY IT WAS SEEN TO BE before
//    anything is made from it (`fill`): it is looked at, opened as what
//    it was seen to be (a link not followed), and identified through the
//    descriptor. Is it another entry, the copy fails. A file is read
//    through that same descriptor.
//
// What is left to the name of a path, and said in ADR-0331 — of the copy:
// (a) a folder or a link is identified in the call after the call that
// makes it — one removed and replaced in that instant is taken for the
// copy's; (b) a child is reached through the name of its parent — a
// parent replaced in the meantime is filled; (c) "is it still my entry"
// and "remove it" are two calls (`unlink` and `rmdir` work by name only)
// — an entry replaced between them is removed. A folder that is not
// empty is never removed (`rmdir` refuses it). Of the source: (d) its
// root is resolved by name before the first look; (e) the children of a
// folder of it are listed through its name (`readdir` works by name
// only), and each child is looked at through that name; (f) a link of it
// is read by name — looked at, read, looked at again; (g) a file of it
// changed in place while it is read is copied as it changes.

/** One entry of a tree: what tells it from another entry at the same name. */
export interface Entry {
  dev: number;
  ino: number;
  born: number;
  folder: boolean;
  link: boolean;
  file: boolean;
  mode: number;
}

/** An open file or folder of the copy: its descriptor, and its handle under the asynchronous driver. */
export interface Opened {
  fd: number;
  handle?: fs.promises.FileHandle;
}

/** One call the copy makes. A driver performs it; a hook can act before it or answer for it. */
export type CopyOp =
  | { op: "mkdir"; path: string; mode: number }
  | { op: "opendir"; path: string }
  | { op: "open"; path: string; mode: number }
  | { op: "fdentry"; file: Opened }
  | { op: "fchmod"; file: Opened; mode: number }
  | { op: "close"; file: Opened }
  | { op: "link"; text: string; to: string }
  | { op: "openSource"; path: string; folder: boolean }
  | { op: "read"; source: Opened; block: Buffer }
  | { op: "write"; file: Opened; block: Buffer; offset: number; length: number }
  | { op: "readdir"; path: string }
  | { op: "lstat"; path: string }
  | { op: "readlink"; path: string }
  | { op: "unlink"; path: string }
  | { op: "rmdir"; path: string };

/**
 * What a copy ended in. `residue` names the RECORDED NAMES of the copy at
 * which an entry stayed or could not be told from another's — the undo
 * looks at those names only: an entry of the copy moved by somebody else
 * to another name is not found, and an empty `residue` does not say that
 * no entry of the copy remains elsewhere. `reason` says why the copy was
 * refused (an entry of the source the copy cannot make).
 */
export type CopyOutcome = { ok: true } | { ok: false; residue: string[]; reason?: string };

export interface CopyHooks {
  /** Called before each call of the copy. What it throws is that call's failure. */
  before?(op: CopyOp): void | Promise<void>;
  /**
   * Answers FOR a call: returns what the call is to answer. `perform` is
   * the real call — a value under the synchronous driver, a promise under
   * the asynchronous one (a hook that needs its value awaits it there).
   */
  answer?(op: CopyOp, perform: () => unknown): unknown;
}

/**
 * Hooks every copy made by the primitive runs with. For the tests: they
 * are the only way to make the primitive answer a copy that left
 * something behind, so that the primitive and the command can be asked
 * what they say about it. Nothing sets them outside a test.
 */
export const copyHooks: CopyHooks = {};

/** An entry this copy made. `id` is null when its identity was not read. */
interface Made {
  path: string;
  id: Entry | null;
  folder: boolean;
  /** For a folder that copies one: the mode of that folder, put on when its content is in. */
  finalMode?: number;
}

function sameEntry(a: Entry, b: Entry): boolean {
  return a.dev === b.dev && a.ino === b.ino && a.born === b.born;
}

type Steps = Generator<CopyOp, CopyOutcome, unknown>;

/**
 * Copy `source` (a real path) to `target` (a name no entry has), making
 * the folders of `parents` first. The source is a folder when
 * `sourceIsFolder`. Yields every call in order; a failed call is thrown
 * back in (`Generator.throw`), and the undo follows — at the recorded
 * names of the copy (`CopyOutcome`).
 */
export function* copySteps(source: string, target: string, sourceIsFolder: boolean, parents: string[] = []): Steps {
  const made: Made[] = [];
  try {
    for (const parent of parents) {
      try {
        yield { op: "mkdir", path: parent, mode: 0o755 };
      } catch (error) {
        // Made by somebody else in the meantime: there, and not ours to remove.
        if (codeOf(error) === "EEXIST") continue;
        throw error;
      }
      yield* note(made, { path: parent, id: null, folder: true });
    }
    yield* fill(source, target, sourceIsFolder, made, true);
    // The folders get the mode of the folders they copy, the deepest first, once they are full.
    for (const entry of [...made].reverse()) {
      if (entry.finalMode === undefined || entry.id === null || entry.id.mode === entry.finalMode) continue;
      yield* modeOf(entry, entry.finalMode);
    }
    return { ok: true };
  } catch (error) {
    const residue: string[] = [];
    const backwards = [...made].reverse();
    // 1. Every folder of the copy is made open again (the deepest first):
    //    its content can only be removed through a folder the owner can
    //    write and search. Only while it is still that folder.
    for (const entry of backwards) {
      if (!entry.folder || entry.id === null) continue;
      try {
        const now = (yield { op: "lstat", path: entry.path }) as Entry;
        if (sameEntry(now, entry.id) && (now.mode & 0o700) !== 0o700) yield* modeOf(entry, now.mode | 0o700);
      } catch {
        // Not opened: said in the next round, where the entry is removed or reported.
      }
    }
    // 2. The last made goes first.
    for (const entry of backwards) {
      let now: Entry;
      try {
        now = (yield { op: "lstat", path: entry.path }) as Entry;
      } catch (error) {
        // Gone: nothing of the copy stays under that name. Anything else:
        // cannot tell what sits there — the entry is not removed, and is reported.
        if (codeOf(error) !== "ENOENT") residue.push(entry.path);
        continue;
      }
      // There, and the copy cannot tell whether it is its own: not removed, and reported.
      if (entry.id === null) {
        residue.push(entry.path);
        continue;
      }
      // Not the entry this copy made any more: somebody's. Not touched, not reported.
      if (!sameEntry(now, entry.id)) continue;
      try {
        // `rmdir` removes an EMPTY folder only: one somebody put something
        // into stays, and is reported.
        yield entry.folder ? { op: "rmdir", path: entry.path } : { op: "unlink", path: entry.path };
      } catch {
        residue.push(entry.path);
      }
    }
    return refused(error) ? { ok: false, residue, reason: String((error as Error).message) } : { ok: false, residue };
  }
}

/** Mark an error the copy answers with its reason (an entry of the source that cannot be copied). */
const refuse = (error: unknown): unknown => Object.assign(error as Error, { refusal: true });
const refused = (error: unknown): boolean => (error as { refusal?: boolean } | null)?.refusal === true;

/**
 * Write an entry the copy just made down — FIRST, before anything else is
 * done with it — then read its identity. When the identity cannot be read
 * the copy fails: the undo does not remove what it cannot tell from
 * another's, and reports it.
 */
function* note(made: Made[], entry: Made): Generator<CopyOp, void, unknown> {
  made.push(entry);
  if (entry.folder) {
    // Opened as a folder, a link not followed: what is identified is the folder at the name.
    const dir = (yield { op: "opendir", path: entry.path }) as Opened;
    try {
      entry.id = (yield { op: "fdentry", file: dir }) as Entry;
    } finally {
      yield { op: "close", file: dir };
    }
  } else {
    entry.id = (yield { op: "lstat", path: entry.path }) as Entry;
  }
}

/**
 * Put `mode` on the folder `entry` — through a descriptor of that folder:
 * it is opened, identified through the descriptor, and changed through the
 * same descriptor. Is the folder at the name not the one the copy made,
 * nothing is changed and the copy fails.
 */
function* modeOf(entry: Made, mode: number): Generator<CopyOp, void, unknown> {
  const dir = (yield { op: "opendir", path: entry.path }) as Opened;
  try {
    const opened = (yield { op: "fdentry", file: dir }) as Entry;
    if (entry.id === null || !sameEntry(opened, entry.id)) throw new Error("file-copy: the folder is not the one the copy made");
    yield { op: "fchmod", file: dir, mode };
  } finally {
    yield { op: "close", file: dir };
  }
}

/**
 * Make `to` the copy of `from`, entry by entry. A source entry is looked
 * at, opened as what it was seen to be (a link not followed), and
 * identified through the descriptor: when it is not the entry that was
 * looked at, the copy fails before anything is made from it. A file is
 * read through that same descriptor. `root` says that `from` is the
 * source itself.
 */
function* fill(from: string, to: string, folder: boolean, made: Made[], root = false): Generator<CopyOp, void, unknown> {
  const look = (yield { op: "lstat", path: from }) as Entry;
  if (root && look.folder !== folder) throw new Error("file-copy: the source changed while it was copied");
  if (look.link) {
    // A link inside the source: its text as it is, not followed. It is read by
    // name, so it is looked at again after the reading: another link there is
    // not copied.
    const text = (yield { op: "readlink", path: from }) as string;
    const again = (yield { op: "lstat", path: from }) as Entry;
    if (!again.link || !sameEntry(again, look)) throw new Error("file-copy: the source changed while it was copied");
    yield { op: "link", text, to };
    yield* note(made, { path: to, id: null, folder: false });
    return;
  }
  // An entry that is neither a file, a folder nor a link — a pipe, a socket,
  // a device, anything else the platform knows — cannot be made by a copy:
  // Bun has no call for it. The copy fails and names the entry, and never
  // opens it (opening a pipe waits; a device can have effects).
  if (!look.folder && !look.file) {
    throw refuse(new Error(`file-copy: the source holds an entry that is neither a file, a folder nor a link — a copy cannot make it: ${from}`));
  }
  const source = (yield { op: "openSource", path: from, folder: look.folder }) as Opened;
  let sourceOpen = true;
  try {
    // Through the descriptor: the identity of the entry that was OPENED.
    const seen = (yield { op: "fdentry", file: source }) as Entry;
    if (seen.folder !== look.folder || !sameEntry(seen, look)) throw new Error("file-copy: the source changed while it was copied");
    if (look.folder) {
      // A folder of the source is not read through its descriptor (its children
      // are listed by name): it is closed as soon as it is identified.
      yield { op: "close", file: source };
      sourceOpen = false;
      // Made with the owner's permissions on, so that it can be filled; the mode of its source comes at the end.
      yield { op: "mkdir", path: to, mode: seen.mode | 0o700 };
      yield* note(made, { path: to, id: null, folder: true, finalMode: seen.mode });
      // The children are listed through the name of the folder (said in ADR-0331).
      const names = ((yield { op: "readdir", path: from }) as string[]).sort();
      for (const name of names) {
        yield* fill(`${from}${sep}${name}`, `${to}${sep}${name}`, true, made);
      }
      return;
    }
    // `wx`: made only when no entry has the name (the kernel refuses EEXIST).
    const file = (yield { op: "open", path: to, mode: seen.mode }) as Opened;
    try {
      // Written down first (identity not read yet), then identified through
      // the descriptor: the identity of THIS file, whoever puts what at the name.
      const mine: Made = { path: to, id: null, folder: false };
      made.push(mine);
      mine.id = (yield { op: "fdentry", file }) as Entry;
      // Read from the source's own descriptor, the one that was identified.
      yield* transfer(source, file);
      // `open` lets the umask take bits away: the mode of the source is put on.
      yield { op: "fchmod", file, mode: seen.mode };
    } finally {
      yield { op: "close", file };
    }
  } finally {
    // The source is closed on every way out, the failed ones too.
    if (sourceOpen) yield { op: "close", file: source };
  }
}

/** One block of a file at a time; every byte read is written before the next is. */
const BLOCK = 1 << 20;

/**
 * Write the content of the open source file `source` (looked at, opened
 * and identified as the same entry) into the open file `file`. The loop
 * lives here, once, for both drivers: each answers only how many bytes
 * it read or wrote. A write that makes no progress, or claims more than
 * was asked, fails the copy: the file would be wrong, or the loop would
 * not end.
 */
function* transfer(source: Opened, file: Opened): Generator<CopyOp, void, unknown> {
  const block = Buffer.allocUnsafe(BLOCK);
  for (;;) {
    const read = (yield { op: "read", source, block }) as number;
    if (read <= 0) break;
    for (let offset = 0; offset < read;) {
      const written = (yield { op: "write", file, block, offset, length: read - offset }) as number;
      if (!(written > 0) || written > read - offset) {
        throw Object.assign(new Error("file-copy: a write of the copy made no progress"), { code: "EIO" });
      }
      offset += written;
    }
  }
}

function entryOf(stat: fs.Stats | fs.BigIntStats): Entry {
  const big = typeof stat.ino === "bigint";
  return {
    dev: Number(stat.dev),
    ino: Number(stat.ino),
    born: big ? Number((stat as fs.BigIntStats).birthtimeNs) : (stat as fs.Stats).birthtimeMs * 1e6,
    folder: stat.isDirectory(),
    link: stat.isSymbolicLink(),
    file: stat.isFile(),
    mode: Number(stat.mode) & 0o7777,
  };
}

/** Open a folder as what it is — a folder, a link not followed. */
const FOLDER_FLAGS = fs.constants.O_RDONLY | (fs.constants.O_DIRECTORY ?? 0) | (fs.constants.O_NOFOLLOW ?? 0);
/** A file of the source, opened as a file and a link not followed; without waiting (a pipe put in its place must not hold the copy). */
const SOURCE_FILE_FLAGS = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0);

/** The synchronous driver: every call with the synchronous functions of fs. It decides nothing. */
export function copySync(source: string, target: string, sourceIsFolder: boolean, parents: string[] = [], hooks: CopyHooks = {}): CopyOutcome {
  const steps = copySteps(source, target, sourceIsFolder, parents);
  const perform = (op: CopyOp): unknown => {
    switch (op.op) {
      case "mkdir": fs.mkdirSync(op.path, op.mode); return undefined;
      case "opendir": return { fd: fs.openSync(op.path, FOLDER_FLAGS) };
      case "open": return { fd: fs.openSync(op.path, "wx", op.mode) };
      case "fdentry": return entryOf(fs.fstatSync(op.file.fd, { bigint: true }));
      case "fchmod": fs.fchmodSync(op.file.fd, op.mode); return undefined;
      case "close": fs.closeSync(op.file.fd); return undefined;
      case "link": fs.symlinkSync(op.text, op.to); return undefined;
      case "openSource": return { fd: fs.openSync(op.path, op.folder ? FOLDER_FLAGS : SOURCE_FILE_FLAGS) };
      case "read": return fs.readSync(op.source.fd, op.block, 0, op.block.length, null);
      case "write": return fs.writeSync(op.file.fd, op.block, op.offset, op.length);
      case "readdir": return fs.readdirSync(op.path);
      case "lstat": return entryOf(fs.lstatSync(op.path, { bigint: true }));
      case "readlink": return fs.readlinkSync(op.path);
      case "unlink": fs.unlinkSync(op.path); return undefined;
      case "rmdir": fs.rmdirSync(op.path); return undefined;
    }
  };
  let step = steps.next();
  while (!step.done) {
    const op = step.value;
    try {
      const answer = hooks.answer ? hooks.answer(op, () => { hooks.before?.(op); return perform(op); }) : (hooks.before?.(op), perform(op));
      step = steps.next(answer);
    } catch (error) {
      step = steps.throw(error);
    }
  }
  return step.value;
}

/** The asynchronous driver: the same calls, in the same order, with the promise functions of fs. It decides nothing. */
export async function copy(source: string, target: string, sourceIsFolder: boolean, parents: string[] = [], hooks: CopyHooks = {}): Promise<CopyOutcome> {
  const steps = copySteps(source, target, sourceIsFolder, parents);
  const perform = async (op: CopyOp): Promise<unknown> => {
    switch (op.op) {
      case "mkdir": await fs.promises.mkdir(op.path, op.mode); return undefined;
      case "opendir": {
        const handle = await fs.promises.open(op.path, FOLDER_FLAGS);
        return { fd: handle.fd, handle };
      }
      case "open": {
        const handle = await fs.promises.open(op.path, "wx", op.mode);
        return { fd: handle.fd, handle };
      }
      case "fdentry": return entryOf(await op.file.handle!.stat({ bigint: true }));
      case "fchmod": await op.file.handle!.chmod(op.mode); return undefined;
      case "close": await op.file.handle!.close(); return undefined;
      case "link": await fs.promises.symlink(op.text, op.to); return undefined;
      case "openSource": {
        const handle = await fs.promises.open(op.path, op.folder ? FOLDER_FLAGS : SOURCE_FILE_FLAGS);
        return { fd: handle.fd, handle };
      }
      case "read": return (await op.source.handle!.read(op.block, 0, op.block.length, null)).bytesRead;
      case "write": return (await op.file.handle!.write(op.block, op.offset, op.length)).bytesWritten;
      case "readdir": return fs.promises.readdir(op.path);
      case "lstat": return entryOf(await fs.promises.lstat(op.path, { bigint: true }));
      case "readlink": return fs.promises.readlink(op.path);
      case "unlink": await fs.promises.unlink(op.path); return undefined;
      case "rmdir": await fs.promises.rmdir(op.path); return undefined;
    }
  };
  let step = steps.next();
  while (!step.done) {
    const op = step.value;
    try {
      const run = async (): Promise<unknown> => {
        await hooks.before?.(op);
        return perform(op);
      };
      step = steps.next(await (hooks.answer ? hooks.answer(op, run) : run()));
    } catch (error) {
      step = steps.throw(error);
    }
  }
  return step.value;
}

/** The message of a copy that failed and left something of its own behind. */
export function residueMessage(residue: string[]): string {
  return `file-copy: the copy failed and could not be removed — left behind: ${residue.join(", ")}`;
}

function expandHomePath(path: string): string {
  return path.replace(/^~/, process.env.HOME ?? '~');
}
export { expandHomePath };

/**
 * The kind of write the no-follow open gives: a buffer, an offset and a length,
 * and the number of bytes it wrote — which can be fewer than asked (a short write).
 */
export type ByteWrite = (buffer: Buffer, offset: number, length: number) => number;

/**
 * Which file OBJECT a path names: its device and inode number, "<dev>:<ino>" —
 * the same string for the same object under another name (a hard link), another
 * string for another object, even one that takes the first one's name (SPEC-345:
 * the door asks for this identity, and writes through the file it read it from).
 * @param stat - A stat of the file, with big integers
 * @returns "<dev>:<ino>", or "" when the file system gives the file no inode number
 */
export function objectIdOf(stat: { dev: bigint; ino: bigint }): string {
  // A file system that answers 0 for every file's inode number gives no
  // identity: "" (the door then compares nothing, and nothing is recorded).
  if (stat.ino === 0n) {
    return "";
  }
  return `${stat.dev}:${stat.ino}`;
}

/**
 * Write every byte of BYTES through WRITE, which may write short (r163, grading
 * round 8: one call that wrote fewer bytes than asked left the file truncated
 * and was taken for success).
 * - WRITE is called with the bytes still to write, from their byte offset.
 * - A call that writes nothing is an error: this never spins.
 * - An error of WRITE is the caller's; the bytes written before it stay written.
 * @param bytes - The bytes to write, whole
 * @param write - One write; it answers how many bytes it wrote
 */
export function writeBytesWhole(bytes: Buffer, write: ByteWrite): void {
  let offset = 0;
  while (offset < bytes.length) {
    const written = write(bytes, offset, bytes.length - offset);
    if (written <= 0) {
      throw new Error(`the file took no more bytes (${offset} of ${bytes.length} written)`);
    }
    offset += written;
  }
}

/**
 * Why the door changed NOTHING of the file (SPEC-345):
 *   no-such-file      nothing is at the path (or a folder of the path is not a folder);
 *   link              a link stands at the last segment of the path — never followed;
 *   exists            "new" was asked for, and something is at the path;
 *   not-the-same-file another object is at the path than the identity names;
 *   not-a-file        the path names a folder, a pipe, a socket or a device;
 *   cannot-open       the path could not be opened, for another reason (said);
 *   not-done          a call the door needed failed, or could not be read, BEFORE
 *                     anything was changed (said).
 */
type NotWrittenReason =
  | "no-such-file"
  | "link"
  | "exists"
  | "not-the-same-file"
  | "not-a-file"
  | "cannot-open"
  | "not-done";

/**
 * What the door answers about the file system (SPEC-345). A wrong ARGUMENT is
 * not an answer: it is an error, thrown before any file is touched.
 *   written      for a write: the write calls took every byte, and the last
 *                reading of the open file reported the change's length and
 *                the permission bits the file must have. The content is not
 *                read back;
 *   not-written  nothing of the file's bytes or identity was changed, and
 *                the door says why (a removal that moved an entry away and
 *                linked it back says so in its detail: the entry's change
 *                time was touched);
 *   failed       the door BEGAN a change on the entry and could not end it
 *                as asked, or could not establish the end. The answer says
 *                which call failed and, for a removal, the name the door
 *                used — what stands there when the caller looks is not the
 *                door's to know.
 */
type DoorAnswer =
  | { kind: "written"; id: string }
  | { kind: "not-written"; reason: NotWrittenReason; detail: string }
  | { kind: "failed"; reason: "write-failed" | "mode-failed" | "remove-failed"; detail: string };

/** An answer of the door that is not "written". */
type Refusal = Exclude<DoorAnswer, { kind: "written" }>;

/** The door changed nothing. */
const notWritten = (reason: NotWrittenReason, detail = ""): Refusal => ({ kind: "not-written", reason, detail });

/** The door began a change and could not end it; the system's own words ride along. */
const failed = (reason: "write-failed" | "mode-failed" | "remove-failed", error: unknown): Refusal =>
  ({ kind: "failed", reason, detail: errorText(error) });

/** The words of a call of the door that failed: which call, and what the system answered. */
const callFailed = (call: string, error: unknown): string => `${call} failed: ${errorText(error)}`;

/** The words of an error of the file system, as the door repeats them. */
function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The code an error of the file system carries, or "" when it carries none. */
function errorCode(error: unknown): string {
  if (typeof error !== "object" || error === null) {
    return "";
  }
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : "";
}

/**
 * What a failed open of the door says about the path (SPEC-345).
 * @param error - The error of the open
 * @returns Why nothing was written
 */
function openRefusal(error: unknown): Refusal {
  const code = errorCode(error);
  if (code === "ENOENT" || code === "ENOTDIR") {
    return notWritten("no-such-file");
  }
  if (code === "ELOOP") {
    return notWritten("link");
  }
  if (code === "EEXIST") {
    return notWritten("exists");
  }
  // A folder cannot be opened for writing (EISDIR), nor a pipe that nobody
  // reads (ENXIO, because the open never waits for one).
  if (code === "EISDIR" || code === "ENXIO") {
    return notWritten("not-a-file");
  }
  return notWritten("cannot-open", callFailed("the open", error));
}

/**
 * Whether the file that was OPENED is the one the identity asks for (SPEC-345).
 * Read from the open file itself, never from the path.
 * @param stat - The stat of the OPEN file, with big integers
 * @param identity - The identity asked for: "<dev>:<ino>", "" (the file system gives none), or "new"
 * @returns The identity of the file opened, and the refusal when it may not be changed
 */
function askedFile(stat: { isFile(): boolean; dev: bigint; ino: bigint }, identity: string): { id: string; refusal: Refusal | null } {
  if (!stat.isFile()) {
    return { id: "", refusal: notWritten("not-a-file") };
  }
  const id = objectIdOf(stat);
  // "new" asks nothing of the object opened: it was just made, because nothing
  // was there. "" is the identity of a file on a file system that gives none.
  if (identity === "new" || identity === id) {
    return { id, refusal: null };
  }
  return { id, refusal: notWritten("not-the-same-file") };
}

/**
 * The permission bits a file that was written must have (SPEC-345): the bits
 * it had before the write, with the executable bit MODE asks for — 420
 * (100644) takes it, 493 (100755) gives it where the file may be read. Every
 * other permission bit — read, write, set-user-ID, set-group-ID, sticky — is
 * the file's own.
 * @param had - The permission bits of the file before the write
 * @param mode - The mode asked for, or null
 * @returns The twelve permission bits the file must have
 */
function bitsWanted(had: bigint, mode: number | null): number {
  const low = Number(had & 0o777n);
  if (mode === null) {
    return Number(had & 0o7777n);
  }
  const next = (mode & 0o100) !== 0 ? (low | ((low & 0o444) >>> 2)) : (low & ~0o111);
  return (Number(had & 0o7000n) | next);
}

/** The permission bits of a file as the system reports its mode. */
const permissionBits = (mode: bigint): number => Number(mode & 0o7777n);

/** A mode in the notation a reader knows: 0 for the empty value, else octal. */
const octal = (bits: number): string => `0${bits.toString(8)}`;

/** The door's ways of opening a path: never through a link in its last segment, never waiting for a pipe. */
const WRITE_NOFOLLOW = fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK;
const MAKE_NEW = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW;
const READ_NOFOLLOW = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK;

/**
 * The reading of the identity of the ENTRY at a path — the entry itself, a
 * link is not followed (SPEC-345: a link is an object of its own, with its
 * own identity). A reading is one of two shapes, told apart by `ok` — never
 * by a value a call can throw: a reading that fails keeps its error, and the
 * door says which call failed; it never turns a failure into another answer.
 * @param path - The path
 * @returns The identity ("" when the file system gives none), or the error
 */
function readEntry(path: string): { ok: true; id: string } | { ok: false; error: unknown } {
  try {
    return { ok: true, id: objectIdOf(fs.lstatSync(path, { bigint: true })) };
  } catch (error) {
    return { ok: false, error };
  }
}

/**
 * The identity of the ENTRY at a path, or null when the path cannot be asked
 * about the object.
 * @param path - The path
 * @returns "<dev>:<ino>", "" when the file system gives none, null when the path cannot be asked about the object
 */
export function fileEntryObjectId(path: string): string | null {
  const reading = readEntry(path);
  return reading.ok ? reading.id : null;
}





/**
 * The change of a file that was opened as asked: truncate, write every byte,
 * and read the open file once more at the end — its permission bits and its
 * length. Nothing here escapes: a change that began and failed is said —
 * which call, and what the system answered — never reported as written.
 * @param handle - The open file
 * @param id - Its identity
 * @param bytes - The bytes that replace the file's
 * @param mode - The mode asked for, or null
 * @param modeHad - The permission bits of the file before the write
 * @returns What the door answers
 */
function changeOpened(handle: number, id: string, bytes: Buffer, mode: number | null, modeHad: bigint): DoorAnswer {
  try {
    fs.ftruncateSync(handle, 0);
  } catch (error) {
    return failed("write-failed", new Error(callFailed("the truncation", error)));
  }
  try {
    writeBytesWhole(bytes, (buffer, offset, length) => fs.writeSync(handle, buffer, offset, length));
  } catch (error) {
    return failed("write-failed", new Error(callFailed("the write", error)));
  }
  // A system takes the set-user-ID and set-group-ID bits from a file it saw
  // written, and the write may have changed others. So the bits are read
  // again THROUGH THE OPEN FILE after the last byte: what is not as it must
  // be is set back through the same open file, and read once more. The last
  // of these readings also gives the file's length. "written" is said only
  // when both are as they must be at that reading.
  const wanted = bitsWanted(modeHad, mode);
  const seen = (): { bits: number; size: bigint } => {
    const stat = fs.fstatSync(handle, { bigint: true });
    return { bits: permissionBits(stat.mode), size: stat.size };
  };
  try {
    let last = seen();
    if (last.bits !== wanted) {
      try {
        fs.fchmodSync(handle, wanted);
      } catch (error) {
        return failed("mode-failed", new Error(callFailed("the setting of the permission bits", error)));
      }
      last = seen();
      if (last.bits !== wanted) {
        return failed("mode-failed", new Error(`the file's permission bits are ${octal(last.bits)} after the write, not ${octal(wanted)} as they must be`));
      }
    }
    if (last.size !== BigInt(bytes.length)) {
      return failed("write-failed", new Error(`the open file reports ${last.size} bytes after the write, not ${bytes.length} as the change asked`));
    }
  } catch (error) {
    return failed("mode-failed", new Error(callFailed("the reading after the write", error)));
  }
  return { kind: "written", id };
}




/**
 * Write a file through the file that is OPENED, in one call (SPEC-345). The
 * path is opened without following a link in its last segment; the identity
 * is read from THAT open file; nothing is truncated or written before it is
 * the one asked for; then every byte, or an error. Each call that fails is
 * said by name, with what the system answered.
 * @param path - The path
 * @param bytes - The bytes that replace the file's
 * @param identity - The identity asked for
 * @param mode - The mode asked for, or null
 * @returns What the door answers
 */
function writeThrough(path: string, bytes: Buffer, identity: string, mode: number | null): DoorAnswer {
  let handle: number;
  try {
    handle = fs.openSync(path, identity === "new" ? MAKE_NEW : WRITE_NOFOLLOW);
  } catch (error) {
    return openRefusal(error);
  }
  // From here on a "new" open has MADE a file: whatever fails after it is a
  // change that began and did not end — never "not-written".
  const began = identity === "new";
  let answer: DoorAnswer;
  try {
    const stat = fs.fstatSync(handle, { bigint: true });
    const opened = askedFile(stat, identity);
    answer = opened.refusal === null
      ? changeOpened(handle, opened.id, bytes, mode, stat.mode)
      : began ? failed("write-failed", new Error(`the file was made, and may not be changed (${opened.refusal.reason})`)) : opened.refusal;
  } catch (error) {
    // Only the question about the open file can end here: nothing of the file was changed.
    answer = began
      ? failed("write-failed", new Error(`the file was made, and ${callFailed("the reading of the open file", error)}`))
      : notWritten("not-done", callFailed("the reading of the open file", error));
  }
  try {
    fs.closeSync(handle);
  } catch (error) {
    // A close that fails after another answer does not replace it; after a
    // change that ended it does — the file is not reported as written.
    if (answer.kind === "written") {
      answer = failed("write-failed", new Error(callFailed("the close of the open file", error)));
    }
  }
  return answer;
}

/**
 * Remove the entry at a path only when it is the object the identity names
 * (SPEC-345). A NAME is removed, not a file, and the system has no way to
 * check a file and remove it in one step. So the removal is a MOVE to a
 * name nobody can know beforehand, and a delete at that name — with the
 * limits written below, which the user accepted and witnesses show.
 *   1. The object is read through the open file (a link: its own identity,
 *      read before the move — a link cannot be opened without following it).
 *   2. The door checks that nothing stands at a name of 16 random bytes made
 *      in this call, then MOVES the entry to it: two calls. An entry made
 *      at that name between them is overwritten — a short window, because
 *      the system has no way to check a file and remove it in one step.
 *      Whatever stood at the path at that moment goes.
 *   3. What was moved is read at the new name and compared with the object
 *      asked for. If it is another object, or cannot be read, it goes back
 *      by an exclusive link, so only if nothing stands at the path now, and
 *      the door's own name is then unlinked.
 *   4. Only if it is the object asked for, the entry is deleted: one `unlink`
 *      at the door's name.
 * What this does not close (the spec says so, and the user accepted it):
 * every step is a call on a name, and a short window stays between any
 * two. An entry made at the door's name between the check and the move is
 * overwritten; one that replaces the moved entry between its reading and
 * the delete is deleted; one that stands there before the link of a
 * put-back is what goes back. The name is one nobody can know beforehand,
 * so finding it in time is hard — not impossible.
 * The answers: while nothing has moved, a call that fails is "not-done" —
 * nothing of the entry was changed. After the move, a call that fails is
 * "failed": the door says which call failed, what the system answered, and
 * the name it used — and keeps every failure it met on the way. What stands
 * at that name when the caller reads it is not the door's to know. The
 * handle the door only read with is closed at the end; its close is not
 * reported: nothing of the entry depends on it.
 * @param path - The path
 * @param identity - The object that must be there
 * @returns What the door answers
 */
function removeThrough(path: string, identity: string): DoorAnswer {
  let handle: number;
  try {
    handle = fs.openSync(path, READ_NOFOLLOW);
  } catch (error) {
    if (errorCode(error) !== "ELOOP") {
      return openRefusal(error);
    }
    // A link: its own identity, read before the move. A reading that fails
    // is no answer — never "another object".
    const own = readEntry(path);
    if (!own.ok) {
      return notWritten("not-done", callFailed("the reading of the link", own.error));
    }
    if (own.id !== identity) {
      return notWritten("not-the-same-file");
    }
    try {
      return removeMoved(path, identity);
    } catch (error) {
      // Only the drawing of the name can end here: nothing was moved.
      return notWritten("not-done", callFailed("the drawing of the name of the move", error));
    }
  }
  let answer: DoorAnswer;
  try {
    const opened = askedFile(fs.fstatSync(handle, { bigint: true }), identity);
    if (opened.refusal === null) {
      try {
        answer = removeMoved(path, opened.id);
      } catch (error) {
        // Only the drawing of the name can end here: nothing was moved.
        answer = notWritten("not-done", callFailed("the drawing of the name of the move", error));
      }
    } else {
      answer = opened.refusal;
    }
  } catch (error) {
    // Only the question about the open file can end here: nothing was moved.
    answer = notWritten("not-done", callFailed("the reading of the open file", error));
  }
  try {
    fs.closeSync(handle);
  } catch {
    /* a handle that only read has nothing to lose: its close is not reported */
  }
  return answer;
}

/**
 * The half of a removal after the object is known: move the entry to a name
 * nobody can know beforehand, read what was moved, delete it there.
 * @param path - The path
 * @param id - The identity of the object that must be moved
 * @returns What the door answers
 */
function removeMoved(path: string, id: string): DoorAnswer {
  const cut = path.lastIndexOf("/");
  // The folder WITH its slash: "/a.txt" has the root for its folder, and a
  // name without a slash has the working folder.
  const folder = cut < 0 ? "./" : path.slice(0, cut + 1);
  // The destination of the move: 16 random bytes, made here, in the same
  // call as the move — a name nobody can know beforehand. The door checks
  // that nothing stands at it, then moves: two calls, and an entry made at
  // that name between them is overwritten (the limit the spec states and a
  // witness shows). A name that is taken gets another; a folder that cannot
  // be asked about moves nothing.
  let held = "";
  for (;;) {
    held = `${folder}.tmax-door-${process.pid}-${randomBytes(16).toString("hex")}`;
    try {
      fs.lstatSync(held);
    } catch (error) {
      // Nothing is at that name. Any other answer (a folder that may not be
      // asked) is not permission to move: it is said.
      if (errorCode(error) !== "ENOENT") {
        return notWritten("not-done", callFailed("the reading of the name of the move", error));
      }
      break;
    }
  }
  try {
    fs.renameSync(path, held);
  } catch (error) {
    // A move that failed moved nothing. ENOENT is not "the entry is gone":
    // it does not say which part of the path is absent.
    return notWritten("not-done", callFailed("the move", error));
  }
  const reading = readEntry(held);
  if (reading.ok && reading.id === id) {
    try {
      fs.unlinkSync(held);
    } catch (error) {
      return failed("remove-failed", new Error(`the door moved the file to ${held}, and the delete there failed: ${errorText(error)}`));
    }
    return { kind: "written", id };
  }
  // Not the object asked for — or not to be read: it goes back, and only if
  // nothing stands at the path now.
  const why = reading.ok
    ? "another object stood at the path"
    : `the door could not read it there (${errorText(reading.error)})`;
  try {
    fs.linkSync(held, path);
  } catch (error) {
    // Both are said: what was wrong with the entry, and the call that failed now.
    return failed("remove-failed", new Error(`${why}; the door moved it to ${held} and could not link it back: ${errorText(error)}`));
  }
  // Linked back. Another object: nothing of it was deleted, and its touched
  // change time is said. An entry that could not be read is a change that
  // began and could not end as asked — failed, with the name and the error.
  let answer: DoorAnswer = reading.ok
    ? notWritten("not-the-same-file", `${why}: the door moved it away and linked it back; its change time and its folder's were touched`)
    : failed("remove-failed", new Error(`the door moved the entry to ${held}, ${why}, and linked it back`));
  try {
    fs.unlinkSync(held);
  } catch (error) {
    // Both are said: what was wrong with the entry, and the call that failed now.
    answer = failed("remove-failed", new Error(`${why}; the door linked it back, and could not remove its own name ${held}: ${errorText(error)}`));
  }
  return answer;
}





/** The change asked of the door, as far as its ARGUMENT says — no file is read for it. */
type AskedChange = { kind: "bytes"; content: string } | { kind: "file"; source: string } | { kind: "remove" };

/**
 * Read the SHAPE of the change from its T-Lisp argument; nothing is read from
 * the file system. A string is the content; (list "file" <path>) names the
 * file whose bytes replace the file's; (list "remove") removes the file.
 * @param change - The argument
 * @returns The change as asked, or the error of a change that is not one
 */
function changeShape(change: TLispValue): Either<AppError, AskedChange> {
  const notAChange = (): AppError =>
    createValidationError('TypeError', 'file-write-as: the change is a string (the content), (list "file" <path>), or (list "remove")', 'args', change.type, 'a string, or a list');
  if (change.type === "string") {
    return Either.right({ kind: "bytes", content: change.value as string });
  }
  if (change.type !== "list" || !Array.isArray(change.value)) {
    return Either.left(notAChange());
  }
  const items = change.value as TLispValue[];
  const tag = items[0];
  const tagged = (name: string): boolean => tag !== undefined && tag.type === "string" && tag.value === name;
  if (items.length === 1 && tagged("remove")) {
    return Either.right({ kind: "remove" });
  }
  if (items.length === 2 && tagged("file") && items[1]!.type === "string") {
    return Either.right({ kind: "file", source: expandHomePath(items[1]!.value as string) });
  }
  return Either.left(notAChange());
}

/**
 * The bytes of a change that names a file — read only after every argument
 * was found well formed. The file is opened without waiting (a pipe does not
 * block) and must be a file. A failure of the close after a good read is an
 * error too, and a close that fails never hides the read's own error.
 * @param source - The file whose bytes are the change
 * @returns The bytes, or the error of a file that cannot be read
 */
function bytesOfSource(source: string): Either<AppError, Buffer> {
  let handle: number;
  try {
    handle = fs.openSync(source, READ_NOFOLLOW);
  } catch (error) {
    return Either.left(fsRuntimeError("file-write-as", source, error));
  }
  let read: Either<AppError, Buffer>;
  try {
    if (!fs.fstatSync(handle).isFile()) {
      read = Either.left(createValidationError('TypeError', 'file-write-as: the change (list "file" <path>) names a file; this is not one', 'args', source, 'a file'));
    } else {
      read = Either.right(fs.readFileSync(handle));
    }
  } catch (error) {
    read = Either.left(fsRuntimeError("file-write-as", source, error));
  }
  try {
    fs.closeSync(handle);
  } catch (error) {
    if (Either.isRight(read)) {
      read = Either.left(fsRuntimeError("file-write-as", source, error));
    }
  }
  return read;
}


/** The door's answer as T-Lisp reads it: (list <kind> <identity | reason> [<the system's words>]). */
function answerValue(answer: DoorAnswer): TLispValue {
  const detail = answer.kind === "written" ? "" : answer.detail;
  return createList([
    createString(answer.kind),
    createString(answer.kind === "written" ? answer.id : answer.reason),
    ...(detail.length === 0 ? [] : [createString(detail)]),
  ]);
}

/**
 * Create file operations API functions
 * @param operations - Editor operations reference
 * @param setStatusMessage - Function to set status message
 * @param logMessage - Optional message logger (e.g. to *Messages* buffer)
 * @returns Map of file function names to implementations
 */
export function createFileOps(
  operations: { saveFile?: () => Promise<void>; openFile?: (filename: string) => Promise<void> } | undefined,
  setStatusMessage: (message: string) => void,
  logMessage?: (msg: string) => void,
  /** CHORE-39 Phase 4: when provided, status writes use the State monad against EditorModel. */
  access?: EditorModelAccess,
): Map<string, TLispFunctionImpl> {
  const api = new Map<string, TLispFunctionImpl>();
  const log = logMessage ?? ((_msg: string) => {});
  // CHORE-39 Phase 4: prefer State-monad status-message write when access is
  // supplied (real editor); fall back to the supplied callback otherwise.
  const setStatus = (message: string): void => {
    if (access) runModel(access, setModelField("statusMessage", message));
    else setStatusMessage(message);
  };

  // --- Async fire-and-forget ---

  api.set("write-file-content", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 2, "write-file-content");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const pathTypeValidation = validateArgType(pathArg, "string", 0, "write-file-content");
    if (Either.isLeft(pathTypeValidation)) {
      return Either.left(pathTypeValidation.left);
    }

    const contentArg = args[1]!
    const contentTypeValidation = validateArgType(contentArg, "string", 1, "write-file-content");
    if (Either.isLeft(contentTypeValidation)) {
      return Either.left(contentTypeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    // #381: a file never receives half a character (a lone surrogate half
    // becomes U+FFFD, the visible replacement character) — the same rule as
    // the editor's save.
    const content = withoutLoneHalves(contentArg.value as string);

    if (isAsyncMode(context)) {
      // Async write goes through the REAL fs (fs.promises), consistent with
      // read-file-content's async path (fs.promises.readFile) and the sync
      // write path below — so a write-then-read round-trips on the same fs.
      // Using the injected `filesystem` here while reads hit real fs created a
      // mock/real mismatch under test fixtures (write→mock, read→real→nil).
      // In production ctx.filesystem is the real FileSystemImpl, so this is
      // behavior-preserving there. BUG-33 / #45 / #121.
      return Either.right(createPromise(fs.promises.writeFile(path, content, "utf-8").then(() => createNil()).catch((error) => {
        throw fsRuntimeError("write-file-content", path, error);
      })));
    }

    // Sync mode: write SYNCHRONOUSLY so the file exists before this returns.
    // The daemon's eval RPC returns this result to the client; a fire-and-forget
    // async write made an immediate `cat <path>` racy (the file did not exist
    // yet) — silent data loss for the T-Lisp save path. BUG-33 / #45.
    try {
      fs.writeFileSync(path, content, "utf-8");
    } catch (error) {
      return Either.left(fsRuntimeError("write-file-content", path, error));
    }
    return Either.right(createNil());
  });

  // r163 — THE DOOR (SPEC-345). A file of the fikra gate is changed only
  // through the file it is: whoever a file is read to be, and the change of
  // it, are ONE call. Until this door the edit and the revert each read who a
  // file was and then wrote it in another step — another file could stand at
  // the path in between and be written over.
  //   (file-write-as <path> <change> <identity> [<mode>])
  //   <identity>  "<dev>:<ino>" — the object the path must name, as file-stat
  //               gives it ("id", its fifth pair); "" — the file system gives
  //               its files no identity, so none is compared; or "new" —
  //               nothing may be at the path, and the file is made.
  //   <change>    a string — its bytes replace the file's;
  //               (list "file" <path>) — the bytes of that file replace them;
  //               (list "remove") — the file is removed (never with "new").
  //   <mode>      a whole number from 0 to 511, asked of a write alone: the
  //               executable bit of it (420 = 100644, 493 = 100755) is given
  //               to the file through the open file. The other permission
  //               bits stay the file's: after the write they are read
  //               through the open file and set back if the write took any
  //               — with a mode asked or without.
  // A WRITE. The path is opened WITHOUT following a link in its last segment,
  // the identity is read from THAT open file, it is compared with the
  // identity asked for, and the bytes go THROUGH THAT OPEN FILE only when
  // they are the same. The name can be replaced after the open; the bytes
  // still go to the file that was opened, never to the replacement.
  // A REMOVAL is a move to a name of random bytes made in the same call, a
  // reading of what was moved, and a delete at that name. Each step is a
  // call on a name, so a short window stays between any two: the LIMIT the
  // user accepted, written in removeThrough and shown by witnesses.
  // The door never: follows a link; writes a file that is not the one asked
  // for; answers "written" for a file that did not take every byte, whose
  // length or permission bits are not as they must be at the last reading
  // through the open file. No call of the door escapes as an exception:
  // whatever it throws is an answer.
  // The answer is a list whose first element says what happened:
  //   ("written" <identity>)            for a write: the write calls took
  //                                     every byte, and the last reading of
  //                                     the open file gave the change's
  //                                     length and the permission bits the
  //                                     file must have. The content is not
  //                                     read back;
  //   ("not-written" <reason> [<text>]) nothing of the file's bytes or
  //                                     identity was changed — no-such-file,
  //                                     link, exists, not-the-same-file,
  //                                     not-a-file, cannot-open, not-done
  //                                     (a call failed before anything
  //                                     was changed);
  //   ("failed" <reason> <text>)        the door began a change on the entry
  //                                     and could not end it as asked —
  //                                     write-failed, mode-failed,
  //                                     remove-failed. With "new" the file
  //                                     was MADE: it may stand there empty
  //                                     or with part of the change. For a
  //                                     removal the text names the name
  //                                     the door used.
  // Every argument is checked, and only then is a file read for the change:
  // a wrong ARGUMENT is not an answer, it is an error, and no file is touched
  // for it.
  // What the door does not say: that the object lies under any particular
  // folder (a folder of the path that is itself a link is followed — the object
  // opened is then another one, and it is refused by its identity); that two
  // files of a file system without inode numbers are two files ("" compares
  // nothing); that an inode number is never used again once its file is gone.
  // A write that fails after the truncation leaves part of the change in the
  // file — said as "failed", never as "written". The door is synchronous on
  // every path: one implementation, one answer.
  api.set("file-write-as", (args: TLispValue[]): Either<AppError, TLispValue> => {
    if (args.length < 3 || args.length > 4) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'file-write-as requires 3-4 arguments: path, change, identity, [mode]',
        'args',
        args.length,
        '3-4 arguments',
      ));
    }
    const pathType = validateArgType(args[0]!, "string", 0, "file-write-as");
    if (Either.isLeft(pathType)) {
      return Either.left(pathType.left);
    }
    const identityType = validateArgType(args[2]!, "string", 2, "file-write-as");
    if (Either.isLeft(identityType)) {
      return Either.left(identityType.left);
    }

    const path = expandHomePath(args[0]!.value as string);
    const identity = String(args[2]!.value);
    if (path.length === 0) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'file-write-as: a path that is not empty',
        'args',
        'an empty path',
        'a path that is not empty',
      ));
    }
    if (identity !== "new" && identity !== "" && !/^[0-9]+:[0-9]+$/.test(identity)) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'file-write-as: an identity as file-stat gives it ("<dev>:<ino>"), "" when the file system gives none, or "new"',
        'args',
        identity,
        '"<dev>:<ino>", "", or "new"',
      ));
    }
    // The SHAPE of the change, then the mode, then what they ask of each
    // other: all of it before any file is read for the change.
    const change = changeShape(args[1]!);
    if (Either.isLeft(change)) {
      return Either.left(change.left);
    }
    if (change.right.kind === "remove" && identity === "new") {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'file-write-as: nothing can be removed under the identity "new"',
        'args',
        identity,
        'the identity of the entry that is there',
      ));
    }
    let mode: number | null = null;
    if (args.length === 4) {
      const asked = args[3]!;
      const value = typeof asked.value === "number" ? asked.value : Number.NaN;
      if (asked.type !== "number" || !Number.isInteger(value) || value < 0 || value > 0o777) {
        return Either.left(createValidationError(
          'TypeError',
          'file-write-as: the fourth argument is a mode, a whole number from 0 to 511',
          'args',
          asked.type,
          'a whole number from 0 to 511',
        ));
      }
      if (change.right.kind === "remove") {
        return Either.left(createValidationError(
          'ConstraintViolation',
          'file-write-as: a mode is asked only of a write',
          'args',
          value,
          'no mode with (list "remove")',
        ));
      }
      mode = value;
    }
    if (change.right.kind === "remove") {
      return Either.right(answerValue(removeThrough(path, identity)));
    }
    // Every argument is well formed: now, and only now, the change's bytes.
    const bytes = change.right.kind === "bytes"
      ? Either.right(Buffer.from(withoutLoneHalves(change.right.content), "utf-8"))
      : bytesOfSource(change.right.source);
    if (Either.isLeft(bytes)) {
      return Either.left(bytes.left);
    }
    return Either.right(answerValue(writeThrough(path, bytes.right, identity, mode)));
  });

  // #209 (RFC-018 Tier 1 / RFC-027 §D2): append counterpart to
  // write-file-content — creates the file if absent, appends otherwise.
  // O_APPEND semantics per call; the FAEP event log is append-only JSONL.
  api.set("append-file", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 2, "append-file");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const pathTypeValidation = validateArgType(pathArg, "string", 0, "append-file");
    if (Either.isLeft(pathTypeValidation)) {
      return Either.left(pathTypeValidation.left);
    }

    const contentArg = args[1]!
    const contentTypeValidation = validateArgType(contentArg, "string", 1, "append-file");
    if (Either.isLeft(contentTypeValidation)) {
      return Either.left(contentTypeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    // #381: a file never receives half a character (as write-file-content).
    const content = withoutLoneHalves(contentArg.value as string);

    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.appendFile(path, content, "utf-8").then(() => createNil()).catch((error) => {
        throw fsRuntimeError("append-file", path, error);
      })));
    }

    // Sync: the append is on disk before this returns (same rationale as
    // write-file-content's sync path — BUG-33 / #45).
    try {
      fs.appendFileSync(path, content, "utf-8");
    } catch (error) {
      return Either.left(fsRuntimeError("append-file", path, error));
    }
    return Either.right(createNil());
  });

  // --- Synchronous reads (fs.readFileSync) ---

  api.set("read-file-content", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "read-file-content");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "read-file-content");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    // Detect binary/invalid-UTF-8 files: read as Buffer first, validate UTF-8.
    // Invalid bytes would become U+FFFD on decode, corrupting the file on save.
    // #66 / BUG-56.
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.readFile(path)
        .then((buf: Buffer) => {
          const content = buf.toString('utf-8');
          // Round-trip check: if re-encoding doesn't match, the file has
          // invalid UTF-8 (or is binary) — refuse with a warning.
          if (Buffer.from(content, 'utf-8').equals(buf)) {
            return createString(content);
          }
          return createNil(); // signal "not valid UTF-8"
        })
        .catch(() => createNil())));
    }

    try {
      const buf = fs.readFileSync(path);
      const content = buf.toString('utf-8');
      if (Buffer.from(content, 'utf-8').equals(buf)) {
        return Either.right(createString(content));
      }
      // Invalid UTF-8 / binary — return nil so callers know the file isn't
      // editable as text (rather than silently corrupting it on save).
      return Either.right(createNil());
    } catch {
      return Either.right(createNil());
    }
  });

  // --- Synchronous stat-based ---

  api.set("file-exists-p", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-exists-p");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "file-exists-p");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.access(path)
        .then(() => createBoolean(true))
        .catch(() => createBoolean(false))));
    }

    return Either.right(createBoolean(fs.existsSync(path)));
  });

  api.set("file-modtime", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-modtime");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "file-modtime");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.stat(path)
        .then((stat) => createString(stat.mtime.toISOString()))
        .catch(() => createNil())));
    }

    try {
      const stat = fs.statSync(path);
      return Either.right(createString(stat.mtime.toISOString()));
    } catch {
      return Either.right(createNil());
    }
  });

  api.set("file-stat", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    if (args.length < 1 || args.length > 2) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        'file-stat requires 1-2 arguments: path, [t]',
        'args',
        args.length,
        '1-2 arguments',
      ));
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "file-stat");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }
    const entryItself = args.length === 2 && args[1]!.type === "boolean" && args[1]!.value === true;
    if (args.length === 2 && !entryItself) {
      return Either.left(createValidationError(
        'TypeError',
        'file-stat: the second argument is t — the entry itself is read, a link is not followed',
        'args',
        args[1]!.type,
        't',
      ));
    }

    const path = expandHomePath(pathArg.value as string);
    // r163 (SPEC-345, the door): the last pair is the identity of the file
    // OBJECT — "<dev>:<ino>" — the identity file-write-as is asked for.
    // With a second argument t, the ENTRY itself is read: a link is not
    // followed, so the identity is the link's own (a link is an object of its
    // own, and the door removes it only under that identity). Without it, as
    // always: the file a link names.
    const statToValue = (stat: { size: bigint; mtime: Date; isFile(): boolean; isDirectory(): boolean; dev: bigint; ino: bigint }) => createList([
      createSymbol("size"),
      createNumber(Number(stat.size)),
      createSymbol("modified"),
      createString(stat.mtime.toISOString()),
      createSymbol("isFile"),
      createBoolean(stat.isFile()),
      createSymbol("isDirectory"),
      createBoolean(stat.isDirectory()),
      createSymbol("id"),
      createString(objectIdOf(stat)),
    ]);

    if (isAsyncMode(context)) {
      const asked = entryItself ? fs.promises.lstat(path, { bigint: true }) : fs.promises.stat(path, { bigint: true });
      return Either.right(createPromise(asked
        .then((stat) => statToValue(stat))
        .catch(() => createNil())));
    }

    try {
      const stat = entryItself ? fs.lstatSync(path, { bigint: true }) : fs.statSync(path, { bigint: true });
      return Either.right(statToValue(stat));
    } catch {
      return Either.right(createNil());
    }
  });

  api.set("file-copy", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 2, "file-copy");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const srcArg = args[0]!
    const srcTypeValidation = validateArgType(srcArg, "string", 0, "file-copy");
    if (Either.isLeft(srcTypeValidation)) {
      return Either.left(srcTypeValidation.left);
    }

    const destArg = args[1]!
    const destTypeValidation = validateArgType(destArg, "string", 1, "file-copy");
    if (Either.isLeft(destTypeValidation)) {
      return Either.left(destTypeValidation.left);
    }

    const src = expandHomePath(srcArg.value as string);
    const dest = expandHomePath(destArg.value as string);
    // #369: a folder is copied as a tree.
    // The source is read through its links (a link to a folder copies the
    // folder).
    let realSource: string;
    try {
      realSource = fs.realpathSync.native(src);
    } catch {
      return Either.right(createBoolean(false));
    }
    const sourceIsFolder = fs.statSync(realSource).isDirectory();
    // Where the destination leads, read component by component as the
    // kernel reads it (`readDestination`): every `.` and `..`, a link
    // followed before what comes after it, and a missing, dead or
    // unreadable component told apart.
    const where = readDestination(dest);
    if (where.kind === "noPath") return Either.right(createBoolean(false));
    const target = where.target;
    // A destination that is the source or inside it would be copied into
    // itself: refused, and said so. Judged on where both really lead (a
    // comparison of the written characters refused `src/link/../copy`,
    // which is another folder: round 4 of #369).
    if (destinationInsideSource(realSource, target)) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        `file-copy: the destination is inside the source — not copying ${srcArg.value} to ${destArg.value}`,
        'dest',
        destArg.value,
        'a path outside the source',
      ));
    }
    // Taken means taken: a file, a folder, or a link (also one that leads nowhere).
    if (where.kind === "taken") return Either.right(createBoolean(false));
    // A destination written with a trailing slash asks for a FOLDER.
    if (where.folderAsked && !sourceIsFolder) return Either.right(createBoolean(false));
    // The missing parent folders of a FOLDER destination are made; a plain
    // file needs its folder, as before.
    if (where.parents.length > 0 && !sourceIsFolder) return Either.right(createBoolean(false));

    // A copy that failed and left something of its own behind is an error
    // that names what stayed; a copy that was refused is an error that
    // says why; a copy that both was refused and left something behind is
    // an error that says both; a copy that failed cleanly is a plain
    // false (#361: the honest boolean).
    const residueError = (residue: string[]): AppError =>
      createValidationError('ConstraintViolation', residueMessage(residue), 'dest', destArg.value, 'a destination where a failed copy leaves nothing');

    // What a failed copy knows is said whole, in one message: why it was
    // refused (an entry of the source the copy cannot make), and every
    // recorded name at which something of the copy stayed. Both when both
    // happened; nothing, and so a plain false, when neither did.
    const failureOf = (outcome: CopyOutcome): AppError | undefined => {
      if (outcome.ok) return undefined;
      const said = [outcome.reason, outcome.residue.length > 0 ? residueMessage(outcome.residue) : undefined].filter((part) => part !== undefined);
      return said.length === 0 ? undefined : createValidationError('ConstraintViolation', said.join(' '), 'dest', destArg.value, 'a copy that is made whole, or refused');
    };

    if (isAsyncMode(context)) {
      return Either.right(createPromise(copy(realSource, target, sourceIsFolder, where.parents, copyHooks).then((outcome) => {
        const failure = failureOf(outcome);
        if (failure) throw failure;
        return createBoolean(outcome.ok);
      })));
    }

    const outcome = copySync(realSource, target, sourceIsFolder, where.parents, copyHooks);
    if (!outcome.ok) {
      const failure = failureOf(outcome);
      return failure ? Either.left(failure) : Either.right(createBoolean(false));
    }
    return Either.right(createBoolean(true));
  });

  api.set("make-backup-file", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "make-backup-file");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "make-backup-file");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.copyFile(path, path + '~')
        .then(() => createNil())
        .catch((error) => {
          throw fsRuntimeError("make-backup-file", path, error);
        })));
    }

    try {
      fs.copyFileSync(path, path + '~');
      return Either.right(createNil());
    } catch {
      return Either.right(createNil());
    }
  });

  api.set("file-remove", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    // #361: 1 or 2 args — the optional second is a recursive flag (delete-
    // directory's tree removal). validateArgsCount is exact-count, so check
    // the range here.
    if (args.length < 1 || args.length > 2) {
      return Either.left(createValidationError(
        'ConstraintViolation',
        `file-remove requires 1 or 2 arguments (path, [recursive])`,
        'args',
        args.length,
        '1 or 2',
      ));
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "file-remove");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const recursive = args.length > 1 && args[1]!.type === "boolean" && args[1]!.value === true;

    const path = expandHomePath(pathArg.value as string);
    // #361: honest boolean return. This swallowed failures on BOTH paths
    // (`.catch(() => createNil())` / a bare catch), so a failed delete was
    // indistinguishable from success — unacceptable behind an interactive
    // delete-file. Existing caller (dired-execute-deletions) discards the
    // result.
    if (isAsyncMode(context)) {
      const rm = recursive
        ? fs.promises.rm(path, { recursive: true })
        : fs.promises.unlink(path);
      return Either.right(createPromise(rm
        .then(() => createBoolean(true))
        .catch(() => createBoolean(false))));
    }

    try {
      if (recursive) {
        fs.rmSync(path, { recursive: true });
      } else {
        fs.unlinkSync(path);
      }
      return Either.right(createBoolean(true));
    } catch {
      return Either.right(createBoolean(false));
    }
  });

  // #361: the process working directory as a FACT primitive — the
  // delete-directory guard refuses it, and T-Lisp cannot compute it without
  // shelling out (architecture rule: TS exposes facts, T-Lisp decides).
  api.set("process-cwd", (): Either<AppError, TLispValue> => {
    return Either.right(createString(process.cwd()));
  });

  // #361 codex r2 findings 1+3: lstat-style symlink test — the directory
  // ENTRY, without following the link (file-stat/file-exists-p follow).
  // delete-file uses it to delete dangling links; delete-directory uses it
  // to remove a symlink as a LINK whatever its shape (trailing slash
  // included). Boolean like the family.
  api.set("file-symlink-p", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-symlink-p");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "file-symlink-p");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    const isLink = (p: string): boolean => {
      try {
        return fs.lstatSync(p).isSymbolicLink();
      } catch {
        return false;
      }
    };
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.lstat(path)
        .then((st) => createBoolean(st.isSymbolicLink()))
        .catch(() => createBoolean(false))));
    }
    return Either.right(createBoolean(isLink(path)));
  });

  // #360 coach r10: non-following entry identity for the dired mark
  // records — "type:dev:ino" from lstat (dangling links included; the
  // following file-stat exposes no dev/ino). Two entries at the same name
  // are the same entry only when this string matches. nil when missing.
  api.set("file-entry-id", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-entry-id");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }
    const pathArg = args[0]!;
    const typeValidation = validateArgType(pathArg, "string", 0, "file-entry-id");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }
    const path = expandHomePath(pathArg.value as string);
    const idOf = (p: string): string | null => {
      try {
        const st = fs.lstatSync(p);
        const kind = st.isSymbolicLink() ? "symlink" : st.isDirectory() ? "dir" : "file";
        return `${kind}:${st.dev}:${st.ino}`;
      } catch {
        return null;
      }
    };
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.lstat(path)
        .then((st) => {
          const kind = st.isSymbolicLink() ? "symlink" : st.isDirectory() ? "dir" : "file";
          return createString(`${kind}:${st.dev}:${st.ino}`);
        })
        .catch(() => createNil())));
    }
    const id = idOf(path);
    return Either.right(id === null ? createNil() : createString(id));
  });

  // #361 codex r1 finding 2: non-recursive directory removal for
  // delete-directory's fast path. rmdir fails with ENOTEMPTY the moment
  // anything exists in the directory, so the emptiness CHECK and the
  // removal are one operation — no window where content that appeared
  // between a separate check and a recursive rm is destroyed without the
  // tree confirmation. Boolean returns like the rest of the family.
  api.set("file-rmdir", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-rmdir");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "file-rmdir");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.rmdir(path)
        .then(() => createBoolean(true))
        .catch(() => createBoolean(false))));
    }

    try {
      fs.rmdirSync(path);
      return Either.right(createBoolean(true));
    } catch {
      return Either.right(createBoolean(false));
    }
  });

  // #285 codex r9: canonical file identity as a PRIMITIVE — T-Lisp was
  // shelling out to `realpath`, and quoting paths through the shell kept
  // breaking (spaces, then apostrophes), each time as silent entry loss
  // when a stale buffer's save overwrote the captured note.
  api.set("file-realpath", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-realpath");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }
    const pathArg = args[0]!;
    const typeValidation = validateArgType(pathArg, "string", 0, "file-realpath");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }
    const path = expandHomePath(pathArg.value as string);
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.realpath(path)
        .then((resolved) => createString(resolved))
        .catch(() => createString(""))));
    }
    try {
      return Either.right(createString(fs.realpathSync(path)));
    } catch {
      // Missing/unresolvable: empty string — callers fall back to the raw
      // path rather than crashing the capture commit.
      return Either.right(createString(""));
    }
  });

  // #374: the path the SYSTEM says a path names. realpath(3) follows a link
  // before it takes `..`: a/link/.., with a/link pointing to b/nested, is b.
  // fs.realpathSync (file-realpath) is written in JavaScript here and folds
  // `..` by hand first, so it answers a for that path — which names another
  // folder. Used where a folder is derived from a path (dired). "" when
  // nothing is there, as file-realpath.
  api.set("file-canonical-path", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-canonical-path");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }
    const pathArg = args[0]!;
    const typeValidation = validateArgType(pathArg, "string", 0, "file-canonical-path");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }
    const path = expandHomePath(pathArg.value as string);
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.realpath(path)
        .then((resolved) => createString(resolved))
        .catch(() => createString(""))));
    }
    try {
      return Either.right(createString(fs.realpathSync.native(path)));
    } catch {
      return Either.right(createString(""));
    }
  });

  api.set("file-mkdir", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "file-mkdir");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "file-mkdir");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    // #359: honest boolean return. This swallowed failures on BOTH paths
    // (nil on success AND on error), so an interactive mkdir could not tell
    // EACCES/ENAMETOOLONG from success. Existing callers (markdown/knowledge,
    // fikra/thread) discard the result. The file-exists-p boolean shape is
    // the in-file precedent (lines above).
    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.mkdir(path, { recursive: true })
        .then(() => createBoolean(true))
        .catch(() => createBoolean(false))));
    }

    try {
      fs.mkdirSync(path, { recursive: true });
      return Either.right(createBoolean(true));
    } catch {
      return Either.right(createBoolean(false));
    }
  });

  // --- Directory listing ---

  api.set("read-dir", (args: TLispValue[], context?: EvalContext): Either<AppError, TLispValue> => {
    const argsValidation = validateArgsCount(args, 1, "read-dir");
    if (Either.isLeft(argsValidation)) {
      return Either.left(argsValidation.left);
    }

    const pathArg = args[0]!
    const typeValidation = validateArgType(pathArg, "string", 0, "read-dir");
    if (Either.isLeft(typeValidation)) {
      return Either.left(typeValidation.left);
    }

    const path = expandHomePath(pathArg.value as string);
    const entryToValue = (entry: fs.Dirent, size: number, modified: string) => createHashmap([
      ["name", createString(entry.name)],
      ["isFile", createBoolean(entry.isFile())],
      ["isDirectory", createBoolean(entry.isDirectory())],
      ["size", createNumber(size)],
      ["modified", createString(modified)],
    ]);

    if (isAsyncMode(context)) {
      return Either.right(createPromise(fs.promises.readdir(path, { withFileTypes: true })
        .then(async (entries) => {
          const result = await Promise.all(entries.map(async (entry) => {
            const entryPath = path + '/' + entry.name;
            try {
              const stat = await fs.promises.stat(entryPath);
              return entryToValue(entry, stat.size, stat.mtime.toISOString());
            } catch {
              return entryToValue(entry, 0, '');
            }
          }));
          return createList(result);
        })
        .catch(() => createNil())));
    }

    try {
      const entries = fs.readdirSync(path, { withFileTypes: true });
      const result: TLispValue[] = entries.map((entry) => {
        const entryPath = path + '/' + entry.name;
        let size = 0;
        let modified = '';
        try {
          const stat = fs.statSync(entryPath);
          size = stat.size;
          modified = stat.mtime.toISOString();
        } catch {
          // use defaults for entries we can't stat
        }
        return entryToValue(entry, size, modified);
      });
      return Either.right(createList(result));
    } catch {
      return Either.right(createNil());
    }
  });

  /**
   * markdown-vault-notes - list note candidates for wiki-link completion (SPEC-116)
   * Usage: (markdown-vault-notes)
   *
   * Recursively scans the current buffer's directory tree for `.md` files and
   * returns a list of {name, path} hashmaps (name = basename minus `.md`),
   * sorted by name. Returns an empty list when the buffer has no associated
   * file (unsaved buffer). Single source of note candidates for the
   * follow-or-create prompt, backlinks tooling, and a future capf layer
   * (RFC-026). On-demand per prompt — no index cache (RFC scope).
   */
  api.set("markdown-vault-notes", (): Either<AppError, TLispValue> => {
    const model = access?.getModel();
    const filename = model?.currentFilename;
    if (!filename) {
      return Either.right(createList([]));
    }
    // #275 class: expand a leading ~ (the journal home is ~/... — the
    // vault walker hit readdirSync("~/...") = ENOENT → 0 candidates).
    const rootDir = expandHomePath(filename.slice(0, Math.max(0, filename.lastIndexOf("/"))) || ".");
    const notes: { name: string; path: string }[] = [];
    const walk = (dir: string): void => {
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return; // unreadable subdir: skip, not fail
      }
      for (const entry of entries) {
        const entryPath = dir === "." ? entry.name : `${dir}/${entry.name}`;
        if (entry.isDirectory()) {
          // Real-world footgun (verify-gate #185): a README.md at a repo root
          // would otherwise walk .git/ and node_modules/ — thousands of
          // unrelated candidates per prompt, synchronously.
          if (entry.name === ".git" || entry.name === "node_modules") continue;
          walk(entryPath);
        } else if (entry.isFile() && entry.name.endsWith(".md")) {
          notes.push({ name: entry.name.slice(0, -3), path: entryPath });
        }
      }
    };
    walk(rootDir);
    notes.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return Either.right(createList(
      notes.map((note) => createHashmap([
        ["name", createString(note.name)],
        ["path", createString(note.path)],
      ])),
    ));
  });

  return api;
}
