import { afterEach, describe, expect, test } from "bun:test";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createStartedEditor, expectRight } from "../helpers/editor-fixture.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { Either } from "../../src/utils/task-either.ts";

const tempRoots: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tmax-tlisp-async-"));
  tempRoots.push(dir);
  return dir;
}

function escapePath(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

async function executeEditorAsync(source: string) {
  const editor = await createStartedEditor();
  const result = await editor.getInterpreter().executeAsync!(source);
  return expectRight(result, `T-Lisp failed: ${source}`);
}

afterEach(() => {
  for (const dir of tempRoots.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("T-Lisp async primitives", () => {
  test("async-let awaits body I/O", async () => {
    const dir = makeTempDir();
    const file = path.join(dir, "body.txt");
    fs.writeFileSync(file, "abcdef", "utf-8");

    const value = await executeEditorAsync(`
      (async-let ()
        (read-file-content "${escapePath(file)}"))
    `);

    expect(value).toEqual({ type: "string", value: "abcdef" });
  });

  test("async-let propagates async context through indirect function calls", async () => {
    const dir = makeTempDir();
    const file = path.join(dir, "indirect.txt");
    fs.writeFileSync(file, "indirect", "utf-8");

    const value = await executeEditorAsync(`
      (progn
        (defun load-file-for-test (path)
          (read-file-content path))
        (async-let ((content (load-file-for-test "${escapePath(file)}")))
          content))
    `);

    expect(value).toEqual({ type: "string", value: "indirect" });
  });

  test("read-file-content remains synchronous outside async-let", async () => {
    const dir = makeTempDir();
    const file = path.join(dir, "sync.txt");
    fs.writeFileSync(file, "sync", "utf-8");

    const editor = await createStartedEditor();
    const value = expectRight(
      editor.getInterpreter().execute(`(read-file-content "${escapePath(file)}")`)
    );

    expect(value).toEqual({ type: "string", value: "sync" });
  });

  test("write-file-content can be awaited inside async-let", async () => {
    const dir = makeTempDir();
    const file = path.join(dir, "write.txt");

    const value = await executeEditorAsync(`
      (async-let ((_ (write-file-content "${escapePath(file)}" "written")))
        (read-file-content "${escapePath(file)}"))
    `);

    expect(value).toEqual({ type: "string", value: "written" });
  });


  // r163 (fikra gate gradings 7 and 9): with the third argument the write is
  // anchored to one file object ("new": the file must not be there) and does
  // not follow a link in its last segment. In async mode the write is awaited,
  // the answer is the identity of the object written, and a refusal is an
  // error of the evaluation.
  test("write-file-content with an anchor is awaited and answers the object; a link in the last segment fails the evaluation", async () => {
    const dir = makeTempDir();
    const file = path.join(dir, "write-anchored.txt");

    const answered = await executeEditorAsync(`
      (async-let ((_ (write-file-content "${escapePath(file)}" "written" "new")))
        (list (read-file-content "${escapePath(file)}") (nth 9 (file-stat "${escapePath(file)}"))))
    `);
    const parts = (answered.value as Array<{ value: unknown }>).map((one) => String(one.value));
    expect(parts[0]).toBe("written");
    expect(parts[1]).toMatch(/^[0-9]+:[0-9]+$/);

    const target = path.join(dir, "target.txt");
    fs.writeFileSync(target, "TARGET");
    const link = path.join(dir, "link.txt");
    fs.symlinkSync("target.txt", link);
    let failed = false;
    try {
      await executeEditorAsync(`(write-file-content "${escapePath(link)}" "NEW" "new")`);
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
    expect(fs.readFileSync(target, "utf-8")).toBe("TARGET");
    expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);

    // Awaited too: an anchor that names another object is refused, and the file is untouched.
    const idBefore = String((await executeEditorAsync(`(nth 9 (file-stat "${escapePath(file)}"))`)).value);
    fs.rmSync(file);
    fs.writeFileSync(file, "another object");
    let refused = false;
    try {
      await executeEditorAsync(`(write-file-content "${escapePath(file)}" "NEW" "${idBefore}")`);
    } catch {
      refused = true;
    }
    expect(refused).toBe(true);
    expect(fs.readFileSync(file, "utf-8")).toBe("another object");
  });
  test("promise-value errors in sync evaluation", () => {
    const interpreter = new TLispInterpreterImpl();
    const result = interpreter.execute("(promise-value nil)");

    expect(Either.isLeft(result)).toBe(true);
    if (Either.isLeft(result)) {
      expect(result.left.message).toContain("promise-value requires async evaluation");
    }
  });

  test("promise-value also requires async-let under executeAsync", async () => {
    const interpreter = new TLispInterpreterImpl();
    const result = await interpreter.executeAsync!("(promise-value nil)");

    expect(Either.isLeft(result)).toBe(true);
    if (Either.isLeft(result)) {
      expect(result.left.message).toContain("promise-value requires async evaluation");
    }
  });
});
