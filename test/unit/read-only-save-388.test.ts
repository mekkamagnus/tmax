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
import { chmodSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import { Either } from "../../src/utils/task-either.ts";
import { runInScope } from "../../src/tlisp/evaluation-scope.ts";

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

  test("red first: a save-as that names the buffer's OWN file is :w — refused by another spelling (a literal `.` folder); with force it writes", async () => {
    const { ed, file, folder } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    // The path the buffer has, and the same file spelled with a `.` folder — written as a
    // string, because path.join folds the `.` away (the first form of this row did, and so
    // tested one spelling twice).
    const own = str(ed, "(buffer-filename)");
    const dotted = `${folder}/./note.txt`;
    expect(dotted).not.toBe(own);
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

describe("#388 part 1 — a flag travels with its buffer, and a file is known by what it names (round 1)", () => {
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

  test("guard: the own file through `..` behind a link is refused (the link is read before the `..`); the lexically folded path is another file, and a save-as to it is allowed", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    // The file is <b>/note.txt; <holder>/link leads to <b>/nested; so <holder>/link/../note.txt
    // is <b>/note.txt — while the same path folded by hand, <holder>/note.txt, is another file.
    const b = dirname(file);
    mkdirSync(join(b, "nested"));
    const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
    symlinkSync(join(b, "nested"), join(holder, "link"));
    const throughLink = raw(holder, "/link/../note.txt");
    expect(throughLink).not.toBe(file);
    refusedAs(ed, throughLink);
    expect(disk(file)).toBe("old");
    const folded = join(holder, "note.txt");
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

  test("red first: the own file that is not on disk yet, by a literal `.` folder, is refused — neither spelling is made", async () => {
    const { folder } = await blank();
    const own = join(folder, "new.txt");
    const ro = await readOnlyNewFile(own);
    const dotted = raw(folder, "/./new.txt");
    expect(dotted).not.toBe(own);
    refusedAs(ro, dotted);
    expect(existsSync(own)).toBe(false);
    expect(existsSync(dotted)).toBe(false);
  });

  test("red first: the own file that is not on disk yet, through a link to its folder, is refused", async () => {
    const { folder } = await blank();
    const own = join(folder, "new.txt");
    const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
    symlinkSync(folder, join(holder, "folder-link"));
    const ro = await readOnlyNewFile(own);
    const throughLink = join(holder, "folder-link", "new.txt");
    expect(throughLink).not.toBe(own);
    refusedAs(ro, throughLink);
    expect(existsSync(own)).toBe(false);
  });

  test("red first: the own file that is not on disk yet, through a DANGLING link to it, is refused — the link is still a link and its target is still missing", async () => {
    const { folder } = await blank();
    const own = join(folder, "new.txt");
    const dangling = join(folder, "dangling.txt");
    symlinkSync(own, dangling);
    const ro = await readOnlyNewFile(own);
    refusedAs(ro, dangling);
    expect(existsSync(own)).toBe(false);
    expect(lstatSync(dangling).isSymbolicLink()).toBe(true);
    expect(readlinkSync(dangling)).toBe(own);
  });

  test("red first: the own file that is not on disk yet, by a relative spelling, is refused; the own file on disk by a relative spelling too", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    // Relative to the working folder of the process, as a path passed by code is read (#374).
    const relativePath = relative(process.cwd(), file);
    expect(relativePath.startsWith(".")).toBe(true);
    expect(relativePath).not.toBe(file);
    refusedAs(ed, relativePath);
    expect(disk(file)).toBe("old");
    const missing = join(dirname(file), "new.txt");
    executeTlisp(ed, '(buffer-create "second")');
    executeTlisp(ed, '(buffer-switch "second")');
    executeTlisp(ed, '(buffer-insert "new")');
    executeTlisp(ed, `(set-buffer-filename ${JSON.stringify(missing)})`);
    executeTlisp(ed, '(buffer-set-read-only t)');
    refusedAs(ed, `${dirname(relativePath)}/./new.txt`);
    expect(existsSync(missing)).toBe(false);
  });

  test("red first: the own file that is not on disk yet, by its name in another case, is refused where the disk ignores case", async () => {
    const { folder } = await blank();
    writeFileSync(join(folder, "probe"), "x");
    const ignoresCase = existsSync(join(folder, "PROBE"));
    if (!ignoresCase) return; // nothing to prove where the disk tells PROBE from probe
    const own = join(folder, "new.txt");
    const ro = await readOnlyNewFile(own);
    refusedAs(ro, join(folder, "NEW.TXT"));
    expect(existsSync(own)).toBe(false);
  });

  test("red first: the own file with a slash after its name is not another file — refused, and nothing is written", async () => {
    const { ed, file } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    refusedAs(ed, `${file}/`);
    expect(disk(file)).toBe("old");
    expect(lstatSync(file).isDirectory()).toBe(false);
  });

  test("red first: a name that cannot be read (a link to itself) is not another file — refused with a message, not an error", async () => {
    const { ed, file, folder } = await opened("old");
    readOnlyWith(ed, "new");
    executeTlisp(ed, '(require-module editor/commands/save)');
    const loop = join(folder, "loop");
    symlinkSync(loop, loop);
    refusedAs(ed, loop);
    expect(disk(file)).toBe("old");
  });

  test("guard: a read-only buffer that has no file may save-as to a new file; the flag stays", async () => {
    const { ed, folder } = await blank();
    executeTlisp(ed, '(buffer-create "free")');
    executeTlisp(ed, '(buffer-switch "free")');
    executeTlisp(ed, '(buffer-insert "text")');
    executeTlisp(ed, '(buffer-set-read-only t)');
    executeTlisp(ed, '(require-module editor/commands/save)');
    const target = join(folder, "free.txt");
    expect(str(ed, `(save-file ${JSON.stringify(target)})`)).toBe("true");
    expect(disk(target)).toBe("text");
    expect(str(ed, "(buffer-read-only-p)")).toBe("true");
    // Its file now is the new one: an unforced save to it is refused.
    expect(str(ed, "(save-buffer)")).toBe("nil");
  });

  // ── the primitive that tells two names of one place apart ──

  describe("file-target-relation: same, different, or unknown", () => {
    const relation = (ed: Editor, a: string, b: string): string => str(ed, `(file-target-relation ${JSON.stringify(a)} ${JSON.stringify(b)})`);
    const id = (path: string): string => `${statSync(path).dev}:${statSync(path).ino}`;

    test("two names of one file on disk are the same, however they are spelled", async () => {
      const { ed, file, folder } = await opened("old");
      const hard = join(folder, "hard.txt");
      linkSync(file, hard);
      const alias = join(folder, "alias.txt");
      symlinkSync(file, alias);
      writeFileSync(join(folder, "other.txt"), "other");
      expect(id(hard)).toBe(id(file));
      expect(relation(ed, file, file)).toBe("same");
      expect(relation(ed, hard, file)).toBe("same");
      expect(relation(ed, alias, file)).toBe("same");
      expect(relation(ed, `${folder}/./note.txt`, file)).toBe("same");
      expect(relation(ed, relative(process.cwd(), file), file)).toBe("same");
      expect(relation(ed, join(folder, "other.txt"), file)).toBe("different");
      expect(relation(ed, folder, file)).toBe("different");
      // The same two names the other way round.
      expect(relation(ed, file, hard)).toBe("same");
      expect(relation(ed, file, join(folder, "other.txt"))).toBe("different");
    });

    test("two names of one place that is not on disk yet are the same; two places are different", async () => {
      const { ed, folder } = await blank();
      const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
      symlinkSync(folder, join(holder, "folder-link"));
      const dangling = join(folder, "dangling.txt");
      symlinkSync(join(folder, "new.txt"), dangling);
      expect(relation(ed, join(folder, "new.txt"), `${folder}/./new.txt`)).toBe("same");
      expect(relation(ed, join(folder, "new.txt"), join(holder, "folder-link", "new.txt"))).toBe("same");
      expect(relation(ed, join(folder, "new.txt"), dangling)).toBe("same");
      expect(relation(ed, join(folder, "a", "b"), join(folder, "a", "b", "c"))).toBe("different");
      expect(relation(ed, join(folder, "new.txt"), join(folder, "newer.txt"))).toBe("different");
    });

    test("a name in another case in one folder may be the same place where the disk ignores case: unknown", async () => {
      const { ed, folder } = await blank();
      writeFileSync(join(folder, "probe"), "x");
      const ignoresCase = existsSync(join(folder, "PROBE"));
      expect(relation(ed, join(folder, "NEW.TXT"), join(folder, "new.txt"))).toBe(ignoresCase ? "unknown" : "different");
    });

    test("what cannot be read is unknown — never a proof that the places differ", async () => {
      const { ed, file, folder } = await opened("old");
      const loop = join(folder, "loop");
      symlinkSync(loop, loop);
      expect(relation(ed, `${file}/`, file)).toBe("unknown"); // a slash after a file
      expect(relation(ed, loop, file)).toBe("unknown"); // a link to itself
      // A folder nobody may read: what is in it cannot be told from the file.
      const locked = join(folder, "locked");
      mkdirSync(locked);
      chmodSync(locked, 0o000);
      try {
        expect(relation(ed, join(locked, "x"), file)).toBe("unknown");
      } finally {
        chmodSync(locked, 0o700);
      }
    });

    test("the asynchronous evaluation answers the same", async () => {
      const { ed, file, folder } = await opened("old");
      const hard = join(folder, "hard.txt");
      linkSync(file, hard);
      const ask = async (a: string, b: string): Promise<string> => {
        // The asynchronous evaluation answers an Either; its right side is the value.
        const answer = (await runInScope({ origin: "command", owner: "file-target-relation-row" }, () =>
          ed.executeCommandAsync(`(file-target-relation ${JSON.stringify(a)} ${JSON.stringify(b)})`))) as
          | { _tag: "Right"; right: { type: string; value?: unknown } }
          | { _tag: "Left" }
          | undefined;
        const value = answer?._tag === "Right" ? answer.right : undefined;
        return value?.type === "string" ? String(value.value) : `not a string: ${JSON.stringify(answer).slice(0, 120)}`;
      };
      expect(await ask(hard, file)).toBe("same");
      expect(await ask(join(folder, "new.txt"), `${folder}/./new.txt`)).toBe("same");
      expect(await ask(`${file}/`, file)).toBe("unknown");
    });
  });
});
