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
 *   before the fix. `editor-quit` and `write-file-content` are replaced in the
 *   test's own editor by counters, so "does not quit" and "does not write" are
 *   facts and not guesses. The files are made under the private temp folder of
 *   the test and removed after each row.
 *
 *   THE LIMIT OF THE RULE (the decision of the user, 2026-12-01: as in Vim):
 *   a save-as is refused only when it names the buffer's own file by the same
 *   text, or — when both are on disk — by another spelling of that path or as
 *   a hard link to it. A name that is not on disk is compared as text only.
 */
import { describe, test, expect, afterEach } from "bun:test";
import { existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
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

/** Count the calls of the write primitive in THIS editor; the real one is never reached. */
function countWrites(ed: Editor): { writes: () => number } {
  let writes = 0;
  ed.getInterpreter().defineBuiltin("write-file-content", () => {
    writes += 1;
    return Either.right({ type: "boolean", value: true });
  });
  return { writes: () => writes };
}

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

  test("red first: an unchanged read-only buffer refuses WITHOUT calling the writer", async () => {
    const { ed, file } = await opened("old");
    executeTlisp(ed, '(buffer-set-read-only t)');
    const { writes } = countWrites(ed);
    colon(ed, "w");
    // The disk would show the same text after a needless write: the writer itself is counted.
    expect(writes()).toBe(0);
    expect(status(ed)).toBe(WHY);
    expect(disk(file)).toBe("old");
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

  for (const [line, label] of [["wq!", ":wq!"], ["x!", ":x!"]] as const) {
    test(`red first: ${label} does not quit when the buffer has no file to save to`, async () => {
      const ed = await createStartedEditor("");
      const { quits } = countQuits(ed);
      const { writes } = countWrites(ed);
      executeTlisp(ed, '(buffer-create "no-file")');
      executeTlisp(ed, '(buffer-switch "no-file")');
      executeTlisp(ed, '(buffer-insert "text")');
      colon(ed, line);
      expect(writes()).toBe(0);
      expect(quits()).toBe(0);
      expect(status(ed)).toBe("Buffer has no associated file");
    });
  }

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
  test("guard: :w on a writable buffer writes the file and does not quit", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    executeTlisp(ed, '(buffer-insert " more")');
    colon(ed, "w");
    expect(disk(file)).toBe(" moreold");
    expect(str(ed, "(buffer-modified-p)")).toBe("false");
    expect(quits()).toBe(0);
  });

  test("guard: :wq on a writable buffer writes the file and quits once", async () => {
    const { ed, file } = await opened("old");
    const { quits } = countQuits(ed);
    executeTlisp(ed, '(buffer-insert " more")');
    colon(ed, "wq");
    expect(disk(file)).toBe(" moreold");
    expect(str(ed, "(buffer-modified-p)")).toBe("false");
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

  test("red first: a save-as that names the buffer's OWN file, by the very path the buffer has, is :w — refused; with force it writes", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    const own = str(ed, "(buffer-filename)");
    expect(str(ed, `(save-file ${JSON.stringify(own)})`)).toBe("nil");
    expect(disk(file)).toBe("old");
    expect(status(ed)).toBe(WHY);
    expect(str(ed, `(save-buffer ${JSON.stringify(own)} t)`)).toBe("true");
    expect(disk(file)).toBe("new");
  });

  test("red first: a save-as that names the buffer's OWN file by a literal `.` folder is :w — refused", async () => {
    const { ed, file, folder } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    // Written as a string: path.join folds the `.` away, and the first form of this row
    // tested one spelling twice.
    const dotted = `${folder}/./note.txt`;
    expect(dotted).not.toBe(file);
    expect(str(ed, `(write-file ${JSON.stringify(dotted)})`)).toBe("nil");
    expect(disk(file)).toBe("old");
    expect(status(ed)).toBe(WHY);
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

describe("#388 part 1 — a flag travels with its buffer, and the buffer's own file by another spelling", () => {
  /** A path written as it is: path.join and path.resolve fold a `.` and a `..` away. */
  const raw = (...parts: string[]): string => parts.join("");

  /** A started editor with a private folder. */
  async function blank(): Promise<{ ed: Editor; folder: string }> {
    const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
    return { ed: await createStartedEditor(""), folder };
  }
  /** A buffer that is read-only and associated with PATH, a file that is not on disk. */
  async function readOnlyNewFile(path: string): Promise<Editor> {
    const ed = await createStartedEditor("");
    executeTlisp(ed, '(buffer-create "new-file")');
    executeTlisp(ed, '(buffer-switch "new-file")');
    executeTlisp(ed, '(buffer-insert "new")');
    executeTlisp(ed, `(set-buffer-filename ${JSON.stringify(path)})`);
    executeTlisp(ed, '(require-module editor/commands/save)');
    executeTlisp(ed, '(buffer-set-read-only t)');
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
    expect(existsSync(path)).toBe(false);
    return ed;
  }
  /** The save-as to PATH is refused: nil, and the message that names :w!. */
  const refusedAs = (ed: Editor, path: string): void => {
    expect(str(ed, `(save-file ${JSON.stringify(path)})`), `save-file ${path}`).toBe("nil");
    expect(status(ed), `save-file ${path}`).toBe(WHY);
  };

  // ── the flag of a buffer follows the buffer ──

  test("red first: the read-only flag follows a renamed buffer — :w after a rename refuses", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    expect(str(ed, '(buffer-rename "renamed")')).toBe("renamed");
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
    expect(str(ed, '(buffer-read-only-p "renamed")')).toBe("true");
    colon(ed, "w");
    expect(disk(file)).toBe("old");
    expect(status(ed)).toBe(WHY);
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
  });

  test("red first: the flag of a renamed buffer wins over a flag left under the new name", async () => {
    const { ed, file } = await opened("old");
    // A flag under a name that no buffer has (left by a buffer that was killed).
    executeTlisp(ed, '(buffer-set-read-only t "taken")');
    expect(str(ed, '(buffer-read-only-p "taken")')).toBe("true");
    executeTlisp(ed, '(buffer-insert " more")');
    expect(str(ed, '(buffer-rename "taken")')).toBe("taken");
    expect(str(ed, "(buffer-read-only-p)")).toBe("false");
    colon(ed, "w");
    expect(disk(file)).toBe(" moreold");
  });

  test("guard: a rename onto the name of another buffer is refused — both buffers and both flags as they were", async () => {
    const { ed } = await opened("old");
    const before = str(ed, "(buffer-current)");
    executeTlisp(ed, '(buffer-create "other")');
    executeTlisp(ed, '(buffer-set-read-only t)');
    expect(() => executeTlisp(ed, '(buffer-rename "other")')).toThrow();
    expect(str(ed, "(buffer-current)")).toBe(before);
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
    expect(str(ed, '(buffer-read-only-p "other")')).toBe("false");
  });

  // ── the buffer's own file by another spelling ──

  test("guard: the own file through a symbolic link to it is refused; the link is still a link", async () => {
    const { ed, file, folder } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    const alias = join(folder, "alias.txt");
    symlinkSync(file, alias);
    expect(alias).not.toBe(file);
    refusedAs(ed, alias);
    expect(disk(file)).toBe("old");
    expect(lstatSync(alias).isSymbolicLink()).toBe(true);
  });

  test("guard: the own file through `..` behind a link is refused (the link is read before the `..`)", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    // The file is <b>/note.txt; <holder>/link leads to <b>/nested; so <holder>/link/../note.txt
    // is <b>/note.txt — the system reads the link before it takes the `..`.
    const b = dirname(file);
    mkdirSync(join(b, "nested"));
    const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
    symlinkSync(join(b, "nested"), join(holder, "link"));
    const throughLink = `${holder}/link/../note.txt`;
    expect(throughLink).not.toBe(file);
    refusedAs(ed, throughLink);
    expect(disk(file)).toBe("old");
  });

  test("guard: the same path folded by hand is ANOTHER file, and a save-as to it is allowed", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    const b = dirname(file);
    mkdirSync(join(b, "nested"));
    const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
    symlinkSync(join(b, "nested"), join(holder, "link"));
    // <holder>/link/../note.txt folded by hand is <holder>/note.txt — a file of its own.
    const folded = join(holder, "note.txt");
    expect(existsSync(folded)).toBe(false);
    expect(str(ed, `(save-file ${JSON.stringify(folded)})`)).toBe("true");
    expect(disk(folded)).toBe("new");
    expect(disk(file)).toBe("old");
  });

  test("red first: the own file through a HARD link is refused — another name, the same file", async () => {
    const { ed, file, folder } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    const hard = join(folder, "hard.txt");
    linkSync(file, hard);
    expect(hard).not.toBe(file);
    expect(statSync(hard).ino).toBe(statSync(file).ino);
    refusedAs(ed, hard);
    expect(disk(file)).toBe("old");
  });





  test("guard: the own file on disk by a relative spelling is refused (a path passed by code counts from the working folder, #374)", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    const relativePath = relative(process.cwd(), file);
    expect(relativePath.startsWith(".")).toBe(true);
    expect(relativePath).not.toBe(file);
    refusedAs(ed, relativePath);
    expect(disk(file)).toBe("old");
  });





  test("guard: a read-only buffer that has no file saves as, and the target becomes its file", async () => {
    const { ed, folder } = await blank();
    executeTlisp(ed, '(buffer-create "free")');
    executeTlisp(ed, '(buffer-switch "free")');
    executeTlisp(ed, '(buffer-insert "text")');
    executeTlisp(ed, '(buffer-set-read-only t)');
    executeTlisp(ed, '(require-module editor/commands/save)');
    const target = join(folder, "free.txt");
    expect(str(ed, `(save-file ${JSON.stringify(target)})`)).toBe("true");
    expect(disk(target)).toBe("text");
    expect(str(ed, "(buffer-filename)")).toBe(target);
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
    expect(str(ed, "(buffer-modified-p)")).toBe("false");
  });

  test("guard: after a save-as from a read-only buffer, an unforced save to its NEW file is refused and writes nothing", async () => {
    const { ed, folder } = await blank();
    executeTlisp(ed, '(buffer-create "free")');
    executeTlisp(ed, '(buffer-switch "free")');
    executeTlisp(ed, '(buffer-insert "text")');
    executeTlisp(ed, '(buffer-set-read-only t)');
    executeTlisp(ed, '(require-module editor/commands/save)');
    const target = join(folder, "free.txt");
    expect(str(ed, `(save-file ${JSON.stringify(target)})`)).toBe("true");
    expect(str(ed, "(buffer-filename)")).toBe(target);
    const { writes } = countWrites(ed);
    expect(str(ed, "(save-buffer)")).toBe("nil");
    expect(writes()).toBe(0);
    expect(status(ed)).toBe(WHY);
    expect(disk(target)).toBe("text");
    expect(str(ed, "(buffer-filename)")).toBe(target);
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
  });


  // ── the limit of the rule, named in the spec ──

  test("guard: a save-as to ANOTHER name, when the buffer's own file is not on disk, is allowed — as in Vim; the limit is named in the spec", async () => {
    const { folder } = await blank();
    const own = join(folder, "new.txt");
    const other = join(folder, "newer.txt");
    const ro = await readOnlyNewFile(own);
    expect(existsSync(own)).toBe(false);
    // The very path the buffer has is still refused — checked first, because a save-as
    // makes the new file the buffer's file.
    expect(str(ro, `(save-file ${JSON.stringify(own)})`)).toBe("nil");
    expect(existsSync(own)).toBe(false);
    expect(status(ro)).toBe(WHY);
    expect(str(ro, `(save-file ${JSON.stringify(other)})`)).toBe("true");
    expect(disk(other)).toBe("new");
    expect(existsSync(own)).toBe(false);
    expect(str(ro, "(buffer-read-only-p)")).toBe("true");
  });
});
