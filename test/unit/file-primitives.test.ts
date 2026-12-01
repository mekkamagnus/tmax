/**
 * @file file-primitives.test.ts
 * @description Tests for file primitive functions (SPEC-035)
 */

import { describe, test, expect, beforeAll, afterAll, spyOn } from "bun:test";
import { execFileSync } from "node:child_process";
import * as crypto from "node:crypto";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { createFileOps, writeBytesWhole, fileEntryObjectId, objectIdOf } from "../../src/editor/api/file-ops.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createString, createNumber, createBoolean, createNil, createList } from "../../src/tlisp/values.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";

describe("File Primitives", () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tmax-test-"));
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true });
  });

  function getOps() {
    return createFileOps(undefined, () => {});
  }

  // Helper: call an API function and return the Right value
  function call(name: string, args: any[] = []) {
    const ops = getOps();
    const fn = ops.get(name);
    if (!fn) throw new Error(`Function ${name} not found`);
    const result = fn(args);
    if (Either.isLeft(result)) throw new Error(`Function ${name} returned Left: ${JSON.stringify(result.left)}`);
    return result.right;
  }

  // Helper: call an API function and return the raw Either
  function callEither(name: string, args: any[] = []) {
    const ops = getOps();
    const fn = ops.get(name);
    if (!fn) throw new Error(`Function ${name} not found`);
    return fn(args);
  }

  // --- file-exists-p ---

  describe("file-exists-p", () => {
    test("returns true for an existing file", () => {
      const filePath = path.join(tmpDir, "exists.txt");
      fs.writeFileSync(filePath, "content");
      const result = call("file-exists-p", [createString(filePath)]);
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(true);
    });

    test("returns false for a nonexistent file", () => {
      const result = call("file-exists-p", [createString("/nonexistent/path/file.txt")]);
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(false);
    });

    test("returns true for an existing directory", () => {
      const result = call("file-exists-p", [createString(tmpDir)]);
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(true);
    });

    test("rejects non-string argument", () => {
      const result = callEither("file-exists-p", [createNumber(42)]);
      expect(Either.isLeft(result)).toBe(true);
    });

    test("rejects wrong argument count", () => {
      const result = callEither("file-exists-p", []);
      expect(Either.isLeft(result)).toBe(true);
    });
  });

  // --- read-dir ---

  describe("read-dir", () => {
    test("returns list of entries for a directory with files", () => {
      const dirPath = path.join(tmpDir, "readdir-test");
      fs.mkdirSync(dirPath, { recursive: true });
      fs.writeFileSync(path.join(dirPath, "a.txt"), "a");
      fs.writeFileSync(path.join(dirPath, "b.txt"), "b");

      const result = call("read-dir", [createString(dirPath)]);
      expect(result.type).toBe("list");

      const entries = result.value as any[];
      const names = entries.map((e: any) => e.value.get("name")?.value);

      expect(names).toContain("a.txt");
      expect(names).toContain("b.txt");
      expect(names.length).toBe(2);
    });

    test("returns empty list for an empty directory", () => {
      const emptyDir = path.join(tmpDir, "empty-dir");
      fs.mkdirSync(emptyDir, { recursive: true });

      const result = call("read-dir", [createString(emptyDir)]);
      expect(result.type).toBe("list");
      expect((result.value as any[]).length).toBe(0);
    });

    test("returns nil for a nonexistent directory", () => {
      const result = call("read-dir", [createString("/nonexistent/dir")]);
      expect(result.type).toBe("nil");
    });

    test("includes isFile and isDirectory info for entries", () => {
      const dirPath = path.join(tmpDir, "readdir-mixed");
      fs.mkdirSync(dirPath, { recursive: true });
      fs.writeFileSync(path.join(dirPath, "file.txt"), "data");
      fs.mkdirSync(path.join(dirPath, "subdir"));

      const result = call("read-dir", [createString(dirPath)]);
      expect(result.type).toBe("list");

      const entries = result.value as any[];
      const entryMap = new Map<string, { isFile: boolean; isDirectory: boolean }>();

      for (const entry of entries) {
        const map = entry.value as Map<string, any>;
        const name = map.get("name")?.value;
        const isFile = map.get("isFile")?.value;
        const isDir = map.get("isDirectory")?.value;
        entryMap.set(name, { isFile, isDirectory: isDir });
      }

      expect(entryMap.get("file.txt")?.isFile).toBe(true);
      expect(entryMap.get("file.txt")?.isDirectory).toBe(false);
      expect(entryMap.get("subdir")?.isFile).toBe(false);
      expect(entryMap.get("subdir")?.isDirectory).toBe(true);
    });

    test("rejects non-string argument", () => {
      const result = callEither("read-dir", [createNumber(42)]);
      expect(Either.isLeft(result)).toBe(true);
    });

    test("rejects wrong argument count", () => {
      const result = callEither("read-dir", []);
      expect(Either.isLeft(result)).toBe(true);
    });
  });

  // --- file-remove ---

  describe("file-remove", () => {
    test("deletes an existing file", () => {
      const filePath = path.join(tmpDir, "to-delete.txt");
      fs.writeFileSync(filePath, "delete me");
      expect(fs.existsSync(filePath)).toBe(true);

      const result = call("file-remove", [createString(filePath)]);
      // #361: honest boolean return (was nil on both paths).
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(true);
      expect(fs.existsSync(filePath)).toBe(false);
    });

    test("returns false for a nonexistent file — honest failure (#361)", () => {
      const filePath = path.join(tmpDir, "does-not-exist.txt");
      expect(fs.existsSync(filePath)).toBe(false);

      const result = call("file-remove", [createString(filePath)]);
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(false);
    });

    test("rejects non-string argument", () => {
      const result = callEither("file-remove", [createNumber(42)]);
      expect(Either.isLeft(result)).toBe(true);
    });

    test("rejects wrong argument count", () => {
      const result = callEither("file-remove", []);
      expect(Either.isLeft(result)).toBe(true);
    });
  });

  // --- read-file-content ---

  describe("read-file-content", () => {
    test("reads file contents as a string", () => {
      const filePath = path.join(tmpDir, "read-test.txt");
      fs.writeFileSync(filePath, "file content here");
      const result = call("read-file-content", [createString(filePath)]);
      expect(result.type).toBe("string");
      expect(result.value).toBe("file content here");
    });

    test("returns nil for nonexistent file", () => {
      const result = call("read-file-content", [createString("/nonexistent/file.txt")]);
      expect(result.type).toBe("nil");
    });

    test("reads multi-line file content", () => {
      const filePath = path.join(tmpDir, "multiline.txt");
      fs.writeFileSync(filePath, "line1\nline2\nline3");
      const result = call("read-file-content", [createString(filePath)]);
      expect(result.type).toBe("string");
      expect(result.value).toBe("line1\nline2\nline3");
    });
  });

  // --- write-file-content (synchronous write; BUG-33 / #45) ---

  describe("write-file-content", () => {
    test("writes the file synchronously — file exists on disk immediately after return", () => {
      const filePath = path.join(tmpDir, "write-test.txt");
      const result = call("write-file-content", [createString(filePath), createString("written data")]);
      expect(result.type).toBe("nil");
      // BUG-33/#45: the sync path must write BEFORE returning (was fire-and-forget,
      // so an immediate read missed the file). Mirrors the file-copy assertions.
      expect(fs.existsSync(filePath)).toBe(true);
      expect(fs.readFileSync(filePath, "utf-8")).toBe("written data");
    });

    test("returns Left when the write fails (unwritable target)", () => {
      // A directory is not writable as a file -> writeFileSync throws -> Either.left.
      const result = callEither("write-file-content", [createString(tmpDir), createString("x")]);
      expect(Either.isLeft(result)).toBe(true);
    });

    test("rejects wrong argument count", () => {
      const result = callEither("write-file-content", [createString("path")]);
      expect(Either.isLeft(result)).toBe(true);
    });

    test("rejects non-string arguments", () => {
      const result = callEither("write-file-content", [createNumber(1), createNumber(2)]);
      expect(Either.isLeft(result)).toBe(true);
    });
  });

  // --- file-write-as, THE DOOR (r163, SPEC-345) ---
  // The decision of the user (2026-11-30): ONE primitive checks the identity of
  // a file and changes it through the SAME open file, in one call. Whoever a
  // file is read to be, and the change of it, are no longer two steps in which
  // another file can take its place.
  //   (file-write-as <path> <change> <identity> [<mode>]) →
  //     ("written" <identity>) | ("not-written" <reason> [<text>]) | ("failed" <reason> <text>)
  // A wrong ARGUMENT is an error, thrown before any file is touched.
  // Two matrices: every field against every wrong shape, and every well-formed
  // ask against every answer of the file system.
  describe("file-write-as — the door (SPEC-345)", () => {
    let n = 0;
    const fresh = (name: string): string => {
      const dir = path.join(tmpDir, `door-${name}-${n++}`);
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    };
    const S = createString;
    const N = createNumber;
    const L = createList;
    const T = createBoolean(true);
    const NIL = createNil();
    const idOf = (p: string): string => {
      const id = fileEntryObjectId(p);
      if (id === null || id === "") throw new Error(`no identity for ${p}`);
      return id;
    };
    const ask = (args: TLispValue[]) => callEither("file-write-as", args);
    const words = (result: ReturnType<typeof callEither>): string[] => {
      if (Either.isLeft(result)) throw new Error(`the door threw: ${String(result.left.message)}`);
      return (result.right.value as Array<{ value: unknown }>).map((one) => String(one.value));
    };
    const content = "NEW\n";
    const isLink = (p: string): boolean => fs.lstatSync(p).isSymbolicLink();
    const text = (p: string): string => fs.readFileSync(p, "utf-8");
    const asides = (dir: string): string[] => fs.readdirSync(dir).filter((one) => one.includes(".tmax-door-"));

    // MATRIX 1 — every field against every wrong shape. Each is an error, and
    // the file that was asked about is as it was: its bytes, its identity,
    // and nothing new beside it.
    test("MATRIX 1: every field against every wrong shape is an error, and no file is touched", () => {
      const dir = fresh("shapes");
      const file = path.join(dir, "a.txt");
      const source = path.join(dir, "bytes.bin");
      fs.writeFileSync(file, "OLD\n");
      fs.writeFileSync(source, Buffer.from([0, 1, 2, 255]));
      const id = idOf(file);
      const entries = fs.readdirSync(dir).sort();
      const shape = (name: string, ...args: TLispValue[]): [string, TLispValue[]] => [name, args];
      const shapes: Array<[string, TLispValue[]]> = [
        // How many (4).
        shape("no argument"),
        shape("a path alone", S(file)),
        shape("a path and a change", S(file), S(content)),
        shape("five arguments", S(file), S(content), S(id), N(420), N(420)),
        // The path (5).
        shape("the path is a number", N(1), S(content), S(id)),
        shape("the path is nil", NIL, S(content), S(id)),
        shape("the path is t", T, S(content), S(id)),
        shape("the path is a list", L([]), S(content), S(id)),
        shape("the path is empty", S(""), S(content), S(id)),
        // The change (11).
        shape("the change is a number", S(file), N(1), S(id)),
        shape("the change is nil", S(file), NIL, S(id)),
        shape("the change is t", S(file), T, S(id)),
        shape("the change is an empty list", S(file), L([]), S(id)),
        shape("the change is (list \"write\")", S(file), L([S("write")]), S(id)),
        shape("the change is (list \"remove\" \"x\")", S(file), L([S("remove"), S("x")]), S(id)),
        shape("the change is (list \"file\")", S(file), L([S("file")]), S(id)),
        shape("the change is (list \"file\" 42)", S(file), L([S("file"), N(42)]), S(id)),
        shape("the change is (list \"file\" <path> <path>)", S(file), L([S("file"), S(source), S(source)]), S(id)),
        shape("the change is (list \"file\" <a path that is not there>)", S(file), L([S("file"), S(path.join(dir, "not-there.bin"))]), S(id)),
        shape("the change is (list 1 2)", S(file), L([N(1), N(2)]), S(id)),
        // The identity (14).
        shape("the identity is a number", S(file), S(content), N(1)),
        shape("the identity is nil", S(file), S(content), NIL),
        shape("the identity is t", S(file), S(content), T),
        shape("the identity is a list", S(file), S(content), L([])),
        shape("the identity is \"abc\"", S(file), S(content), S("abc")),
        shape("the identity is \"1:\"", S(file), S(content), S("1:")),
        shape("the identity is \":2\"", S(file), S(content), S(":2")),
        shape("the identity is \"1:2:3\"", S(file), S(content), S("1:2:3")),
        shape("the identity is \" 1:2\"", S(file), S(content), S(" 1:2")),
        shape("the identity is \"1:2 \"", S(file), S(content), S("1:2 ")),
        shape("the identity is \"1:2\" and a newline", S(file), S(content), S("1:2\n")),
        shape("the identity is \"-1:2\"", S(file), S(content), S("-1:2")),
        shape("the identity is \"1:-2\"", S(file), S(content), S("1:-2")),
        shape("the identity is \"new \"", S(file), S(content), S("new ")),
        // The mode (9; two of them together with the change).
        shape("\"new\" with (list \"remove\")", S(file), L([S("remove")]), S("new")),
        shape("the mode is a string", S(file), S(content), S(id), S("420")),
        shape("the mode is nil", S(file), S(content), S(id), NIL),
        shape("the mode is t", S(file), S(content), S(id), T),
        shape("the mode is a list", S(file), S(content), S(id), L([])),
        shape("the mode is 1.5", S(file), S(content), S(id), N(1.5)),
        shape("the mode is -1", S(file), S(content), S(id), N(-1)),
        shape("the mode is 512", S(file), S(content), S(id), N(512)),
        shape("a mode with (list \"remove\")", S(file), L([S("remove")]), S(id), N(420)),
      ];
      for (const [name, args] of shapes) {
        const result = ask(args);
        expect(Either.isLeft(result), name).toBe(true);
        expect(text(file), name).toBe("OLD\n");
        expect(idOf(file), name).toBe(id);
        expect(fs.readdirSync(dir).sort(), name).toEqual(entries);
      }
      // The row count, by script: 4 of the count, 5 of the path, 11 of the
      // change, 14 of the identity, 9 of the mode (two with the change).
      expect(shapes).toHaveLength(43);
    });

    // MATRIX 2 — every well-formed ask against every answer of the file system.
    // Each row makes the state of a path, takes its identity, asks the door,
    // and reads what stands there after. Nothing is left beside the path.
    type Given = { path: string; identity: string };
    type Row = { name: string; given: (dir: string) => Given; answer: (g: Given) => string[]; after: (dir: string, g: Given) => void };
    const stands = (p: string, what: string) => (): void => { expect(text(p)).toBe(what); };
    // Absence by lstat: existsSync says false for a dangling link that survived too.
    const nothing = (p: string) => (): void => { expect(fs.lstatSync(p, { throwIfNoEntry: false })).toBeUndefined(); };
    const replaced = (dir: string): { path: string; identity: string } => {
      const p = path.join(dir, "a.txt");
      fs.writeFileSync(p, "OLD\n");
      const id = idOf(p);
      const other = path.join(dir, "other.txt");
      fs.writeFileSync(other, "ANOTHER HAND\n");
      fs.renameSync(other, p);
      return { path: p, identity: id };
    };
    const linkTo = (dir: string, target: string): string => {
      const p = path.join(dir, "a.txt");
      fs.symlinkSync(target, p);
      return p;
    };
    const link = (dir: string, target: string, name = "target.txt"): { file: string; target: string } => {
      const t = path.join(dir, name);
      fs.writeFileSync(t, "TARGET\n");
      return { file: linkTo(dir, target), target: t };
    };

    test("MATRIX 2a: a write — every answer of the file system, and what stands after it", () => {
      const written = (id: (g: Given) => string) => (g: Given): string[] => ["written", id(g)];
      const not = (...reason: string[]) => (): string[] => reason;
      const write: Row[] = [
        { name: "a file, by its identity",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.writeFileSync(p, "OLD\n"); return { path: p, identity: idOf(p) }; },
          answer: written((g) => g.identity), after: (_d, g) => { expect(text(g.path)).toBe(content); expect(idOf(g.path)).toBe(g.identity); } },
        { name: "THE RACE: a file REPLACED after its identity was read",
          given: replaced, answer: not("not-written", "not-the-same-file"), after: (dir, g) => stands(g.path, "ANOTHER HAND\n")() },
        { name: "a file, by \"new\"",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.writeFileSync(p, "OLD\n"); return { path: p, identity: "new" }; },
          answer: not("not-written", "exists"), after: (_d, g) => stands(g.path, "OLD\n")() },
        { name: "a file, by the identity of ANOTHER file",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.writeFileSync(p, "OLD\n"); const other = path.join(dir, "b.txt"); fs.writeFileSync(other, "OTHER\n"); return { path: p, identity: idOf(other) }; },
          answer: not("not-written", "not-the-same-file"), after: (_d, g) => stands(g.path, "OLD\n")() },
        { name: "a file that is not there, by an identity",
          given: (dir) => ({ path: path.join(dir, "a.txt"), identity: "1:1" }),
          answer: not("not-written", "no-such-file"), after: (_d, g) => nothing(g.path)() },
        { name: "a file that is not there, by \"new\"",
          given: (dir) => ({ path: path.join(dir, "a.txt"), identity: "new" }),
          answer: written((g) => idOf(g.path)), after: (_d, g) => stands(g.path, content)() },
        { name: "a folder of the path that is not there, by \"new\"",
          given: (dir) => ({ path: path.join(dir, "no-folder", "a.txt"), identity: "new" }),
          answer: not("not-written", "no-such-file"), after: (_d, g) => nothing(g.path)() },
        { name: "a folder of the path that is a file, by \"new\"",
          given: (dir) => { fs.writeFileSync(path.join(dir, "plain"), "PLAIN"); return { path: path.join(dir, "plain", "a.txt"), identity: "new" }; },
          answer: not("not-written", "no-such-file"), after: (_d, g) => { expect(fs.statSync(path.dirname(g.path)).isFile()).toBe(true); } },
        { name: "a link to a file, by its target's identity",
          given: (dir) => { const l = link(dir, "target.txt"); return { path: l.file, identity: idOf(l.target) }; },
          answer: not("not-written", "link"), after: (dir, g) => { stands(path.join(dir, "target.txt"), "TARGET\n")(); expect(isLink(g.path)).toBe(true); } },
        { name: "a link to a file, by its OWN identity",
          given: (dir) => { const l = link(dir, "target.txt"); return { path: l.file, identity: idOf(l.file) }; },
          answer: not("not-written", "link"), after: (dir, g) => { stands(path.join(dir, "target.txt"), "TARGET\n")(); expect(isLink(g.path)).toBe(true); } },
        { name: "a link to a file, by \"new\"",
          given: (dir) => ({ path: link(dir, "target.txt").file, identity: "new" }),
          answer: not("not-written", "exists"), after: (dir, g) => { stands(path.join(dir, "target.txt"), "TARGET\n")(); expect(isLink(g.path)).toBe(true); } },
        { name: "a link whose target is not there, by \"new\"",
          given: (dir) => ({ path: linkTo(dir, "not-there.txt"), identity: "new" }),
          answer: not("not-written", "exists"), after: (dir, g) => { expect(isLink(g.path)).toBe(true); expect(fs.existsSync(path.join(dir, "not-there.txt"))).toBe(false); } },
        { name: "a link to a folder, by the folder's identity",
          given: (dir) => { fs.mkdirSync(path.join(dir, "inner")); return { path: linkTo(dir, "inner"), identity: idOf(path.join(dir, "inner")) }; },
          answer: not("not-written", "link"), after: (dir) => { expect(fs.readdirSync(path.join(dir, "inner"))).toEqual([]); } },
        { name: "a folder, by its identity",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.mkdirSync(p); return { path: p, identity: idOf(p) }; },
          answer: not("not-written", "not-a-file"), after: (_d, g) => { expect(fs.statSync(g.path).isDirectory()).toBe(true); } },
        { name: "a pipe, by its identity",
          given: (dir) => { const p = path.join(dir, "a.txt"); execFileSync("mkfifo", [p]); return { path: p, identity: idOf(p) }; },
          answer: not("not-written", "not-a-file"), after: (_d, g) => { expect(fs.statSync(g.path).isFIFO()).toBe(true); } },
        { name: "a file, by \"\" (no identity asked) on a file system that gives one",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.writeFileSync(p, "OLD\n"); return { path: p, identity: "" }; },
          answer: not("not-written", "not-the-same-file"), after: (_d, g) => stands(g.path, "OLD\n")() },
        { name: "a file through a folder that is a link, by the identity of the file it names",
          given: (dir) => { const real = path.join(dir, "real"); fs.mkdirSync(real); const file = path.join(real, "a.txt"); fs.writeFileSync(file, "OLD\n"); fs.symlinkSync("real", path.join(dir, "folder-link")); return { path: path.join(dir, "folder-link", "a.txt"), identity: idOf(file) }; },
          answer: written((g) => g.identity), after: (dir) => stands(path.join(dir, "real", "a.txt"), content)() },
        { name: "a file through a folder that was REPLACED by a link to another folder, by the first file's identity",
          given: (dir) => { const real = path.join(dir, "real"); const other = path.join(dir, "other"); fs.mkdirSync(real); fs.mkdirSync(other); const file = path.join(real, "a.txt"); fs.writeFileSync(file, "REAL\n"); fs.writeFileSync(path.join(other, "a.txt"), "OTHER\n"); const id = idOf(file); fs.renameSync(real, path.join(dir, "moved")); fs.symlinkSync("other", real); return { path: file, identity: id }; },
          answer: not("not-written", "not-the-same-file"), after: (dir) => { stands(path.join(dir, "other", "a.txt"), "OTHER\n")(); stands(path.join(dir, "moved", "a.txt"), "REAL\n")(); } },
      ];
      for (const row of write) {
        const dir = fresh("write");
        const given = row.given(dir);
        const folder = path.dirname(given.path);
        const before = snapshot(folder);
        const got = words(ask([S(given.path), S(content), S(given.identity)]));
        expect(got, row.name).toEqual(row.answer(given));
        row.after(dir, given);
        expect(asides(dir), row.name).toEqual([]);
        // The whole folder afterwards: what was not written is as it was, entry by entry — identity
        // included; what was written changed the path asked about, and nothing else.
        const after = snapshot(folder);
        const asked = path.basename(given.path);
        if (got[0] === "written") expect(without(after, asked), `${row.name}: nothing else changed`).toEqual(without(before, asked));
        else expect(after, `${row.name}: nothing changed`).toEqual(before);
      }
      // The row count, by script.
      expect(write).toHaveLength(18);
    });

    test("MATRIX 2b: a removal — every answer of the file system, and what stands after it", () => {
      const remove = L([S("remove")]);
      const written = (id: (g: Given) => string) => (g: Given): string[] => ["written", id(g)];
      const not = (...reason: string[]) => (): string[] => reason;
      const rows: Row[] = [
        { name: "a file, by its identity",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.writeFileSync(p, "OLD\n"); return { path: p, identity: idOf(p) }; },
          answer: written((g) => g.identity), after: (_d, g) => nothing(g.path)() },
        { name: "THE RACE: a file REPLACED after its identity was read",
          given: replaced, answer: not("not-written", "not-the-same-file"), after: (_d, g) => stands(g.path, "ANOTHER HAND\n")() },
        { name: "a file, by the identity of ANOTHER file",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.writeFileSync(p, "OLD\n"); const other = path.join(dir, "b.txt"); fs.writeFileSync(other, "OTHER\n"); return { path: p, identity: idOf(other) }; },
          answer: not("not-written", "not-the-same-file"), after: (_d, g) => stands(g.path, "OLD\n")() },
        { name: "a file that is not there, by an identity",
          given: (dir) => ({ path: path.join(dir, "a.txt"), identity: "1:1" }),
          answer: not("not-written", "no-such-file"), after: (_d, g) => nothing(g.path)() },
        { name: "a link, by its OWN identity",
          given: (dir) => { const l = link(dir, "target.txt"); return { path: l.file, identity: idOf(l.file) }; },
          answer: written((g) => g.identity), after: (dir, g) => { nothing(g.path)(); stands(path.join(dir, "target.txt"), "TARGET\n")(); } },
        { name: "a link, by its target's identity",
          given: (dir) => { const l = link(dir, "target.txt"); return { path: l.file, identity: idOf(l.target) }; },
          answer: not("not-written", "not-the-same-file"), after: (dir, g) => { expect(isLink(g.path)).toBe(true); stands(path.join(dir, "target.txt"), "TARGET\n")(); } },
        { name: "a link whose target is not there, by its own identity",
          given: (dir) => { const p = linkTo(dir, "not-there.txt"); return { path: p, identity: idOf(p) }; },
          answer: written((g) => g.identity), after: (_d, g) => nothing(g.path)() },
        { name: "a link to a folder, by its own identity",
          given: (dir) => { fs.mkdirSync(path.join(dir, "inner")); const p = linkTo(dir, "inner"); return { path: p, identity: idOf(p) }; },
          answer: written((g) => g.identity), after: (dir, g) => { nothing(g.path)(); expect(fs.statSync(path.join(dir, "inner")).isDirectory()).toBe(true); } },
        { name: "a folder, by its identity",
          given: (dir) => { const p = path.join(dir, "a.txt"); fs.mkdirSync(p); return { path: p, identity: idOf(p) }; },
          answer: not("not-written", "not-a-file"), after: (_d, g) => { expect(fs.statSync(g.path).isDirectory()).toBe(true); } },
        { name: "a file through a folder that is a link, by its identity",
          given: (dir) => { const real = path.join(dir, "real"); fs.mkdirSync(real); const file = path.join(real, "a.txt"); fs.writeFileSync(file, "OLD\n"); fs.symlinkSync("real", path.join(dir, "folder-link")); return { path: path.join(dir, "folder-link", "a.txt"), identity: idOf(file) }; },
          answer: written((g) => g.identity), after: (dir) => { expect(fs.readdirSync(path.join(dir, "real"))).toEqual([]); } },
      ];
      for (const row of rows) {
        const dir = fresh("remove");
        const given = row.given(dir);
        const folder = path.dirname(given.path);
        const before = snapshot(folder);
        const got = words(ask([S(given.path), remove, S(given.identity)]));
        expect(got, row.name).toEqual(row.answer(given));
        row.after(dir, given);
        expect(asides(dir), row.name).toEqual([]);
        // The whole folder afterwards: a removal that did not happen changed nothing; one that
        // happened removed the entry asked about, and nothing else.
        const after = snapshot(folder);
        const asked = path.basename(given.path);
        if (got[0] === "written") expect(after, `${row.name}: only the entry asked about is gone`).toEqual(without(before, asked));
        else expect(after, `${row.name}: nothing changed`).toEqual(before);
      }
      // The row count, by script.
      expect(rows).toHaveLength(10);
    });

    test.skipIf(process.getuid?.() === 0)("a file that may not be written is not written: cannot-open, and the system's words ride along", () => {
      const dir = fresh("readonly");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      fs.chmodSync(file, 0o444);
      try {
        expect(words(ask([S(file), S(content), S(idOf(file))]))).toEqual(["not-written", "cannot-open", expect.stringContaining("EACCES")]);
        expect(text(file)).toBe("OLD\n");
      } finally {
        fs.chmodSync(file, 0o644);
      }
    });

    // The bytes of another file: whole, as they are (a T-Lisp string cannot carry them).
    test("the bytes of a file, whole: (list \"file\" <path>) writes every byte, NUL and 255 among them", () => {
      const dir = fresh("bytes");
      const source = path.join(dir, "blob.bin");
      const file = path.join(dir, "a.txt");
      const bytes = Buffer.from([0, 1, 2, 10, 13, 255, 0, 0, 7]);
      fs.writeFileSync(source, bytes);
      fs.writeFileSync(file, "OLD\n");
      expect(words(ask([S(file), L([S("file"), S(source)]), S(idOf(file))]))).toEqual(["written", idOf(file)]);
      expect(fs.readFileSync(file).equals(bytes)).toBe(true);
    });

    test("an empty content over a file that has one: written, no byte written, the file is empty", () => {
      const dir = fresh("empty");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD CONTENT\n");
      const write = spyOn(fs, "writeSync");
      try {
        expect(words(ask([S(file), S(""), S(idOf(file))]))).toEqual(["written", idOf(file)]);
        expect(write).not.toHaveBeenCalled();
      } finally {
        write.mockRestore();
      }
      expect(fs.statSync(file).size).toBe(0);
    });

    // THE MODE. The door gives the executable bit the mode asks for, through
    // the open file, and leaves every other bit as the file has it.
    // THE PERMISSION BITS. A system takes the set-user-ID and set-group-ID bits
    // from a file it saw written. So the bits are read again through the open
    // file after the last byte, and "written" is said only when they are as
    // they must be: the file's own bits, with the executable bit asked for.
    test("the permission bits: the executable bit asked for is given; every other bit is the file's own — read after the write, and set back when the write took one", () => {
      const cases: Array<[number, number | null, number]> = [
        [0o644, 493, 0o755],
        [0o755, 420, 0o644],
        [0o600, 493, 0o700],
        [0o600, 420, 0o600],
        [0o755, 0, 0o644],
        [0o4644, 493, 0o4755],
        [0o4755, 420, 0o4644],
        // Bits a system takes from a file it saw written: put back.
        [0o4755, 493, 0o4755],
        [0o4755, null, 0o4755],
        [0o2755, 493, 0o2755],
        [0o2755, null, 0o2755],
        [0o6755, null, 0o6755],
        [0o1755, 493, 0o1755],
        [0o1777, null, 0o1777],
        [0o4644, null, 0o4644],
        [0o2644, null, 0o2644],
      ];
      for (const [had, asked, want] of cases) {
        const dir = fresh("mode");
        const file = path.join(dir, "a.txt");
        fs.writeFileSync(file, "OLD\n");
        fs.chmodSync(file, had);
        const id = idOf(file);
        const answer = asked === null
          ? ask([S(file), S(content), S(id)])
          : ask([S(file), S(content), S(id), N(asked)]);
        expect(words(answer), `${had.toString(8)} asked ${asked}`).toEqual(["written", id]);
        expect(fs.statSync(file).mode & 0o7777, `${had.toString(8)} asked ${asked}`).toBe(want);
        expect(text(file), `${had.toString(8)} asked ${asked}`).toBe(content);
        fs.chmodSync(file, 0o644);
      }
      // The row count, by script.
      expect(cases).toHaveLength(16);
      // A file that is made, with a mode.
      const dir = fresh("mode-made");
      const made = path.join(dir, "made.sh");
      expect(words(ask([S(made), S(content), S("new"), N(493)])).slice(0, 1)).toEqual(["written"]);
      expect(fs.statSync(made).mode & 0o111).toBe(0o111);
      expect(text(made)).toBe(content);
      // An empty write keeps the bits too.
      const emptied = path.join(dir, "emptied.txt");
      fs.writeFileSync(emptied, "OLD\n");
      fs.chmodSync(emptied, 0o4755);
      expect(words(ask([S(emptied), S(""), S(idOf(emptied))]))).toEqual(["written", idOf(emptied)]);
      expect(fs.statSync(emptied).mode & 0o7777).toBe(0o4755);
      expect(fs.statSync(emptied).size).toBe(0);
      // A mode the file already has, and nothing was taken: nothing is set.
      const same = path.join(dir, "same.txt");
      fs.writeFileSync(same, "x");
      const chmod = spyOn(fs, "fchmodSync");
      try {
        expect(words(ask([S(same), S("y"), S(idOf(same)), N(420)]))[0]).toBe("written");
        expect(chmod).not.toHaveBeenCalled();
        expect(text(same)).toBe("y");
      } finally {
        chmod.mockRestore();
      }
    });

    test("when the bits cannot be made as they must be, the door says failed — never written — and the bytes are in the file", () => {
      const real = fs.fstatSync.bind(fs);
      /** The reading after the write: the first reading is the open's. */
      const afterTheWrite = (answer: (stat: fs.BigIntStats, fd: number) => fs.BigIntStats): { touched: () => number; restore: () => void } => {
        let readings = 0;
        const spy = spyOn(fs, "fstatSync").mockImplementation(((fd: number, o?: fs.StatOptions) => {
          const stat = real(fd, o) as fs.BigIntStats;
          readings += 1;
          return readings === 1 ? stat : answer(stat, fd);
        }) as typeof fs.fstatSync);
        return { touched: () => readings, restore: () => spy.mockRestore() };
      };
      const prepare = (name: string, had: number): string => {
        const file = path.join(fresh(name), "a.txt");
        fs.writeFileSync(file, "OLD\n");
        fs.chmodSync(file, had);
        return file;
      };
      // (a) The reading after the write fails.
      const unreadable = prepare("bits-unread", 0o644);
      const a = afterTheWrite(() => {
        throw new Error("cannot be asked");
      });
      try {
        expect(words(ask([S(unreadable), S(content), S(idOf(unreadable)), N(493)])).slice(0, 2)).toEqual(["failed", "mode-failed"]);
        expect(a.touched()).toBe(2);
      } finally {
        a.restore();
      }
      expect(text(unreadable)).toBe(content);
      expect(fs.statSync(unreadable).mode & 0o7777).toBe(0o644); // no x: the reading that failed was before any setting
      // (b) The setting "succeeds" and changes nothing.
      const unchanged = prepare("bits-unchanged", 0o644);
      const noop = spyOn(fs, "fchmodSync").mockImplementation((() => undefined) as unknown as typeof fs.fchmodSync);
      try {
        const got = words(ask([S(unchanged), S(content), S(idOf(unchanged)), N(493)]));
        expect(got.slice(0, 2)).toEqual(["failed", "mode-failed"]);
        expect(got[2]).toContain("not 0755 as they must be");
      } finally {
        noop.mockRestore();
      }
      expect(text(unchanged)).toBe(content);
      expect(fs.statSync(unchanged).mode & 0o7777).toBe(0o644); // the setting really changed nothing
      // (c) A bit the system took and does not give back.
      const stripped = prepare("bits-stripped", 0o4755);
      //    On the real disk: the write took the bit (it does on this system), and the door's
      //    setting is made to do nothing — so the file really has 0755 when it is read again.
      const noopToo = spyOn(fs, "fchmodSync").mockImplementation((() => undefined) as unknown as typeof fs.fchmodSync);
      try {
        expect(fs.statSync(stripped).mode & 0o7777).toBe(0o4755);
        const got = words(ask([S(stripped), S(content), S(idOf(stripped))]));
        expect(got.slice(0, 2)).toEqual(["failed", "mode-failed"]);
        expect(got[2]).toBe("the file's permission bits are 0755 after the write, not 04755 as they must be");
        expect(noopToo).toHaveBeenCalledTimes(1);
      } finally {
        noopToo.mockRestore();
      }
      expect(text(stripped)).toBe(content);
      expect(fs.statSync(stripped).mode & 0o7777).toBe(0o755);
    });

    // A change that began and did not end is "failed", never "written".
    test("a write that fails after the open is failed: the handle is closed, nothing is reported as written", () => {
      const dir = fresh("fails");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD CONTENT\n");
      const write = spyOn(fs, "writeSync").mockImplementation((() => {
        throw new Error("disk full");
      }) as unknown as typeof fs.writeSync);
      const close = spyOn(fs, "closeSync");
      try {
        expect(words(ask([S(file), S("NEW\n"), S(idOf(file))]))).toEqual(["failed", "write-failed", "the write failed: disk full"]);
        expect(write).toHaveBeenCalledTimes(1);
        expect(close).toHaveBeenCalledTimes(1);
      } finally {
        write.mockRestore();
        close.mockRestore();
      }
      // The file is truncated before the write: it may hold part of the change.
      expect(text(file)).toBe("");
    });

    test("a write that is short every time ends with the whole content on disk, and is written", () => {
      const dir = fresh("short");
      const file = path.join(dir, "a.txt");
      // 12 bytes: a(1) é(2) 漢(3) 😀(4) z(1) newline(1).
      const whole = "aé漢😀z\n";
      const real = fs.writeSync.bind(fs);
      const write = spyOn(fs, "writeSync").mockImplementation(((fd: number, buffer: Buffer, offset = 0, length = buffer.length) =>
        real(fd, buffer, offset, Math.min(3, length))) as unknown as typeof fs.writeSync);
      try {
        expect(words(ask([S(file), S(whole), S("new")]))[0]).toBe("written");
        expect(write).toHaveBeenCalledTimes(4);
      } finally {
        write.mockRestore();
      }
      expect(text(file)).toBe(whole);
    });

    test("a write that writes NOTHING is failed — it never spins and is never reported as written", () => {
      const dir = fresh("writes-nothing");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD CONTENT\n");
      const write = spyOn(fs, "writeSync").mockImplementation((() => 0) as unknown as typeof fs.writeSync);
      try {
        const got = words(ask([S(file), S("NEW\n"), S(idOf(file))]));
        expect(got.slice(0, 2)).toEqual(["failed", "write-failed"]);
        expect(got[2]).toContain("took no more bytes");
        expect(write).toHaveBeenCalledTimes(1);
      } finally {
        write.mockRestore();
      }
      // The file was truncated before the write: it is empty, and that is said, not hidden.
      expect(text(file)).toBe("");
    });

    test("a write that fails after some bytes is failed, and the file holds exactly the bytes written before it", () => {
      const dir = fresh("writes-part");
      const file = path.join(dir, "a.txt");
      // 12 bytes: a(1) é(2) 漢(3) 😀(4) z(1) newline(1).
      const whole = Buffer.from("aé漢😀z\n", "utf-8");
      const real = fs.writeSync.bind(fs);
      let calls = 0;
      const write = spyOn(fs, "writeSync").mockImplementation(((fd: number, buffer: Buffer, offset = 0, length = buffer.length) => {
        calls += 1;
        if (calls === 2) throw new Error("disk full");
        return real(fd, buffer, offset, Math.min(5, length));
      }) as unknown as typeof fs.writeSync);
      try {
        const got = words(ask([S(file), S(whole.toString("utf-8")), S("new")]));
        expect(got).toEqual(["failed", "write-failed", "the write failed: disk full"]);
        expect(write).toHaveBeenCalledTimes(2);
      } finally {
        write.mockRestore();
      }
      expect(fs.readFileSync(file).equals(whole.subarray(0, 5))).toBe(true);
    });

    test("a refused write truncates nothing and writes nothing: the handle is closed", () => {
      const dir = fresh("refused");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD CONTENT\n");
      const write = spyOn(fs, "writeSync");
      const truncate = spyOn(fs, "ftruncateSync");
      const close = spyOn(fs, "closeSync");
      try {
        expect(words(ask([S(file), S("NEW\n"), S("1:1")]))).toEqual(["not-written", "not-the-same-file"]);
        expect(write).not.toHaveBeenCalled();
        expect(truncate).not.toHaveBeenCalled();
        expect(close).toHaveBeenCalledTimes(1);
      } finally {
        write.mockRestore();
        truncate.mockRestore();
        close.mockRestore();
      }
      expect(text(file)).toBe("OLD CONTENT\n");
    });

    test("a mode that cannot be set after a good write is failed: the content is in the file, the bit is not", () => {
      const dir = fresh("mode-fails");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      const chmod = spyOn(fs, "fchmodSync").mockImplementation((() => {
        throw new Error("not permitted");
      }) as unknown as typeof fs.fchmodSync);
      try {
        expect(words(ask([S(file), S(content), S(idOf(file)), N(493)]))).toEqual(["failed", "mode-failed", "the setting of the permission bits failed: not permitted"]);
      } finally {
        chmod.mockRestore();
      }
      expect(text(file)).toBe(content);
      expect(fs.statSync(file).mode & 0o111).toBe(0);
    });

    test("a close that fails is never a written file, and never hides the write's own error", () => {
      const dir = fresh("close-fails");
      const file = path.join(dir, "a.txt");
      const close = spyOn(fs, "closeSync").mockImplementation((() => {
        throw new Error("close failed");
      }) as unknown as typeof fs.closeSync);
      try {
        expect(words(ask([S(file), S(content), S("new")]))).toEqual(["failed", "write-failed", "the close of the open file failed: close failed"]);
      } finally {
        close.mockRestore();
      }
      expect(text(file)).toBe(content); // every byte is in; only the close is said to have failed
      const other = path.join(dir, "b.txt");
      fs.writeFileSync(other, "OLD\n");
      const write = spyOn(fs, "writeSync").mockImplementation((() => {
        throw new Error("disk full");
      }) as unknown as typeof fs.writeSync);
      const close2 = spyOn(fs, "closeSync").mockImplementation((() => {
        throw new Error("close failed");
      }) as unknown as typeof fs.closeSync);
      try {
        expect(words(ask([S(other), S(content), S(idOf(other))]))).toEqual(["failed", "write-failed", "the write failed: disk full"]);
      } finally {
        write.mockRestore();
        close2.mockRestore();
      }
      expect(text(other)).toBe(""); // truncated before the write that failed: empty, and that is said
    });

    // THE OPEN FILE IS WHAT IS WRITTEN, NOT THE NAME. The name is replaced
    // AFTER the open and its identity check, BEFORE the truncation: the bytes
    // still go to the file that was opened (kept reachable by a hard link),
    // never to the replacement, and the answer names the file written.
    test("THE OPEN FILE: the name replaced after the open and before the write — the bytes go to the file that was opened, the replacement is untouched", () => {
      const dir = fresh("open-file");
      const file = path.join(dir, "a.txt");
      const keep = path.join(dir, "keep.txt");
      fs.writeFileSync(file, "OLD\n");
      fs.linkSync(file, keep);
      const id = idOf(file);
      const real = fs.ftruncateSync.bind(fs);
      const replacement = path.join(dir, "replacement.txt");
      fs.writeFileSync(replacement, "ANOTHER HAND\n");
      const truncate = spyOn(fs, "ftruncateSync").mockImplementation(((fd: number, len?: number | null) => {
        fs.renameSync(replacement, file);
        return real(fd, len ?? undefined);
      }) as typeof fs.ftruncateSync);
      try {
        expect(words(ask([S(file), S(content), S(id)]))).toEqual(["written", id]);
      } finally {
        truncate.mockRestore();
      }
      expect(text(file)).toBe("ANOTHER HAND\n");
      expect(text(keep)).toBe(content);
      expect(idOf(keep)).toBe(id);
    });

    // "new" MAKES a file at the open. Whatever fails after that is a change
    // that began: "failed", never "not-written" — and the made file is not
    // unlinked as a clean-up (the name may be someone else's by then).
    test("with new: a failure after the file was made is failed, and the empty file is said to stand", () => {
      const dir = fresh("new-began");
      const file = path.join(dir, "made.txt");
      const real = fs.fstatSync.bind(fs);
      const stat = spyOn(fs, "fstatSync").mockImplementation((() => {
        throw new Error("could not ask");
      }) as unknown as typeof fs.fstatSync);
      const unlink = spyOn(fs, "unlinkSync");
      const close = spyOn(fs, "closeSync");
      try {
        const got = words(ask([S(file), S(content), S("new")]));
        expect(got.slice(0, 2)).toEqual(["failed", "write-failed"]);
        expect(got[2]).toContain("the file was made");
        expect(close).toHaveBeenCalledTimes(1);
        expect(unlink).not.toHaveBeenCalled();
      } finally {
        stat.mockRestore();
        unlink.mockRestore();
        close.mockRestore();
      }
      expect(fs.statSync(file).size).toBe(0);
      // …and for a file that was there: nothing changed, and it is not-written.
      const there = path.join(dir, "there.txt");
      fs.writeFileSync(there, "THERE\n");
      const stat2 = spyOn(fs, "fstatSync").mockImplementation((() => {
        throw new Error("could not ask");
      }) as unknown as typeof fs.fstatSync);
      try {
        expect(words(ask([S(there), S(content), S(idOf(there))]))).toEqual(["not-written", "not-done", "the reading of the open file failed: could not ask"]);
      } finally {
        stat2.mockRestore();
      }
      expect(text(there)).toBe("THERE\n");
      // A mode that cannot be set on a made file: failed too.
      const other = path.join(dir, "other.txt");
      const chmod = spyOn(fs, "fchmodSync").mockImplementation((() => {
        throw new Error("not permitted");
      }) as unknown as typeof fs.fchmodSync);
      try {
        expect(words(ask([S(other), S(content), S("new"), N(493)])).slice(0, 2)).toEqual(["failed", "mode-failed"]);
      } finally {
        chmod.mockRestore();
      }
      expect(text(other)).toBe(content);
    });

    // EVERY ARGUMENT IS CHECKED BEFORE A FILE IS READ FOR THE CHANGE. Each
    // wrong shape of MATRIX 1, asked with a change that names a file: an
    // error, and the file is not read.
    test("MATRIX 1 with a change that names a file: every wrong shape is an error, and the named file is not read", () => {
      const dir = fresh("shapes-file");
      const file = path.join(dir, "a.txt");
      const source = path.join(dir, "bytes.bin");
      fs.writeFileSync(file, "OLD\n");
      fs.writeFileSync(source, Buffer.from([0, 1, 2, 255]));
      const id = idOf(file);
      const change = L([S("file"), S(source)]);
      const shape = (name: string, ...args: TLispValue[]): [string, TLispValue[]] => [name, args];
      const shapes: Array<[string, TLispValue[]]> = [
        shape("no argument"),
        shape("a path and a change", S(file), change),
        shape("five arguments", S(file), change, S(id), N(420), N(420)),
        shape("the path is a number", N(1), change, S(id)),
        shape("the path is nil", NIL, change, S(id)),
        shape("the path is t", T, change, S(id)),
        shape("the path is a list", L([]), change, S(id)),
        shape("the path is empty", S(""), change, S(id)),
        shape("the identity is a number", S(file), change, N(1)),
        shape("the identity is nil", S(file), change, NIL),
        shape("the identity is t", S(file), change, T),
        shape("the identity is a list", S(file), change, L([])),
        shape("the identity is \"abc\"", S(file), change, S("abc")),
        shape("the identity is \"1:\"", S(file), change, S("1:")),
        shape("the identity is \":2\"", S(file), change, S(":2")),
        shape("the identity is \"1:2:3\"", S(file), change, S("1:2:3")),
        shape("the identity is \" 1:2\"", S(file), change, S(" 1:2")),
        shape("the identity is \"1:2 \"", S(file), change, S("1:2 ")),
        shape("the identity is \"-1:2\"", S(file), change, S("-1:2")),
        shape("the identity is \"new \"", S(file), change, S("new ")),
        shape("the mode is a string", S(file), change, S(id), S("420")),
        shape("the mode is nil", S(file), change, S(id), NIL),
        shape("the mode is t", S(file), change, S(id), T),
        shape("the mode is a list", S(file), change, S(id), L([])),
        shape("the mode is 1.5", S(file), change, S(id), N(1.5)),
        shape("the mode is -1", S(file), change, S(id), N(-1)),
        shape("the mode is 512", S(file), change, S(id), N(512)),
        shape("the change names a file that is not there, with a bad mode", S(file), L([S("file"), S(path.join(dir, "not-there.bin"))]), S(id), N(512)),
      ];
      const read = spyOn(fs, "readFileSync");
      try {
        for (const [name, args] of shapes) {
          expect(Either.isLeft(ask(args)), name).toBe(true);
        }
        expect(read).not.toHaveBeenCalled();
      } finally {
        read.mockRestore();
      }
      expect(text(file)).toBe("OLD\n");
      // The row count, by script.
      expect(shapes).toHaveLength(28);
      // A named file that is a PIPE is an error, and the door does not wait
      // for it — asked in a child that is ended if it ever waits.
      const pipe = path.join(dir, "pipe");
      execFileSync("mkfifo", [pipe]);
      const script = path.join(dir, "ask.ts");
      const root = path.resolve(import.meta.dir, "../..");
      fs.writeFileSync(script, [
        `import { createFileOps } from ${JSON.stringify(path.join(root, "src/editor/api/file-ops.ts"))};`,
        `import { createString, createList } from ${JSON.stringify(path.join(root, "src/tlisp/values.ts"))};`,
        "const ops = createFileOps(undefined, () => {});",
        "const here = process.argv[2];",
        'const answer = ops.get("file-write-as")!([createString(here + "/a.txt"), createList([createString("file"), createString(here + "/pipe")]), createString("1:1")]);',
        'console.log(answer.left ? "ERROR" : "ANSWERED");',
        "",
      ].join("\n"));
      const child = Bun.spawnSync([process.execPath, script, dir], { stdout: "pipe", stderr: "pipe", timeout: 8000 });
      expect(child.exitCode, "the child ended by itself").toBe(0);
      expect(child.signalCode ?? null, "the child was not ended for waiting").toBeNull();
      expect(child.stdout.toString().trim()).toBe("ERROR");
      // …and here, with a file that is there: the same error, directly.
      expect(Either.isLeft(ask([S(file), L([S("file"), S(path.join(dir))]), S(id)]))).toBe(true);
      expect(text(file)).toBe("OLD\n");
    });

    // THE REMOVAL: a MOVE to a name nothing can stand at, a proof of what was
    // moved, a delete at that name.
    /** What a removal leaves in a folder when it is done: no name of the door's. */
    const heldIn = (dir: string): string[] => fs.readdirSync(dir).filter((one) => one.includes(".tmax-door-"));
    /** The name of a moved entry: the door's, with 16 random bytes. */
    const HELD_NAME = /^\.tmax-door-[0-9]+-[0-9a-f]{32}$/;
    /** The path an answer names: "under <path>" or "under <path>:". */
    const namedBy = (answer: string[]): string => /(?:^|\s)(\S*?\.tmax-door-[0-9]+-[0-9a-f]{32})(?=[\s:,;)|]|$)/.exec(answer[2] ?? "")?.[1] ?? "";

    test("a removal moves the entry to a name nobody can know beforehand: nothing stood at it when the door looked, and nothing is left after", () => {
      const dir = fresh("held-name");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      const id = idOf(file);
      const real = fs.renameSync.bind(fs);
      let destination = "";
      let thereBefore = true;
      const rename = spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        destination = String(b);
        thereBefore = fs.existsSync(destination);
        return real(a, b);
      }) as typeof fs.renameSync);
      try {
        expect(words(ask([S(file), L([S("remove")]), S(id)]))).toEqual(["written", id]);
        expect(rename).toHaveBeenCalledTimes(1);
      } finally {
        rename.mockRestore();
      }
      expect(thereBefore, "something stood at the destination").toBe(false);
      expect(path.dirname(destination)).toBe(dir);
      expect(path.basename(destination)).toMatch(HELD_NAME);
      expect(heldIn(dir)).toEqual([]);
      expect(fs.existsSync(file)).toBe(false);
      // Another removal of another file draws another name.
      const other = path.join(dir, "b.txt");
      fs.writeFileSync(other, "B\n");
      expect(words(ask([S(other), L([S("remove")]), S(idOf(other))]))[0]).toBe("written");
      expect(heldIn(dir)).toEqual([]);
      expect(fs.lstatSync(other, { throwIfNoEntry: false })).toBeUndefined();
      expect(snapshot(dir)).toEqual([]);
    });

    test("a removal that moves ANOTHER object — a real one, put there before the move — puts it back and deletes nothing", () => {
      const dir = fresh("put-back");
      const file = path.join(dir, "a.txt");
      const other = path.join(dir, "other.txt");
      fs.writeFileSync(file, "THE FILE\n");
      fs.writeFileSync(other, "THE OTHER\n");
      const id = idOf(file);
      const otherId = idOf(other);
      const real = fs.renameSync.bind(fs);
      let replaced = false;
      const unlink = spyOn(fs, "unlinkSync");
      const rename = spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        if (!replaced) {
          // Between the open and the move: another object takes the path.
          replaced = true;
          real(other, file);
        }
        return real(a, b);
      }) as typeof fs.renameSync);
      try {
        const got = words(ask([S(file), L([S("remove")]), S(id)]));
        expect(got.slice(0, 2)).toEqual(["not-written", "not-the-same-file"]);
        expect(got[2]).toContain("linked it back");
        // The only unlink is of the door's own name after the put-back — never of the path.
        expect(unlink).toHaveBeenCalledTimes(1);
        expect(path.basename(String(unlink.mock.calls[0]![0]))).toMatch(HELD_NAME);
      } finally {
        rename.mockRestore();
        unlink.mockRestore();
      }
      expect(replaced, "the other object took the path").toBe(true);
      expect(idOf(file)).toBe(otherId);
      expect(text(file)).toBe("THE OTHER\n");
      expect(heldIn(dir)).toEqual([]);
    });

    test("a removal whose moved entry cannot be READ is put back and said — never taken for another object, never deleted", () => {
      const dir = fresh("not-read");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "THE FILE\n");
      const id = idOf(file);
      const realRename = fs.renameSync.bind(fs);
      const realLstat = fs.lstatSync.bind(fs);
      let moved = false;
      // The move happens; only then can the moved entry not be asked about.
      const rename = spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        const done = realRename(a, b);
        moved = true;
        return done;
      }) as typeof fs.renameSync);
      const lstat = spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) => {
        if (moved && String(p).includes(".tmax-door-")) throw new Error("cannot be asked");
        return realLstat(p, o);
      }) as typeof fs.lstatSync);
      const unlink = spyOn(fs, "unlinkSync");
      try {
        const got = words(ask([S(file), L([S("remove")]), S(id)]));
        expect(got.slice(0, 2)).toEqual(["failed", "remove-failed"]);
        expect(got[2]).toContain("could not read it there");
        expect(got[2]).toContain("cannot be asked");
        // The only unlink is of the door's own name after the put-back — never of the path.
        expect(unlink).toHaveBeenCalledTimes(1);
        expect(path.basename(String(unlink.mock.calls[0]![0]))).toMatch(HELD_NAME);
      } finally {
        rename.mockRestore();
        lstat.mockRestore();
        unlink.mockRestore();
      }
      expect(text(file)).toBe("THE FILE\n");
      expect(idOf(file)).toBe(id);
      expect(heldIn(dir)).toEqual([]);
    });

    test("a removal whose name cannot be asked about moves nothing: not-done, and the file stands", () => {
      const dir = fresh("name-not-asked");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      const real = fs.lstatSync.bind(fs);
      const lstat = spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) => {
        if (String(p).includes(".tmax-door-")) throw new Error("cannot be asked");
        return real(p, o);
      }) as typeof fs.lstatSync);
      const rename = spyOn(fs, "renameSync");
      const unlink = spyOn(fs, "unlinkSync");
      try {
        expect(words(ask([S(file), L([S("remove")]), S(idOf(file))]))).toEqual(["not-written", "not-done", "the reading of the name of the move failed: cannot be asked"]);
        expect(rename).not.toHaveBeenCalled();
        expect(unlink).not.toHaveBeenCalled();
      } finally {
        lstat.mockRestore();
        rename.mockRestore();
        unlink.mockRestore();
      }
      expect(text(file)).toBe("OLD\n");
      expect(heldIn(dir)).toEqual([]);
    });

    test("every call of a removal can fail: before anything moved it is not-done; after the move it is failed, and the door names the name it used — the one on disk", () => {
      type Step = { name: string; fail: () => void; threw: string; answer: string[]; detail: string; stands: "file" | "gone" | "held"; leftHeld: 0 | 1; holds: string };
      const dir = fresh("each-call");
      const file = path.join(dir, "a.txt");
      const other = path.join(dir, "other.txt");
      fs.writeFileSync(file, "OLD\n");
      fs.writeFileSync(other, "THE OTHER\n");
      const fsCalls = ["renameSync", "lstatSync", "fstatSync", "linkSync", "unlinkSync"] as const;
      const spyOf = (name: string): { mockRestore?: () => void; mock: { results: Array<{ type: string }> } } =>
        (fs as unknown as Record<string, { mockRestore?: () => void; mock: { results: Array<{ type: string }> } }>)[name]
        ?? (crypto as unknown as Record<string, { mockRestore?: () => void; mock: { results: Array<{ type: string }> } }>)[name]!;
      const restoreAll = (): void => {
        for (const name of [...fsCalls, "randomBytes"]) spyOf(name).mockRestore?.();
      };
      /** Make one call of fs throw — always, or the first time only (after the move). */
      const fail = (name: (typeof fsCalls)[number], firstOnly: boolean): void => {
        const real = (fs as unknown as Record<string, (...args: unknown[]) => unknown>)[name]!;
        let first = true;
        spyOn(fs, name).mockImplementation(((...args: unknown[]) => {
          if (!firstOnly || first) {
            first = false;
            throw new Error(`injected in ${name}`);
          }
          return real(...args);
        }) as never);
      };
      /** Another object takes the path between the open and the move: what is moved is not the object asked for. */
      const anotherMoved = (): void => {
        const real = fs.renameSync.bind(fs);
        let replaced = false;
        spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
          if (!replaced) {
            replaced = true;
            real(other, file);
          }
          return real(a, b);
        }) as typeof fs.renameSync);
      };
      const steps: Step[] = [
        {
          name: "the open file cannot be asked about", fail: () => fail("fstatSync", false), threw: "fstatSync",
          answer: ["not-written", "not-done"], detail: "injected in fstatSync", stands: "file", leftHeld: 0, holds: "OLD\n",
        },
        {
          name: "the name of the move cannot be asked about", fail: () => {
            const real = fs.lstatSync.bind(fs);
            spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) => {
              if (String(p).includes(".tmax-door-")) throw new Error("injected in lstatSync");
              return real(p, o);
            }) as typeof fs.lstatSync);
          }, threw: "lstatSync", answer: ["not-written", "not-done"], detail: "injected in lstatSync", stands: "file", leftHeld: 0, holds: "OLD\n",
        },
        {
          name: "the name of the move cannot be drawn", fail: () => {
            spyOn(crypto, "randomBytes").mockImplementation((() => {
              throw new Error("injected in randomBytes");
            }) as typeof crypto.randomBytes);
          }, threw: "randomBytes", answer: ["not-written", "not-done"], detail: "injected in randomBytes", stands: "file", leftHeld: 0, holds: "OLD\n",
        },
        {
          name: "the entry is gone at the moment of the move", fail: () => {
            spyOn(fs, "renameSync").mockImplementation((() => {
              fs.rmSync(file);
              throw Object.assign(new Error("gone"), { code: "ENOENT" });
            }) as typeof fs.renameSync);
          }, threw: "renameSync", answer: ["not-written", "not-done"], detail: "the move failed: gone", stands: "gone", leftHeld: 0, holds: "OLD\n",
        },
        { name: "the move is refused", fail: () => fail("renameSync", false), threw: "renameSync", answer: ["not-written", "not-done"], detail: "injected in renameSync", stands: "file", leftHeld: 0, holds: "OLD\n" },
        { name: "the put-back fails", fail: () => { anotherMoved(); fail("linkSync", true); }, threw: "linkSync", answer: ["failed", "remove-failed"], detail: "could not link it back", stands: "held", leftHeld: 1, holds: "THE OTHER\n" },
        { name: "the copy at the door's name cannot go after the put-back", fail: () => { anotherMoved(); fail("unlinkSync", true); }, threw: "unlinkSync", answer: ["failed", "remove-failed"], detail: "could not remove its own name", stands: "file", leftHeld: 1, holds: "THE OTHER\n" },
        { name: "the delete fails", fail: () => fail("unlinkSync", true), threw: "unlinkSync", answer: ["failed", "remove-failed"], detail: "the delete there failed", stands: "held", leftHeld: 1, holds: "OLD\n" },
      ];
      for (const step of steps) {
        restoreAll();
        fs.rmSync(file, { force: true });
        for (const held of heldIn(dir)) fs.rmSync(path.join(dir, held), { force: true });
        fs.writeFileSync(file, "OLD\n");
        fs.writeFileSync(other, "THE OTHER\n");
        const id = idOf(file);
        step.fail();
        let got: string[] = [];
        try {
          got = words(ask([S(file), L([S("remove")]), S(id)]));
          // The failure was injected, not assumed: the call threw.
          expect(spyOf(step.threw).mock.results.some((one) => one.type === "throw"), `${step.name}: ${step.threw} threw`).toBe(true);
          expect(got.slice(0, 2), step.name).toEqual(step.answer);
          if (step.detail) expect(got[2], step.name).toContain(step.detail);
        } finally {
          restoreAll();
        }
        if (step.stands === "file") expect(text(file), step.name).toBe(step.holds);
        if (step.stands === "gone") expect(fs.existsSync(file), step.name).toBe(false);
        if (step.stands === "held") {
          expect(fs.existsSync(file), step.name).toBe(false);
          // The name the answer gives is the one on disk, and it holds the entry.
          const named = namedBy(got);
          expect(path.dirname(named), step.name).toBe(dir);
          expect(path.basename(named), step.name).toMatch(HELD_NAME);
          expect(fs.readdirSync(dir).map((one) => path.join(dir, one)), step.name).toContain(named);
          expect(text(named), step.name).toBe(step.holds);
        }
        // Nothing is left beside the path that the answer does not name.
        const left = heldIn(dir);
        expect(left, step.name).toHaveLength(step.leftHeld);
        if (left.length === 1) {
          expect(path.join(dir, left[0]!), step.name).toBe(namedBy(got));
          expect(text(path.join(dir, left[0]!)), `${step.name}: what the leftover holds`).toBe(step.holds);
        }
        for (const held of left) fs.rmSync(path.join(dir, held), { force: true });
      }
      // The row count, by script: eight steps.
      expect(steps).toHaveLength(8);
    });

    test.skipIf(process.getuid?.() === 0)("a removal in a folder that may not be written is not-done, and the file stands", () => {
      const dir = fresh("no-write-folder");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      fs.chmodSync(dir, 0o555);
      try {
        const got = words(ask([S(file), L([S("remove")]), S(idOf(file))]));
        expect(got.slice(0, 2)).toEqual(["not-written", "not-done"]);
        expect(got[2]).toContain("EACCES");
        expect(text(file)).toBe("OLD\n");
      } finally {
        fs.chmodSync(dir, 0o755);
      }
    });

    // THE LIMIT OF A REMOVAL, SHOWN — not claimed as closed. The proof of
    // what was moved and its delete are two calls on a name. A process that
    // finds that name and replaces the entry between them has its entry
    // deleted. The spec says so; these two witnesses pin exactly that: the
    // replacement must be made at the door's own name, between the two calls.
    test("THE LIMIT of a removal, shown: an entry put at the door's name between the proof and the delete is deleted", () => {
      const dir = fresh("the-limit");
      const file = path.join(dir, "a.txt");
      const intruder = path.join(dir, "intruder.txt");
      fs.writeFileSync(file, "THE FILE\n");
      fs.writeFileSync(intruder, "THE INTRUDER\n");
      const real = fs.unlinkSync.bind(fs);
      let at = "";
      const unlink = spyOn(fs, "unlinkSync").mockImplementation(((p: fs.PathLike) => {
        at = String(p);
        fs.renameSync(intruder, at);
        return real(p);
      }) as typeof fs.unlinkSync);
      try {
        expect(words(ask([S(file), L([S("remove")]), S(idOf(file))]))[0]).toBe("written");
      } finally {
        unlink.mockRestore();
      }
      expect(path.basename(at)).toMatch(HELD_NAME); // the intervention was where the limit is
      expect(fs.existsSync(file)).toBe(false);
      expect(fs.existsSync(intruder)).toBe(false); // the intruder's entry is gone: the limit
      expect(heldIn(dir)).toEqual([]);
    });

    test("THE LIMIT after a put-back, shown: an entry put at the door's name before the copy goes is deleted; the entry is back at its path", () => {
      const dir = fresh("the-limit-put-back");
      const file = path.join(dir, "a.txt");
      const other = path.join(dir, "other.txt");
      const intruder = path.join(dir, "intruder.txt");
      fs.writeFileSync(file, "THE FILE\n");
      fs.writeFileSync(other, "THE OTHER\n");
      fs.writeFileSync(intruder, "THE INTRUDER\n");
      const realRename = fs.renameSync.bind(fs);
      let replaced = false;
      const rename = spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        if (!replaced) {
          replaced = true;
          realRename(other, file);
        }
        return realRename(a, b);
      }) as typeof fs.renameSync);
      const real = fs.unlinkSync.bind(fs);
      let at = "";
      const unlink = spyOn(fs, "unlinkSync").mockImplementation(((p: fs.PathLike) => {
        at = String(p);
        fs.renameSync(intruder, at);
        return real(p);
      }) as typeof fs.unlinkSync);
      try {
        expect(words(ask([S(file), L([S("remove")]), S(idOf(file))]))).toEqual(["not-written", "not-the-same-file", expect.stringContaining("linked it back")]);
      } finally {
        rename.mockRestore();
        unlink.mockRestore();
      }
      expect(path.basename(at)).toMatch(HELD_NAME);
      expect(text(file)).toBe("THE OTHER\n");
      expect(fs.existsSync(intruder)).toBe(false); // the limit
      expect(heldIn(dir)).toEqual([]);
    });

    // THE LIMIT BEFORE THE MOVE, shown. The door checks that nothing stands at
    // its name, then moves: two calls. An entry made there between them is
    // overwritten. The user accepted this limit (the system has no way to
    // check a file and remove it in one step); the spec states it.
    test("THE LIMIT BEFORE THE MOVE, shown: an entry made at the door's name between the check and the move is overwritten", () => {
      const dir = fresh("the-limit-before-move");
      const file = path.join(dir, "a.txt");
      const intruder = path.join(dir, "intruder.txt");
      fs.writeFileSync(file, "THE FILE\n");
      fs.writeFileSync(intruder, "THE INTRUDER\n");
      const real = fs.renameSync.bind(fs);
      let at = "";
      const rename = spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        // After the door's check, before its move: an entry takes the name.
        at = String(b);
        fs.copyFileSync(intruder, at);
        return real(a, b);
      }) as typeof fs.renameSync);
      try {
        expect(words(ask([S(file), L([S("remove")]), S(idOf(file))]))[0]).toBe("written");
      } finally {
        rename.mockRestore();
      }
      expect(path.basename(at)).toMatch(HELD_NAME); // the intervention was at the door's name
      expect(fs.existsSync(at), "the entry at the door's name was overwritten").toBe(false); // the limit
      expect(fs.existsSync(file)).toBe(false);
      expect(heldIn(dir)).toEqual([]);
    });

    // THE LIMIT AT THE LINK OF A PUT-BACK, shown. The link back takes whatever
    // stands at the door's name at that moment.
    test("THE LIMIT AT THE LINK OF A PUT-BACK, shown: an entry put at the door's name before the link goes back is what goes back", () => {
      const dir = fresh("the-limit-at-link");
      const file = path.join(dir, "a.txt");
      const other = path.join(dir, "other.txt");
      const intruder = path.join(dir, "intruder.txt");
      fs.writeFileSync(file, "THE FILE\n");
      fs.writeFileSync(other, "THE OTHER\n");
      fs.writeFileSync(intruder, "THE INTRUDER\n");
      const realRename = fs.renameSync.bind(fs);
      let replaced = false;
      const rename = spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        if (!replaced) {
          replaced = true;
          realRename(other, file);
        }
        return realRename(a, b);
      }) as typeof fs.renameSync);
      const realLink = fs.linkSync.bind(fs);
      let at = "";
      const link = spyOn(fs, "linkSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        at = String(a);
        realRename(intruder, at);
        return realLink(a, b);
      }) as typeof fs.linkSync);
      try {
        const got = words(ask([S(file), L([S("remove")]), S(idOf(file))]));
        expect(got.slice(0, 2)).toEqual(["not-written", "not-the-same-file"]);
      } finally {
        rename.mockRestore();
        link.mockRestore();
      }
      expect(path.basename(at)).toMatch(HELD_NAME); // the intervention was at the door's name
      // The answer says another object was linked back; what went back is the intruder: the limit.
      expect(text(file)).toBe("THE INTRUDER\n");
      expect(heldIn(dir)).toEqual([]);
    });

    test("a name of the move that is REALLY taken gets another: the entry under the first name is never touched", () => {
      const dir = fresh("name-taken");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      const id = idOf(file);
      // The door's names are made to be known. When the first is drawn, an entry is REALLY put
      // under it — before the door reads that name.
      let drawn = 0;
      let first = "";
      const draw = spyOn(crypto, "randomBytes").mockImplementation(((size: number) => {
        drawn += 1;
        const bytes = Buffer.alloc(size, drawn === 1 ? 0x11 : 0x22);
        if (drawn === 1) {
          first = `${dir}/.tmax-door-${process.pid}-${bytes.toString("hex")}`;
          fs.writeFileSync(first, "WHOEVER PUT THIS\n");
        }
        return bytes;
      }) as typeof crypto.randomBytes);
      try {
        expect(words(ask([S(file), L([S("remove")]), S(id)]))).toEqual(["written", id]);
        expect(drawn).toBe(2); // one name found taken, another drawn
      } finally {
        draw.mockRestore();
      }
      expect(path.basename(first)).toMatch(HELD_NAME);
      // The occupant of the first name is as it was put; the entry asked about is gone; nothing else stands.
      expect(text(first)).toBe("WHOEVER PUT THIS\n");
      expect(fs.lstatSync(file, { throwIfNoEntry: false })).toBeUndefined();
      expect(snapshot(dir).map((one) => one.split("|")[0])).toEqual([path.basename(first)]);
      fs.rmSync(first, { force: true });
    });

    // WHAT "written" ESTABLISHES, for a write: the write calls took every
    // byte, and at the last reading through the open file its length and its
    // permission bits are as they must be. The content is not read back.
    test("the length of the written file is read at the end: a file truncated by another hand after the write is failed — never written", () => {
      const prepare = (name: string, asked: number | null): { file: string; args: TLispValue[] } => {
        const file = path.join(fresh(name), "a.txt");
        fs.writeFileSync(file, "OLD\n");
        const id = idOf(file);
        const args = asked === null ? [S(file), S(content), S(id)] : [S(file), S(content), S(id), N(asked)];
        return { file, args };
      };
      /** Before the LAST reading through the open file, another hand truncates the file. */
      const truncateBefore = (file: string, reading: number): { times: () => number; restore: () => void } => {
        const real = fs.fstatSync.bind(fs);
        let readings = 0;
        const spy = spyOn(fs, "fstatSync").mockImplementation(((fd: number, o?: fs.StatOptions) => {
          readings += 1;
          if (readings === reading) fs.truncateSync(file, 0);
          return real(fd, o);
        }) as typeof fs.fstatSync);
        return { times: () => readings, restore: () => spy.mockRestore() };
      };
      // Without a mode: the second reading is the last.
      const plain = prepare("length-plain", null);
      const a = truncateBefore(plain.file, 2);
      try {
        const got = words(ask(plain.args));
        expect(got.slice(0, 2)).toEqual(["failed", "write-failed"]);
        expect(got[2]).toContain("reports 0 bytes after the write, not 4");
        expect(a.times()).toBe(2);
      } finally {
        a.restore();
      }
      expect(fs.statSync(plain.file).size).toBe(0); // the other hand's truncation, said
      // With a mode to set: the third reading is the last (after the setting).
      const withMode = prepare("length-mode", 493);
      const b = truncateBefore(withMode.file, 3);
      try {
        const got = words(ask(withMode.args));
        expect(got.slice(0, 2)).toEqual(["failed", "write-failed"]);
        expect(got[2]).toContain("reports 0 bytes after the write, not 4");
        expect(b.times()).toBe(3);
      } finally {
        b.restore();
      }
      // The bits were set before the last reading: that reading is the one that says no.
      expect(fs.statSync(withMode.file).mode & 0o111).toBe(0o111);
      expect(fs.statSync(withMode.file).size).toBe(0);
    });

    test("a change of CONTENT without a change of length before the last reading is not seen: written, as the spec says — the bytes are not read back", () => {
      const dir = fresh("content-not-read");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      const id = idOf(file);
      const real = fs.fstatSync.bind(fs);
      let readings = 0;
      let rewrote = false;
      const stat = spyOn(fs, "fstatSync").mockImplementation(((fd: number, o?: fs.StatOptions) => {
        readings += 1;
        if (readings === 2 && !rewrote) {
          // Another hand writes other bytes of the same length into the same file.
          rewrote = true;
          const other = fs.openSync(file, "r+");
          fs.writeSync(other, "XXXX");
          fs.closeSync(other);
        }
        return real(fd, o);
      }) as typeof fs.fstatSync);
      try {
        expect(words(ask([S(file), S(content), S(id)]))).toEqual(["written", id]);
      } finally {
        stat.mockRestore();
      }
      expect(rewrote, "the other hand wrote").toBe(true);
      expect(text(file)).toBe("XXXX"); // not what the door wrote: it does not read the bytes back
    });

    test("a link: the drawing of the name of its move failing is not-done, and its own identity that cannot be read is not-done — never another object", () => {
      const dir = fresh("link-not-done");
      const target = path.join(dir, "target.txt");
      const link = path.join(dir, "link.txt");
      fs.writeFileSync(target, "TARGET\n");
      fs.symlinkSync("target.txt", link);
      const id = idOf(link);
      const draw = spyOn(crypto, "randomBytes").mockImplementation((() => {
        throw new Error("injected in randomBytes");
      }) as typeof crypto.randomBytes);
      try {
        expect(words(ask([S(link), L([S("remove")]), S(id)]))).toEqual(["not-written", "not-done", "the drawing of the name of the move failed: injected in randomBytes"]);
      } finally {
        draw.mockRestore();
      }
      expect(isLink(link)).toBe(true);
      const real = fs.lstatSync.bind(fs);
      const lstat = spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) => {
        if (String(p) === link) throw new Error("cannot be asked");
        return real(p, o);
      }) as typeof fs.lstatSync);
      try {
        expect(words(ask([S(link), L([S("remove")]), S(id)]))).toEqual(["not-written", "not-done", "the reading of the link failed: cannot be asked"]);
      } finally {
        lstat.mockRestore();
      }
      expect(isLink(link)).toBe(true);
      expect(text(target)).toBe("TARGET\n");
      expect(heldIn(dir)).toEqual([]);
    });

    test("a change that names a file: a close that fails is an error of the evaluation, and it never hides the read's own error", () => {
      const dir = fresh("source-close");
      const source = path.join(dir, "bytes.bin");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(source, Buffer.from([0, 1, 2, 255]));
      fs.writeFileSync(file, "OLD\n");
      const id = idOf(file);
      const real = fs.closeSync.bind(fs);
      let closes = 0;
      const close = spyOn(fs, "closeSync").mockImplementation(((fd: number) => {
        closes += 1;
        real(fd);
        if (closes === 1) throw new Error("close failed"); // the source's own close
      }) as typeof fs.closeSync);
      try {
        const answer = ask([S(file), L([S("file"), S(source)]), S(id)]);
        expect(Either.isLeft(answer)).toBe(true);
        expect(Either.isLeft(answer) ? answer.left.message : "").toContain("close failed");
      } finally {
        close.mockRestore();
      }
      expect(closes).toBe(1);
      expect(text(file)).toBe("OLD\n"); // nothing was written
      // …and with the read failing too: the read's own error is the one said.
      const read = spyOn(fs, "readFileSync").mockImplementation((() => {
        throw new Error("disk full");
      }) as unknown as typeof fs.readFileSync);
      let closes2 = 0;
      const close2 = spyOn(fs, "closeSync").mockImplementation(((fd: number) => {
        closes2 += 1;
        real(fd);
        if (closes2 === 1) throw new Error("close failed");
      }) as typeof fs.closeSync);
      try {
        const answer = ask([S(file), L([S("file"), S(source)]), S(id)]);
        expect(Either.isLeft(answer)).toBe(true);
        const message = Either.isLeft(answer) ? answer.left.message : "";
        expect(message).toContain("disk full");
        expect(message).not.toContain("close failed");
      } finally {
        read.mockRestore();
        close2.mockRestore();
      }
      expect(text(file)).toBe("OLD\n");
    });

    test("an error thrown as null, undefined or a bare word is an answer of the door or an error of the evaluation — never an exception of the door", () => {
      const dir = fresh("thrown-bare");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      for (const thrown of [null, undefined, "a bare word"]) {
        const open = spyOn(fs, "openSync").mockImplementation((() => {
          throw thrown;
        }) as unknown as typeof fs.openSync);
        try {
          // A write: refused as an answer.
          expect(words(ask([S(file), S(content), S(idOf(file))])).slice(0, 2), String(thrown)).toEqual(["not-written", "cannot-open"]);
          // A removal: not-done, as an answer.
          expect(words(ask([S(file), L([S("remove")]), S(idOf(file))])).slice(0, 2), String(thrown)).toEqual(["not-written", "cannot-open"]);
        } finally {
          open.mockRestore();
        }
        const rename = spyOn(fs, "renameSync").mockImplementation((() => {
          throw thrown;
        }) as unknown as typeof fs.renameSync);
        try {
          expect(words(ask([S(file), L([S("remove")]), S(idOf(file))])).slice(0, 2), String(thrown)).toEqual(["not-written", "not-done"]);
        } finally {
          rename.mockRestore();
        }
      }
      expect(text(file)).toBe("OLD\n");
      expect(heldIn(dir)).toEqual([]);
    });

    // THE TABLE. The spec gives, for every branch of the door, the kind and
    // the reason of its answer, and what its words must carry. Each row here
    // drives one branch with a spy whose message says which call threw; the
    // answer and the disk are checked.
    // THE TABLE. The spec gives, for every branch of the door, the kind and
    // the reason of its answer, and what its words must carry. Each row here
    // drives one branch with a spy whose message says which call threw; the
    // spy is shown to have thrown; the answer is asserted word for word; and
    // so is the WHOLE disk result — the file's bytes, its permission bits,
    // its identity, and that nothing else stands in its folder.
    /** What stands in a folder, entry by entry: name, kind, identity, and what it holds. */
    const snapshot = (dir: string): string[] => {
      let names: string[] = [];
      try {
        names = fs.readdirSync(dir).sort();
      } catch {
        return []; // the folder itself is not there
      }
      return names.map((name) => {
        const full = path.join(dir, name);
        const stat = fs.lstatSync(full);
        const id = fileEntryObjectId(full) ?? "?";
        if (stat.isSymbolicLink()) return `${name}|link|${id}|${fs.readlinkSync(full)}`;
        if (stat.isDirectory()) return `${name}|dir|${id}`;
        if (!stat.isFile()) return `${name}|other|${id}`; // a pipe or a device: its bytes are not read
        return `${name}|file|${id}|${fs.readFileSync(full).toString("base64")}`;
      });
    };
    const without = (entries: string[], name: string): string[] => entries.filter((one) => !one.startsWith(`${name}|`));
    /** What a folder must hold after a row: the file asked about, and nothing else. */
    const only = (dir: string, name: string): string[] => { expect(snapshot(dir).map((one) => one.split("|")[0])).toEqual([name]); return snapshot(dir); };

    test("THE TABLE, a write: every call that fails is said by name, with what the system answered — and the disk holds what the table says", () => {
      type Row = { branch: string; fresh: boolean; asked: number | null; spy: "ftruncateSync" | "writeSync" | "fstatSync" | "fchmodSync" | "closeSync"; at: number; answer: string[]; bytes: string; bits: number };
      const created = (0o666 & ~process.umask()) & 0o777;
      const rows: Row[] = [
        { branch: "the truncation fails", fresh: false, asked: null, spy: "ftruncateSync", at: 1, answer: ["failed", "write-failed", "the truncation failed: INJECTED"], bytes: "OLD\n", bits: 0o644 },
        { branch: "the write fails", fresh: false, asked: null, spy: "writeSync", at: 1, answer: ["failed", "write-failed", "the write failed: INJECTED"], bytes: "", bits: 0o644 },
        { branch: "the reading after the write fails", fresh: false, asked: null, spy: "fstatSync", at: 2, answer: ["failed", "mode-failed", "the reading after the write failed: INJECTED"], bytes: content, bits: 0o644 },
        { branch: "the reading after the setting fails", fresh: false, asked: 493, spy: "fstatSync", at: 3, answer: ["failed", "mode-failed", "the reading after the write failed: INJECTED"], bytes: content, bits: 0o755 },
        { branch: "the setting of the permission bits fails", fresh: false, asked: 493, spy: "fchmodSync", at: 1, answer: ["failed", "mode-failed", "the setting of the permission bits failed: INJECTED"], bytes: content, bits: 0o644 },
        { branch: "the close fails after a change that ended", fresh: false, asked: null, spy: "closeSync", at: 1, answer: ["failed", "write-failed", "the close of the open file failed: INJECTED"], bytes: content, bits: 0o644 },
        { branch: "a made file: the reading of the open file fails", fresh: true, asked: null, spy: "fstatSync", at: 1, answer: ["failed", "write-failed", "the file was made, and the reading of the open file failed: INJECTED"], bytes: "", bits: created },
      ];
      for (const row of rows) {
        const dir = fresh("table-write");
        const file = path.join(dir, "a.txt");
        if (!row.fresh) {
          fs.writeFileSync(file, "OLD\n");
          fs.chmodSync(file, 0o644);
        }
        const id = row.fresh ? "new" : idOf(file);
        const args = row.asked === null ? [S(file), S(content), S(id)] : [S(file), S(content), S(id), N(row.asked)];
        const real = (fs as unknown as Record<string, (...args: unknown[]) => unknown>)[row.spy]!;
        let calls = 0;
        const spy = spyOn(fs, row.spy).mockImplementation(((...args: unknown[]) => {
          calls += 1;
          if (calls === row.at) {
            if (row.spy === "closeSync") real(...args); // the handle is really closed, and the close is said to have failed
            throw new Error("INJECTED");
          }
          return real(...args);
        }) as never);
        let got: string[] = [];
        try {
          got = words(ask(args));
          expect(got, row.branch).toEqual(row.answer);
          expect(calls, `${row.branch}: the call threw`).toBe(row.at);
        } finally {
          spy.mockRestore();
        }
        // THE DISK: the file is the one the door opened (a made file: one file), with the bytes and
        // the bits the table says, and nothing else stands in its folder.
        expect(text(file), `${row.branch}: the bytes`).toBe(row.bytes);
        expect(fs.statSync(file).mode & 0o7777, `${row.branch}: the bits`).toBe(row.bits);
        expect(fs.statSync(file).isFile(), `${row.branch}: a file`).toBe(true);
        if (!row.fresh) expect(idOf(file), `${row.branch}: the same object`).toBe(id);
        only(dir, "a.txt");
        fs.chmodSync(file, 0o644);
      }
      // The row count, by script.
      expect(rows).toHaveLength(7);
      // A close that fails after a refusal does not replace the refusal — and the file is as it was.
      const dir = fresh("table-write-close");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      fs.chmodSync(file, 0o644);
      const id = idOf(file);
      const realClose = fs.closeSync.bind(fs);
      let closed = 0;
      const close = spyOn(fs, "closeSync").mockImplementation(((fd: number) => {
        closed += 1;
        realClose(fd);
        throw new Error("INJECTED");
      }) as typeof fs.closeSync);
      try {
        expect(words(ask([S(file), S(content), S("1:1")]))).toEqual(["not-written", "not-the-same-file"]);
        expect(closed).toBe(1);
      } finally {
        close.mockRestore();
      }
      expect(text(file)).toBe("OLD\n");
      expect(fs.statSync(file).mode & 0o7777).toBe(0o644);
      expect(idOf(file)).toBe(id);
      only(dir, "a.txt");
    });

    test("THE TABLE, a removal: every call that fails is said by name with what the system answered; after the move the door names the name it used and keeps every failure it met — and the disk holds what the table says", () => {
      type Call = "renameSync" | "lstatSync" | "linkSync" | "unlinkSync";
      const spyOf = (name: string): { mockRestore?: () => void } => (fs as unknown as Record<string, { mockRestore?: () => void }>)[name]!;
      const restoreAll = (): void => {
        for (const name of ["renameSync", "lstatSync", "linkSync", "unlinkSync", "closeSync"]) spyOf(name).mockRestore?.();
      };
      /** Make one call of fs throw — each of its first TIMES calls. */
      const failing = (name: Call, times: number): void => {
        const real = (fs as unknown as Record<string, (...args: unknown[]) => unknown>)[name]!;
        let calls = 0;
        spyOn(fs, name).mockImplementation(((...args: unknown[]) => {
          calls += 1;
          if (calls <= times) throw new Error("INJECTED");
          return real(...args);
        }) as never);
      };
      const aFile = (name: string): { dir: string; path: string; id: string } => {
        const dir = fresh(name);
        const file = path.join(dir, "a.txt");
        fs.writeFileSync(file, "THE FILE\n");
        fs.chmodSync(file, 0o644);
        return { dir, path: file, id: idOf(file) };
      };
      const aLink = (name: string): { dir: string; path: string; id: string } => {
        const dir = fresh(name);
        fs.writeFileSync(path.join(dir, "target.txt"), "TARGET\n");
        const link = path.join(dir, "link.txt");
        fs.symlinkSync("target.txt", link);
        return { dir, path: link, id: idOf(link) };
      };
      /** Absence by lstat: a dangling link that survived would be seen. */
      const absent = (p: string): void => { expect(fs.lstatSync(p, { throwIfNoEntry: false }), `${p} is gone`).toBeUndefined(); };
      /** The entry at the path is the object it was: identity, bytes, bits. */
      const sameFile = (p: string, id: string, bytes = "THE FILE\n"): void => {
        expect(idOf(p)).toBe(id);
        expect(text(p)).toBe(bytes);
        expect(fs.statSync(p).mode & 0o7777).toBe(0o644);
      };
      /** After the move, the entry at the door's name cannot be read — with what the call throws. */
      const unreadableAfterMove = (thrown: unknown): { at: () => string } => {
        const realRename = fs.renameSync.bind(fs);
        const realLstat = fs.lstatSync.bind(fs);
        let moved = false;
        let held = "";
        spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
          realRename(a, b);
          moved = true;
          held = String(b);
          return undefined;
        }) as typeof fs.renameSync);
        spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) => {
          if (moved && String(p).includes(".tmax-door-")) throw thrown;
          return realLstat(p, o);
        }) as typeof fs.lstatSync);
        return { at: () => held };
      };

      // BEFORE ANYTHING MOVED: not-done, with the system's words; the entry stands as it was.
      const gone = aFile("table-remove-enoent");
      const moved = aFile("table-remove-move");
      const unreadName = aFile("table-remove-candidate");
      const theLink = aLink("table-remove-link");
      const before: Array<{ branch: string; entry: { dir: string; path: string; id: string }; set: () => void; stands: () => void; words: string }> = [
        {
          branch: "the move fails with ENOENT", entry: gone, stands: () => { sameFile(gone.path, gone.id); only(gone.dir, "a.txt"); },
          set: () => { spyOn(fs, "renameSync").mockImplementation((() => { throw Object.assign(new Error("gone"), { code: "ENOENT" }); }) as typeof fs.renameSync); },
          words: "the move failed: gone",
        },
        { branch: "the move fails", entry: moved, stands: () => { sameFile(moved.path, moved.id); only(moved.dir, "a.txt"); }, set: () => failing("renameSync", 1), words: "the move failed: INJECTED" },
        { branch: "the reading of the name of the move fails", entry: unreadName, stands: () => { sameFile(unreadName.path, unreadName.id); only(unreadName.dir, "a.txt"); }, set: () => failing("lstatSync", 1), words: "the reading of the name of the move failed: INJECTED" },
        { branch: "the reading of a link fails", entry: theLink, stands: () => { expect(isLink(theLink.path)).toBe(true); expect(idOf(theLink.path)).toBe(theLink.id); expect(fs.readlinkSync(theLink.path)).toBe("target.txt"); expect(text(path.join(theLink.dir, "target.txt"))).toBe("TARGET\n"); expect(snapshot(theLink.dir).map((one) => one.split("|")[0])).toEqual(["link.txt", "target.txt"]); }, set: () => failing("lstatSync", 1), words: "the reading of the link failed: INJECTED" },
      ];
      for (const one of before) {
        one.set();
        try {
          expect(words(ask([S(one.entry.path), L([S("remove")]), S(one.entry.id)])), one.branch).toEqual(["not-written", "not-done", one.words]);
          one.stands();
        } finally {
          restoreAll();
        }
      }
      // The row count, by script: four before the move.
      expect(before).toHaveLength(4);

      // A READING THAT THROWS null, undefined OR A BARE WORD is a failed reading — never "no failure".
      // (A reading used to be told by a null, and a thrown null passed for a success with no identity.)
      for (const [thrown, said] of [[null, "null"], [undefined, "undefined"], ["a bare word", "a bare word"]] as const) {
        // The reading of a link's own identity.
        const link = aLink("table-remove-link-null");
        const realLstat = fs.lstatSync.bind(fs);
        spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) => {
          if (String(p) === link.path) throw thrown;
          return realLstat(p, o);
        }) as typeof fs.lstatSync);
        try {
          expect(words(ask([S(link.path), L([S("remove")]), S(link.id)])), `a link's reading throws ${said}`).toEqual(["not-written", "not-done", `the reading of the link failed: ${said}`]);
        } finally {
          restoreAll();
        }
        expect(isLink(link.path)).toBe(true);
        expect(fs.readlinkSync(link.path)).toBe("target.txt");
        expect(text(path.join(link.dir, "target.txt"))).toBe("TARGET\n");
        // The folder holds the link and its target, and nothing else.
        expect(snapshot(link.dir).map((one) => one.split("|")[0])).toEqual(["link.txt", "target.txt"]);
        // The reading of the moved entry, and the link back succeeds: failed, with the name and the reading's words.
        const file = aFile("table-remove-moved-null");
        const held = unreadableAfterMove(thrown);
        try {
          const got = words(ask([S(file.path), L([S("remove")]), S(file.id)]));
          expect(got.slice(0, 2), `the moved entry's reading throws ${said}`).toEqual(["failed", "remove-failed"]);
          expect(got[2]).toContain(`could not read it there (${said})`);
          expect(got[2]).toContain(held.at());
        } finally {
          restoreAll();
        }
        sameFile(file.path, file.id); // linked back: the same object, its bytes, its bits
        absent(held.at());
        only(file.dir, "a.txt");
        // The same reading, and the link back fails: both are said, and where the entry is.
        const kept = aFile("table-remove-moved-null-kept");
        const place = unreadableAfterMove(thrown);
        failing("linkSync", 1);
        try {
          const got = words(ask([S(kept.path), L([S("remove")]), S(kept.id)]));
          expect(got.slice(0, 2)).toEqual(["failed", "remove-failed"]);
          expect(got[2]).toContain(`could not read it there (${said})`);
          expect(got[2]).toContain("could not link it back: INJECTED");
          expect(got[2]).toContain(place.at());
        } finally {
          restoreAll();
        }
        absent(kept.path);
        sameFile(place.at(), kept.id);
        only(kept.dir, path.basename(place.at()));
        fs.rmSync(place.at(), { force: true });
      }

      // AFTER THE MOVE: failed; the door names the name it used, and keeps every failure it met.
      // The entry cannot be read there, and the link back fails: both are said, and where the entry is.
      {
        const { dir, path: file, id } = aFile("table-remove-both");
        const held = unreadableAfterMove(new Error("UNREADABLE"));
        failing("linkSync", 1);
        try {
          const got = words(ask([S(file), L([S("remove")]), S(id)]));
          expect(got.slice(0, 2)).toEqual(["failed", "remove-failed"]);
          expect(got[2]).toContain("could not read it there (UNREADABLE)");
          expect(got[2]).toContain("could not link it back: INJECTED");
          expect(got[2]).toContain(held.at());
        } finally {
          restoreAll();
        }
        absent(file); // not lost: under the name the answer gives, the same object
        sameFile(held.at(), id);
        only(dir, path.basename(held.at()));
        fs.rmSync(held.at(), { force: true });
      }
      // The entry cannot be read there, is linked back, and the door's name cannot be removed: both are said.
      {
        const { dir, path: file, id } = aFile("table-remove-both-2");
        const held = unreadableAfterMove(new Error("UNREADABLE"));
        failing("unlinkSync", 1);
        try {
          const got = words(ask([S(file), L([S("remove")]), S(id)]));
          expect(got.slice(0, 2)).toEqual(["failed", "remove-failed"]);
          expect(got[2]).toContain("could not read it there (UNREADABLE)");
          expect(got[2]).toContain("could not remove its own name");
          expect(got[2]).toContain("INJECTED");
          expect(got[2]).toContain(held.at());
        } finally {
          restoreAll();
        }
        // Back at its path, and a hard link to the SAME object under the door's name.
        sameFile(file, id);
        sameFile(held.at(), id);
        expect(fs.statSync(file).nlink).toBe(2);
        expect(snapshot(dir).map((one) => one.split("|")[0]).sort()).toEqual(["a.txt", path.basename(held.at())].sort());
        fs.rmSync(held.at(), { force: true });
      }
      // The delete fails: the call, the system's words, and the door's name.
      {
        const { dir, path: file, id } = aFile("table-remove-delete");
        const realRename = fs.renameSync.bind(fs);
        let held = "";
        spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
          held = String(b);
          return realRename(a, b);
        }) as typeof fs.renameSync);
        failing("unlinkSync", 1);
        try {
          const got = words(ask([S(file), L([S("remove")]), S(id)]));
          expect(got).toEqual(["failed", "remove-failed", `the door moved the file to ${held}, and the delete there failed: INJECTED`]);
        } finally {
          restoreAll();
        }
        absent(file);
        sameFile(held, id);
        only(dir, path.basename(held));
        fs.rmSync(held, { force: true });
      }
      // The close of the handle the door only read with fails — after a refusal and after a change: not reported.
      for (const identity of ["1:1", "own"]) {
        const { dir, path: file, id } = aFile("table-remove-close");
        const realClose = fs.closeSync.bind(fs);
        let closed = 0;
        const close = spyOn(fs, "closeSync").mockImplementation(((fd: number) => {
          closed += 1;
          realClose(fd);
          throw new Error("INJECTED");
        }) as typeof fs.closeSync);
        try {
          const got = words(ask([S(file), L([S("remove")]), S(identity === "own" ? id : identity)]));
          expect(got.slice(0, identity === "own" ? 1 : 2)).toEqual(identity === "own" ? ["written"] : ["not-written", "not-the-same-file"]);
          expect(closed).toBe(1);
        } finally {
          close.mockRestore();
        }
        if (identity === "own") { absent(file); expect(snapshot(dir)).toEqual([]); } else { sameFile(file, id); only(dir, "a.txt"); }
      }
    });

    test("a path without a slash names a file of the working folder — written, removed, nothing left", () => {
      const dir = fresh("relative");
      const cwd = process.cwd();
      process.chdir(dir);
      try {
        expect(words(ask([S("a.txt"), S(content), S("new")]))[0]).toBe("written");
        expect(text(path.join(dir, "a.txt"))).toBe(content);
        expect(words(ask([S("a.txt"), L([S("remove")]), S(idOf("a.txt"))]))[0]).toBe("written");
        expect(fs.readdirSync(dir)).toEqual([]);
      } finally {
        process.chdir(cwd);
      }
    });

    // THE READING the door is asked with. file-stat follows a link, as it
    // always did (dired and file completion read a folder through one); with a
    // second argument t the ENTRY itself is read, and the identity is the
    // link's own.
    test("file-stat: by default the file a link names; with t the entry itself — a link's identity is its own", () => {
      const dir = fresh("stat");
      const target = path.join(dir, "target.txt");
      const linkPath = path.join(dir, "link.txt");
      const dangling = path.join(dir, "dangling.txt");
      const file = path.join(dir, "plain.txt");
      fs.writeFileSync(target, "T");
      fs.symlinkSync("target.txt", linkPath);
      fs.symlinkSync("not-there.txt", dangling);
      fs.writeFileSync(file, "X\n");
      const stat = (...args: TLispValue[]): unknown[] => call("file-stat", args).value as unknown[];
      const idIn = (...args: TLispValue[]): string => String((stat(...args)[9] as { value: unknown }).value);
      expect(String((stat(S(file))[8] as { value: unknown }).value)).toBe("id");
      expect(idIn(S(file))).toBe(idOf(file));
      expect(idIn(S(file), T)).toBe(idOf(file));
      // A link: the target's identity by default, its own with t.
      expect(idIn(S(linkPath))).toBe(idOf(target));
      expect(idIn(S(linkPath), T)).toBe(idOf(linkPath));
      expect(idIn(S(linkPath), T)).not.toBe(idOf(target));
      expect(String((stat(S(linkPath))[5] as { value: unknown }).value)).toBe("true"); // follows: is a file
      expect(String((stat(S(linkPath), T)[5] as { value: unknown }).value)).toBe("false"); // the entry: not a file
      // A link whose target is not there: nothing by default, the link with t.
      expect(call("file-stat", [S(dangling)]).type).toBe("nil");
      expect(idIn(S(dangling), T)).toBe(idOf(dangling));
      expect(call("file-stat", [S(path.join(dir, "not-there.txt")), T]).type).toBe("nil");
      // The second argument is t, or nothing: any other is an error.
      for (const other of [NIL, S("t"), N(1)]) {
        expect(Either.isLeft(callEither("file-stat", [S(file), other]))).toBe(true);
      }
      expect(Either.isLeft(callEither("file-stat", [S(file), T, T]))).toBe(true);
      expect(Either.isLeft(callEither("file-stat", []))).toBe(true);
    });

    // A file system that gives a file the inode number 0 gives it no identity.
    test("a file system that gives the inode number 0 gives no identity: the empty string, and only \"\" is asked then", () => {
      expect(objectIdOf({ dev: 1n, ino: 0n })).toBe("");
      expect(objectIdOf({ dev: 1n, ino: 42n })).toBe("1:42");
      const dir = fresh("zero");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "X");
      expect(fileEntryObjectId(file)).not.toBe("");
      expect(fileEntryObjectId(path.join(dir, "not-there.txt"))).toBeNull();
    });
  });

  // --- file-copy ---

  describe("file-copy", () => {
    test("copies a file", () => {
      const srcPath = path.join(tmpDir, "copy-src.txt");
      const destPath = path.join(tmpDir, "copy-dest.txt");
      fs.writeFileSync(srcPath, "copy me");

      const result = call("file-copy", [createString(srcPath), createString(destPath)]);
      // #361: honest boolean return (the sync path swallowed failures).
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(true);
      expect(fs.existsSync(destPath)).toBe(true);
      expect(fs.readFileSync(destPath, "utf-8")).toBe("copy me");
    });

    test("returns false for nonexistent source — honest failure (#361)", () => {
      const destPath = path.join(tmpDir, "copy-noop.txt");
      const result = call("file-copy", [createString("/nonexistent/src.txt"), createString(destPath)]);
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(false);
    });

    test("#369: copies a folder with everything inside it", () => {
      const srcDir = path.join(tmpDir, "copy-src-dir");
      const destDir = path.join(tmpDir, "copy-dest-dir");
      fs.mkdirSync(path.join(srcDir, "inner"), { recursive: true });
      fs.writeFileSync(path.join(srcDir, "a.txt"), "a");
      fs.writeFileSync(path.join(srcDir, "inner", "b.txt"), "b");

      const result = call("file-copy", [createString(srcDir), createString(destDir)]);
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(true);
      expect(fs.readFileSync(path.join(destDir, "a.txt"), "utf-8")).toBe("a");
      expect(fs.readFileSync(path.join(destDir, "inner", "b.txt"), "utf-8")).toBe("b");
      // The original stays.
      expect(fs.existsSync(path.join(srcDir, "a.txt"))).toBe(true);
    });

    test("#369: a destination inside the source is an error, and nothing is made there", () => {
      const srcDir = path.join(tmpDir, "copy-src-dir-2");
      fs.mkdirSync(path.join(srcDir, "inner"), { recursive: true });
      fs.writeFileSync(path.join(srcDir, "inner", "c.txt"), "c");

      const result = callEither("file-copy", [createString(srcDir), createString(path.join(srcDir, "inner", "copy"))]);
      expect(Either.isLeft(result)).toBe(true);
      if (Either.isLeft(result)) expect(String((result.left as { message?: string }).message)).toContain("inside the source");
      expect(fs.existsSync(path.join(srcDir, "inner", "copy"))).toBe(false);
    });
  });

  // --- file-mkdir ---

  describe("file-mkdir", () => {
    test("creates a directory", () => {
      const dirPath = path.join(tmpDir, "new-dir");
      const result = call("file-mkdir", [createString(dirPath)]);
      // #359: honest boolean return (was nil on both paths).
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(true);
      expect(fs.existsSync(dirPath)).toBe(true);
      expect(fs.statSync(dirPath).isDirectory()).toBe(true);
    });

    test("creates nested directories with recursive", () => {
      const nestedPath = path.join(tmpDir, "parent", "child", "grandchild");
      const result = call("file-mkdir", [createString(nestedPath)]);
      // #359: honest boolean return (was nil on both paths).
      expect(result.type).toBe("boolean");
      expect(result.value).toBe(true);
      expect(fs.existsSync(nestedPath)).toBe(true);
    });
  });
});
