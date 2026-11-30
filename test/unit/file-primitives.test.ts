/**
 * @file file-primitives.test.ts
 * @description Tests for file primitive functions (SPEC-035)
 */

import { describe, test, expect, beforeAll, afterAll, spyOn } from "bun:test";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { createFileOps, writeBytesWhole } from "../../src/editor/api/file-ops.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createString, createNumber, createBoolean, createNil } from "../../src/tlisp/values.ts";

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

  // --- write-file-content, the third argument (r163, fikra gate grading round 7) ---
  // With it the file is opened with O_NOFOLLOW: a link in the path's LAST
  // segment makes the write fail instead of writing through it. Without it the
  // write follows links, as it always did.
  describe("write-file-content with the third argument (no follow)", () => {
    let n = 0;
    const fresh = (name: string): string => {
      const dir = path.join(tmpDir, `nofollow-${name}-${n++}`);
      fs.mkdirSync(dir, { recursive: true });
      return dir;
    };

    test("a regular file is written, and a file that is not there is made", () => {
      const dir = fresh("regular");
      const file = path.join(dir, "a.txt");
      fs.writeFileSync(file, "OLD\n");
      call("write-file-content", [createString(file), createString("NEW\n"), createBoolean(true)]);
      expect(fs.readFileSync(file, "utf-8")).toBe("NEW\n");
      const made = path.join(dir, "made.txt");
      call("write-file-content", [createString(made), createString("MADE\n"), createBoolean(true)]);
      expect(fs.readFileSync(made, "utf-8")).toBe("MADE\n");
    });

    test("a link to a file in the last segment makes the write FAIL; its target is untouched", () => {
      const dir = fresh("link");
      const target = path.join(dir, "target.txt");
      fs.writeFileSync(target, "TARGET\n");
      const link = path.join(dir, "link.txt");
      fs.symlinkSync("target.txt", link);
      const result = callEither("write-file-content", [createString(link), createString("NEW\n"), createBoolean(true)]);
      expect(Either.isLeft(result)).toBe(true);
      expect(fs.readFileSync(target, "utf-8")).toBe("TARGET\n");
      expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
    });

    test("a dangling link in the last segment makes the write FAIL; its target is not made", () => {
      const dir = fresh("dangling");
      const link = path.join(dir, "link.txt");
      fs.symlinkSync("not-there.txt", link);
      const result = callEither("write-file-content", [createString(link), createString("NEW\n"), createBoolean(true)]);
      expect(Either.isLeft(result)).toBe(true);
      expect(fs.existsSync(path.join(dir, "not-there.txt"))).toBe(false);
      expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
    });

    test("a link to a folder in the last segment makes the write FAIL", () => {
      const dir = fresh("to-folder");
      const inner = path.join(dir, "inner");
      fs.mkdirSync(inner);
      const link = path.join(dir, "link.txt");
      fs.symlinkSync("inner", link);
      const result = callEither("write-file-content", [createString(link), createString("NEW\n"), createBoolean(true)]);
      expect(Either.isLeft(result)).toBe(true);
      expect(fs.readdirSync(inner)).toEqual([]);
    });

    test("without the third argument the write follows a link, as it always did", () => {
      const dir = fresh("plain");
      const target = path.join(dir, "target.txt");
      fs.writeFileSync(target, "TARGET\n");
      const link = path.join(dir, "link.txt");
      fs.symlinkSync("target.txt", link);
      call("write-file-content", [createString(link), createString("THROUGH\n")]);
      expect(fs.readFileSync(target, "utf-8")).toBe("THROUGH\n");
      expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
    });

    test("a nil third argument follows the link too", () => {
      const dir = fresh("nil");
      const target = path.join(dir, "target.txt");
      fs.writeFileSync(target, "TARGET\n");
      const link = path.join(dir, "link.txt");
      fs.symlinkSync("target.txt", link);
      call("write-file-content", [createString(link), createString("THROUGH\n"), createNil()]);
      expect(fs.readFileSync(target, "utf-8")).toBe("THROUGH\n");
    });

    test("a FOLDER of the path that is a link is followed, with the third argument", () => {
      const dir = fresh("folder-link");
      const real = path.join(dir, "real");
      fs.mkdirSync(real);
      const folderLink = path.join(dir, "folder-link");
      fs.symlinkSync("real", folderLink);
      call("write-file-content", [createString(path.join(folderLink, "new.txt")), createString("NEW\n"), createBoolean(true)]);
      expect(fs.readFileSync(path.join(real, "new.txt"), "utf-8")).toBe("NEW\n");
    });

    // r163, grading round 8: one writeSync call that wrote fewer bytes than asked
    // left the file truncated and was taken for success. The primitive writes
    // through writeBytesWhole. The helper is witnessed with writers that write
    // short, write nothing and fail; the primitive with spies on fs — a short
    // write cannot be had from the filesystem on demand.
    describe("the whole write (writeBytesWhole)", () => {
      // 12 bytes: a(1) é(2) 漢(3) 😀(4) z(1) newline(1) — a character crosses every boundary of three.
      const text = "aé漢😀z\n";
      const bytes = Buffer.from(text, "utf-8");

      test("a writer that takes at most a few bytes a time ends with every byte written, in order", () => {
        expect(bytes.length).toBe(12);
        const out = Buffer.alloc(bytes.length);
        let calls = 0;
        writeBytesWhole(bytes, (buffer, offset, length) => {
          calls += 1;
          const take = Math.min(3, length);
          buffer.copy(out, offset, offset, offset + take);
          return take;
        });
        expect(calls).toBe(4);
        expect(out.equals(bytes)).toBe(true);
      });

      test("a writer that writes nothing is an error, after one call", () => {
        let calls = 0;
        expect(() => writeBytesWhole(bytes, () => {
          calls += 1;
          return 0;
        })).toThrow("took no more bytes");
        expect(calls).toBe(1);
      });

      test("a writer that fails is the caller's error; the bytes before it stay written", () => {
        const out = Buffer.alloc(bytes.length);
        const failure = new Error("disk full");
        let calls = 0;
        expect(() => writeBytesWhole(bytes, (buffer, offset) => {
          calls += 1;
          if (calls === 2) throw failure;
          buffer.copy(out, offset, offset, offset + 3);
          return 3;
        })).toThrow(failure);
        expect(calls).toBe(2);
        expect(out.subarray(0, 3).equals(bytes.subarray(0, 3))).toBe(true);
      });

      test("nothing to write: no call", () => {
        let calls = 0;
        writeBytesWhole(Buffer.alloc(0), () => {
          calls += 1;
          return 0;
        });
        expect(calls).toBe(0);
      });
    });

    describe("the primitive writes whole, and says what failed", () => {
      const leftMessage = (result: ReturnType<typeof callEither>): string => (Either.isLeft(result) ? String(result.left.message) : "(Right)");
      const content = "aé漢😀z\n";

      test("a write that is short every time ends with the whole content on disk", () => {
        const dir = fresh("short");
        const file = path.join(dir, "a.txt");
        const whole = fs.writeSync.bind(fs);
        // Every call writes at most three bytes of what it is asked for.
        const write = spyOn(fs, "writeSync").mockImplementation(((fd: number, buffer: Buffer, offset = 0, length = buffer.length) =>
          whole(fd, buffer, offset, Math.min(3, length))) as unknown as typeof fs.writeSync);
        try {
          call("write-file-content", [createString(file), createString(content), createBoolean(true)]);
          expect(write).toHaveBeenCalledTimes(4);
        } finally {
          write.mockRestore();
        }
        expect(fs.readFileSync(file, "utf-8")).toBe(content);
      });

      test("a write that fails after the open is the caller's error: the handle is closed, nothing is reported as written", () => {
        const dir = fresh("fails");
        const file = path.join(dir, "a.txt");
        fs.writeFileSync(file, "OLD CONTENT\n");
        const write = spyOn(fs, "writeSync").mockImplementation((() => {
          throw new Error("disk full");
        }) as unknown as typeof fs.writeSync);
        const close = spyOn(fs, "closeSync");
        try {
          const result = callEither("write-file-content", [createString(file), createString("NEW\n"), createBoolean(true)]);
          expect(leftMessage(result)).toContain("disk full");
          expect(write).toHaveBeenCalledTimes(1);
          expect(close).toHaveBeenCalledTimes(1);
        } finally {
          write.mockRestore();
          close.mockRestore();
        }
        // The open truncated the file first: the old content is gone, as with any write that fails midway.
        expect(fs.readFileSync(file, "utf-8")).toBe("");
      });

      test("a close that fails does not hide the write's own error", () => {
        const dir = fresh("both-fail");
        const file = path.join(dir, "a.txt");
        const write = spyOn(fs, "writeSync").mockImplementation((() => {
          throw new Error("disk full");
        }) as unknown as typeof fs.writeSync);
        const close = spyOn(fs, "closeSync").mockImplementation((() => {
          throw new Error("close failed");
        }) as unknown as typeof fs.closeSync);
        try {
          const result = callEither("write-file-content", [createString(file), createString("NEW\n"), createBoolean(true)]);
          expect(leftMessage(result)).toContain("disk full");
          expect(leftMessage(result)).not.toContain("close failed");
        } finally {
          write.mockRestore();
          close.mockRestore();
        }
      });

      test("a close that fails after a good write is an error too", () => {
        const dir = fresh("close-fails");
        const file = path.join(dir, "a.txt");
        const close = spyOn(fs, "closeSync").mockImplementation((() => {
          throw new Error("close failed");
        }) as unknown as typeof fs.closeSync);
        try {
          const result = callEither("write-file-content", [createString(file), createString(content), createBoolean(true)]);
          expect(leftMessage(result)).toContain("close failed");
        } finally {
          close.mockRestore();
        }
        expect(fs.readFileSync(file, "utf-8")).toBe(content);
      });

      test("an empty content over a file that has one: no write, and the file is empty", () => {
        const dir = fresh("empty");
        const file = path.join(dir, "a.txt");
        fs.writeFileSync(file, "OLD CONTENT\n");
        const write = spyOn(fs, "writeSync");
        try {
          call("write-file-content", [createString(file), createString(""), createBoolean(true)]);
          expect(write).not.toHaveBeenCalled();
        } finally {
          write.mockRestore();
        }
        expect(fs.statSync(file).size).toBe(0);
      });
    });

    test("a fourth argument is refused", () => {
      const dir = fresh("four");
      const result = callEither("write-file-content", [createString(path.join(dir, "a.txt")), createString("x"), createBoolean(true), createBoolean(true)]);
      expect(Either.isLeft(result)).toBe(true);
      expect(fs.existsSync(path.join(dir, "a.txt"))).toBe(false);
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
