/**
 * @file file-primitives.test.ts
 * @description Tests for file primitive functions (SPEC-035)
 */

import { describe, test, expect, beforeAll, afterAll, spyOn } from "bun:test";
import { execFileSync } from "node:child_process";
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
    const asides = (dir: string): string[] => fs.readdirSync(dir).filter((one) => one.includes("tmax-door-aside"));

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
    const nothing = (p: string) => (): void => { expect(fs.existsSync(p)).toBe(false); };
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
        const got = words(ask([S(given.path), S(content), S(given.identity)]));
        expect(got, row.name).toEqual(row.answer(given));
        row.after(dir, given);
        expect(asides(dir), row.name).toEqual([]);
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
        const got = words(ask([S(given.path), remove, S(given.identity)]));
        expect(got, row.name).toEqual(row.answer(given));
        row.after(dir, given);
        expect(asides(dir), row.name).toEqual([]);
      }
      // The row count, by script.
      expect(rows).toHaveLength(10);
    });

    test("a file that may not be written is not written: cannot-open, and the system's words ride along", () => {
      if (process.getuid?.() === 0) return; // root writes a read-only file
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
    test("the mode: 493 (100755) gives the executable bit, 420 (100644) takes it; every other bit stays", () => {
      const cases: Array<[number, number, number]> = [
        [0o644, 493, 0o755],
        [0o755, 420, 0o644],
        [0o600, 493, 0o700],
        [0o600, 420, 0o600],
        [0o755, 0, 0o644],
        [0o4644, 493, 0o4755],
        [0o4755, 420, 0o4644],
      ];
      for (const [had, asked, want] of cases) {
        const dir = fresh("mode");
        const file = path.join(dir, "a.txt");
        fs.writeFileSync(file, "OLD\n");
        fs.chmodSync(file, had);
        const id = idOf(file);
        expect(words(ask([S(file), S(content), S(id), N(asked)]))).toEqual(["written", id]);
        expect(fs.statSync(file).mode & 0o7777, `${had.toString(8)} asked ${asked}`).toBe(want);
        expect(text(file)).toBe(content);
      }
      // No mode asked: the file keeps its bits.
      const dir = fresh("mode-kept");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      fs.chmodSync(file, 0o755);
      expect(words(ask([S(file), S(content), S(idOf(file))]))[0]).toBe("written");
      expect(fs.statSync(file).mode & 0o777).toBe(0o755);
      // A file that is made, with a mode.
      const made = path.join(dir, "made.sh");
      expect(words(ask([S(made), S(content), S("new"), N(493)]))).toEqual(["written", idOf(made)]);
      expect(fs.statSync(made).mode & 0o111).toBe(0o111);
      // A mode the file already has: nothing is set.
      const same = path.join(dir, "same.txt");
      fs.writeFileSync(same, "x");
      const chmod = spyOn(fs, "fchmodSync");
      try {
        expect(words(ask([S(same), S("y"), S(idOf(same)), N(420)]))[0]).toBe("written");
        expect(chmod).not.toHaveBeenCalled();
      } finally {
        chmod.mockRestore();
      }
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
        expect(words(ask([S(file), S("NEW\n"), S(idOf(file))]))).toEqual(["failed", "write-failed", "disk full"]);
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
        expect(words(ask([S(file), S(content), S(idOf(file)), N(493)]))).toEqual(["failed", "mode-failed", "not permitted"]);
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
        expect(words(ask([S(file), S(content), S("new")]))).toEqual(["failed", "write-failed", "close failed"]);
      } finally {
        close.mockRestore();
      }
      const other = path.join(dir, "b.txt");
      fs.writeFileSync(other, "OLD\n");
      const write = spyOn(fs, "writeSync").mockImplementation((() => {
        throw new Error("disk full");
      }) as unknown as typeof fs.writeSync);
      const close2 = spyOn(fs, "closeSync").mockImplementation((() => {
        throw new Error("close failed");
      }) as unknown as typeof fs.closeSync);
      try {
        expect(words(ask([S(other), S(content), S(idOf(other))]))).toEqual(["failed", "write-failed", "disk full"]);
      } finally {
        write.mockRestore();
        close2.mockRestore();
      }
    });

    // THE REMOVAL'S PROOF. The entry is moved aside, and what was moved must
    // still be the object asked for. Another object moved: it goes back.
    test("a removal that moves ANOTHER object than the one asked for puts it back and deletes nothing", () => {
      const dir = fresh("put-back");
      const file = path.join(dir, "a.txt");
      const bystander = path.join(dir, "b.txt");
      fs.writeFileSync(file, "THE FILE\n");
      fs.writeFileSync(bystander, "THE BYSTANDER\n");
      const real = fs.lstatSync.bind(fs);
      // After the move, the private name answers with the bystander's identity:
      // the object at the path at the moment of the move was not the one asked for.
      const lstat = spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) =>
        String(p).includes("tmax-door-aside") ? real(bystander, o) : real(p, o)) as typeof fs.lstatSync);
      try {
        expect(words(ask([S(file), L([S("remove")]), S(idOf(file))]))).toEqual(["not-written", "not-the-same-file"]);
      } finally {
        lstat.mockRestore();
      }
      expect(text(file)).toBe("THE FILE\n");
      expect(asides(dir)).toEqual([]);
    });

    test("a removal that moved another object and cannot put it back is failed, and says where it stands", () => {
      const dir = fresh("put-back-fails");
      const file = path.join(dir, "a.txt");
      const bystander = path.join(dir, "b.txt");
      fs.writeFileSync(file, "THE FILE\n");
      fs.writeFileSync(bystander, "THE BYSTANDER\n");
      const realLstat = fs.lstatSync.bind(fs);
      const realRename = fs.renameSync.bind(fs);
      // …and by then something else stands at the path.
      const rename = spyOn(fs, "renameSync").mockImplementation(((a: fs.PathLike, b: fs.PathLike) => {
        realRename(a, b);
        fs.writeFileSync(file, "THE NEWCOMER\n");
      }) as typeof fs.renameSync);
      const lstat = spyOn(fs, "lstatSync").mockImplementation(((p: fs.PathLike, o?: fs.StatOptions) =>
        String(p).includes("tmax-door-aside") ? realLstat(bystander, o) : realLstat(p, o)) as typeof fs.lstatSync);
      try {
        const got = words(ask([S(file), L([S("remove")]), S(idOf(file))]));
        expect(got.slice(0, 2)).toEqual(["failed", "remove-failed"]);
        expect(got[2]).toContain("could not be put back");
        // The moved file is not lost: it stands under the private name the answer gives.
        const aside = asides(dir);
        expect(aside).toHaveLength(1);
        expect(text(path.join(dir, aside[0]!))).toBe("THE FILE\n");
        expect(text(file)).toBe("THE NEWCOMER\n");
      } finally {
        rename.mockRestore();
        lstat.mockRestore();
      }
    });

    test("a removal in a folder that may not be written is failed, and the file stands", () => {
      if (process.getuid?.() === 0) return; // root writes a read-only folder
      const dir = fresh("no-write-folder");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      fs.chmodSync(dir, 0o555);
      try {
        const got = words(ask([S(file), L([S("remove")]), S(idOf(file))]));
        expect(got.slice(0, 2)).toEqual(["failed", "remove-failed"]);
        expect(got[2]).toContain("EACCES");
        expect(text(file)).toBe("OLD\n");
      } finally {
        fs.chmodSync(dir, 0o755);
      }
    });

    test("a private name that is already taken is never written over: the removal takes another", () => {
      const dir = fresh("taken");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      const real = fs.openSync.bind(fs);
      // Whoever left a file under the first private name the door claims.
      let taken = "";
      const open = spyOn(fs, "openSync").mockImplementation(((p: fs.PathLike, flags: fs.OpenMode, mode?: fs.Mode | null) => {
        if (flags === "wx" && taken === "") {
          taken = String(p);
          fs.writeFileSync(taken, "WHOEVER LEFT THIS\n");
        }
        return real(p, flags, mode);
      }) as typeof fs.openSync);
      try {
        expect(words(ask([S(file), L([S("remove")]), S(idOf(file))]))[0]).toBe("written");
      } finally {
        open.mockRestore();
      }
      expect(fs.existsSync(file)).toBe(false);
      expect(text(taken)).toBe("WHOEVER LEFT THIS\n");
      expect(asides(dir)).toEqual([path.basename(taken)]);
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
