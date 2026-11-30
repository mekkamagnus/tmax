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


  // r163 (SPEC-345, the door): in async mode too a file is changed only
  // through the file its identity was read from. The door answers a list on
  // every path — a refusal is an answer, not an error of the evaluation — and
  // file-stat with t reads the entry itself.
  // Its time budget is 30 s, not the default 5: the test awaits the evaluator
  // several times, and in a group run under a load of 30 from other tabs it
  // took more than 5 s — and passed alone and with a wider budget.
  test("file-write-as in async mode: written through the file asked for; another object and a link are answers, and nothing is written", { timeout: 30_000 }, async () => {
    const dir = makeTempDir();
    const file = path.join(dir, "door.txt");

    const answered = await executeEditorAsync(`
      (let ((answer (file-write-as "${escapePath(file)}" "written" "new")))
        (list answer (read-file-content "${escapePath(file)}") (nth 9 (file-stat "${escapePath(file)}"))))
    `);
    const parts = (answered.value as Array<{ value: unknown }>).map((one) => one.value);
    const first = (parts[0] as Array<{ value: unknown }>).map((one) => String(one.value));
    expect(first[0]).toBe("written");
    expect(first[1]).toMatch(/^[0-9]+:[0-9]+$/);
    expect(String(parts[1])).toBe("written");

    // The identity read before, and another object at the path after: an answer.
    const idBefore = first[1]!;
    fs.rmSync(file);
    fs.writeFileSync(file, "another object");
    const refused = String((await executeEditorAsync(`(car (file-write-as "${escapePath(file)}" "NEW" "${idBefore}"))`)).value);
    expect(refused).toBe("not-written");
    expect(fs.readFileSync(file, "utf-8")).toBe("another object");

    // A link in the last segment: an answer, its target untouched.
    const target = path.join(dir, "target.txt");
    fs.writeFileSync(target, "TARGET");
    const link = path.join(dir, "link.txt");
    fs.symlinkSync("target.txt", link);
    const linkAnswer = (await executeEditorAsync(`(file-write-as "${escapePath(link)}" "NEW" "new")`)).value as Array<{ value: unknown }>;
    expect(linkAnswer.map((one) => String(one.value))).toEqual(["not-written", "exists"]);
    expect(fs.readFileSync(target, "utf-8")).toBe("TARGET");
    expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);

    // A removal, and the entry itself of a link.
    const removed = (await executeEditorAsync(`(file-write-as "${escapePath(link)}" (list "remove") (nth 9 (file-stat "${escapePath(link)}" t)))`)).value as Array<{ value: unknown }>;
    expect(String(removed[0]!.value)).toBe("written");
    expect(fs.existsSync(link)).toBe(false);
    expect(fs.readFileSync(target, "utf-8")).toBe("TARGET");

    // A wrong argument is an error of the evaluation, and touches nothing.
    let failed = false;
    try {
      await executeEditorAsync(`(file-write-as "${escapePath(file)}" "NEW" "abc")`);
    } catch {
      failed = true;
    }
    expect(failed).toBe(true);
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
