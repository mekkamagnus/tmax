/**
 * @file read-only-save-388.test.ts
 * @description #388, part 1 — `:w` on a read-only buffer refuses, says why and
 *   names `:w!` (the decision of the user: as in Vim); `:w!` lifts the flag for
 *   that one save. PART 1 of 2: the buffers that go through this door one at a
 *   time. Part 2 (save-some-buffers, `:wa`, the prompt of kill-buffer, the
 *   window-close checks and the TypeScript door `editor.saveFile`) is its own
 *   piece. The one door is `save-buffer` (src/tlisp/core/commands/save.tlisp):
 *   `:w`, `:w!`, `:wq`, `:x`, `:wq!`, `:x!` (command-line.tlisp), SPC x s
 *   (`quick-save`) and save-as go through it.
 *
 *   Every row reads the FILE ON DISK. A row named "red first" fails on the code
 *   before the fix. `editor-quit` is replaced in the test's own editor by a
 *   counter, so "does not quit" is a fact and not a guess. The files are made
 *   under the private temp folder of the test and removed after each row.
 */
import { describe, test, expect, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { Either } from "../../src/utils/task-either.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** What a form answers, as text (a string as it is, true / false / nil as words). */
const str = (ed: Editor, form: string): string => {
  const r = executeTlisp(ed, form);
  if (r?.type === "string") return String(r.value);
  if (r?.type === "nil") return "nil";
  return JSON.stringify(r?.value ?? r);
};
const status = (ed: Editor): string => ed.getState().statusMessage ?? "";
const disk = (file: string): string => readFileSync(file, "utf8");
/** Run a `:` command line as the user typed it after the ':'. */
const colon = (ed: Editor, line: string): void => {
  executeTlisp(ed, `(editor-dispatch-command-line ${JSON.stringify(line)})`);
};

/** Count the calls of `editor-quit` in THIS editor; the real one is never reached. */
function countQuits(ed: Editor): { quits: () => number } {
  let quits = 0;
  ed.getInterpreter().defineBuiltin("editor-quit", () => {
    quits += 1;
    return Either.right({ type: "boolean", value: true });
  });
  return { quits: () => quits };
}

const WHY = "Buffer is read-only — not saved; use :w! to write it";

/** A started editor with FILE open (a real file under a private folder), holding TEXT. */
async function opened(text: string): Promise<{ ed: Editor; file: string; folder: string }> {
  const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
  const file = join(folder, "note.txt");
  writeFileSync(file, text);
  const ed = await createStartedEditor("");
  executeTlisp(ed, "(require-module editor/commands/find-file)");
  executeTlisp(ed, `(find-file ${JSON.stringify(file)})`);
  return { ed, file, folder };
}
function privateFolder(path: string): string {
  roots.push(path);
  return path;
}

/** The buffer's whole text becomes TEXT (the flag lifted for the change), then it is read-only. */
function readOnlyWith(ed: Editor, text: string): void {
  executeTlisp(ed, '(buffer-set-read-only nil)');
  executeTlisp(ed, `(buffer-replace-range 0 0 0 (length (buffer-text)) ${JSON.stringify(text)})`);
  executeTlisp(ed, '(buffer-set-read-only t)');
  expect(str(ed, "(buffer-read-only-p)")).toBe("true");
}

describe("#388 part 1 — :w on a read-only buffer refuses and names :w!", () => {
  test("red first: :w on a read-only buffer does not write the file, says why, and names :w!", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    expect(disk(file)).toBe("old");
    colon(ed, "w");
    expect(disk(file)).toBe("old");
    expect(status(ed)).toBe(WHY);
  });

  test("red first: a read-only buffer that was not changed is not written either", async () => {
    const { ed, file } = await opened("old");
    executeTlisp(ed, '(buffer-set-read-only t)');
    colon(ed, "w");
    expect(status(ed)).toBe(WHY);
  });

  test("red first: :w! writes the file, and the buffer is read-only still — the flag is lifted for that one save", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    colon(ed, "w!");
    expect(disk(file)).toBe("new");
    expect(status(ed)).toBe(`Saved ${str(ed, "(buffer-filename)")}`);
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
    // The next change is refused again: the lift was for one save.
    readOnlyWith(ed, "more");
    colon(ed, "w");
    expect(disk(file)).toBe("new");
    expect(status(ed)).toBe(WHY);
  });

  test("red first: :wq on a read-only buffer does not write and does not quit", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    readOnlyWith(ed, "new");
    colon(ed, "wq");
    expect(disk(file)).toBe("old");
    expect(quits()).toBe(0);
    expect(status(ed)).toBe(WHY);
  });

  test("red first: :x on a read-only buffer does not write and does not quit", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    readOnlyWith(ed, "new");
    colon(ed, "x");
    expect(disk(file)).toBe("old");
    expect(quits()).toBe(0);
    expect(status(ed)).toBe(WHY);
  });

  test("guard: :wq! writes the file and quits", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    readOnlyWith(ed, "new");
    colon(ed, "wq!");
    expect(disk(file)).toBe("new");
    expect(quits()).toBe(1);
  });

  test("guard: :x! writes the file and quits", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    readOnlyWith(ed, "new");
    colon(ed, "x!");
    expect(disk(file)).toBe("new");
    expect(quits()).toBe(1);
  });

  test("red first: SPC x s (quick-save) refuses the same way", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    executeTlisp(ed, "(quick-save)");
    expect(disk(file)).toBe("old");
    expect(status(ed)).toBe(WHY);
  });

  test("red first: save-buffer answers whether it saved — nil on a refusal, true when it wrote", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    expect(str(ed, "(save-buffer)")).toBe("nil");
    expect(disk(file)).toBe("old");
    expect(str(ed, "(save-buffer nil t)")).toBe("true");
    expect(disk(file)).toBe("new");
  });

  test("red first: :wq does not quit when the save is refused for the other reason — the file changed on disk", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    executeTlisp(ed, '(buffer-insert "first")');
    colon(ed, "w");
    expect(disk(file)).toBe("firstold");
    // The file changes on disk, and the buffer changes again. The check of the editor
    // compares modification times to the millisecond: a change in the same millisecond
    // as the save is not seen (a limit of the check, there before #388), so the row
    // waits until that millisecond is over.
    Bun.sleepSync(2);
    writeFileSync(file, "elsewhere");
    executeTlisp(ed, '(buffer-insert " second")');
    colon(ed, "wq");
    expect(disk(file)).toBe("elsewhere");
    expect(quits()).toBe(0);
    expect(status(ed)).toBe("File changed on disk since open — use :w! to force");
  });

  test("red first: :wq! and :x! do not quit either when the buffer has no file to save to", async () => {
    const ed = await createStartedEditor("");
    const { quits } = countQuits(ed);
    executeTlisp(ed, '(buffer-create "no-file")');
    executeTlisp(ed, '(buffer-switch "no-file")');
    executeTlisp(ed, '(buffer-insert "text")');
    colon(ed, "wq!");
    expect(quits()).toBe(0);
    expect(status(ed)).toBe("Buffer has no associated file");
    colon(ed, "x!");
    expect(quits()).toBe(0);
    expect(status(ed)).toBe("Buffer has no associated file");
  });

  test("red first: :wq does not quit when the buffer has no file to save to", async () => {
    const ed = await createStartedEditor("");
    const { quits } = countQuits(ed);
    executeTlisp(ed, '(buffer-create "no-file")');
    executeTlisp(ed, '(buffer-switch "no-file")');
    executeTlisp(ed, '(buffer-insert "text")');
    colon(ed, "wq");
    expect(quits()).toBe(0);
    expect(status(ed)).toBe("Buffer has no associated file");
  });
});

describe("#388 part 1 — what stays as it was", () => {
  test("guard: :w on a writable buffer writes the file; :wq writes and quits", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    executeTlisp(ed, '(buffer-insert " more")');
    colon(ed, "w");
    expect(disk(file)).toBe(" moreold");
    expect(str(ed, "(buffer-modified-p)")).toBe("false");
    executeTlisp(ed, '(buffer-insert " again")');
    colon(ed, "wq");
    expect(disk(file)).toBe(" more againold");
    expect(quits()).toBe(1);
  });

  test("guard: :w! lifts the check of a file that changed on disk, as before", async () => {
    const { ed, file } = await opened("old");
    executeTlisp(ed, '(buffer-insert " first")');
    colon(ed, "w");
    Bun.sleepSync(2); // not in the same millisecond as the save (see the row above)
    writeFileSync(file, "elsewhere");
    executeTlisp(ed, '(buffer-insert " second")');
    colon(ed, "w!");
    expect(disk(file)).toBe(" first secondold");
  });

  test("red first: a save-as that names the buffer's OWN file is :w — refused on a read-only buffer, by either spelling; with force it writes", async () => {
    const { ed, file, folder } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    // The path the buffer has, and the same file spelled with a `.` folder.
    const own = str(ed, "(buffer-filename)");
    const dotted = join(folder, ".", "note.txt");
    expect(str(ed, `(save-file ${JSON.stringify(own)})`)).toBe("nil");
    expect(disk(file)).toBe("old");
    expect(status(ed)).toBe(WHY);
    expect(str(ed, `(write-file ${JSON.stringify(dotted)})`)).toBe("nil");
    expect(disk(file)).toBe("old");
    expect(status(ed)).toBe(WHY);
    expect(str(ed, `(save-buffer ${JSON.stringify(dotted)} t)`)).toBe("true");
    expect(disk(file)).toBe("new");
  });

  test("guard: a save-as from a read-only buffer writes the OTHER file (as in Vim: :w <other> is not :w)", async () => {
    const { ed, file, folder } = await opened("old");
    const other = join(folder, "other.txt");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    executeTlisp(ed, `(save-file ${JSON.stringify(other)})`);
    expect(disk(other)).toBe("new");
    expect(disk(file)).toBe("old");
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
  });
});
