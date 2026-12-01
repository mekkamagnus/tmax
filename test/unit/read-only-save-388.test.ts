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
import { describe, test, expect, afterEach, spyOn } from "bun:test";
import { chmodSync, existsSync, linkSync, lstatSync, mkdirSync, realpathSync, mkdtempSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import * as nodeFs from "node:fs";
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
  test("red first: the own file that is not on disk yet, through a link that leads nowhere BEHIND `link/..`, is refused — the write would have made the buffer's own file", async () => {
    const { folder: b } = await blank();
    // <b>/dangling leads to new.txt, relative to <b>. <holder>/link leads to <b>/nested, so
    // <holder>/link/../dangling is <b>/dangling on the system — and a write through it
    // makes <b>/new.txt. (The resolver of round 2 folded link/.. by hand, answered
    // <holder>/new.txt — another file — and the write was allowed.)
    const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
    mkdirSync(join(b, "nested"));
    symlinkSync(join(b, "nested"), join(holder, "link"));
    symlinkSync("new.txt", join(b, "dangling"));
    const own = join(b, "new.txt");
    const ro = await readOnlyNewFile(own);
    const through = `${holder}/link/../dangling`;
    expect(through).not.toBe(own);
    refusedAs(ro, through);
    expect(existsSync(own)).toBe(false);
    expect(existsSync(join(holder, "new.txt"))).toBe(false);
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

  test("red first: the own file that is not on disk yet, by a relative spelling with a `.` folder, is refused", async () => {
    const { folder } = await blank();
    const own = join(folder, "new.txt");
    const ro = await readOnlyNewFile(own);
    const relativePlace = `${dirname(relative(process.cwd(), own))}/./new.txt`;
    expect(relativePlace.startsWith(".")).toBe(true);
    expect(relativePlace).not.toBe(own);
    refusedAs(ro, relativePlace);
    expect(existsSync(own)).toBe(false);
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

  test("red first: an absent name that the disk may read as the buffer's own (Σ and ς) is not another file — the save-as is refused and nothing is written", async () => {
    const { folder } = await blank();
    const own = join(folder, "Σ.txt");
    const alias = join(folder, "ς.txt");
    const ro = await readOnlyNewFile(own);
    const { writes } = countWrites(ro);
    expect(str(ro, `(save-file ${JSON.stringify(alias)})`)).toBe("nil");
    expect(writes()).toBe(0);
    expect(status(ro)).toBe(WHY);
    expect(existsSync(alias)).toBe(false);
    expect(existsSync(own)).toBe(false);
    expect(str(ro, "(buffer-filename)")).toBe(own);
    expect(str(ro, "(buffer-read-only-p)")).toBe("true");
  });

  // ── the primitive that tells two names of one place apart: one row per case ──
  // A row that names two cases proves only its first on old code (the coach of rounds 2 and
  // 3): every case below is its own row, with its own editor and its own private folders.
  describe("file-target-relation: same, different, or unknown — one row per case", () => {
    const relation = (ed: Editor, a: string, b: string): string => str(ed, `(file-target-relation ${JSON.stringify(a)} ${JSON.stringify(b)})`);
    const newEditor = async (): Promise<Editor> => createStartedEditor("");
    const fileIn = (folder: string, name = "note.txt", text = "old"): string => {
      writeFileSync(join(folder, name), text);
      return join(folder, name);
    };
    const absent = (folder: string, name = "new.txt"): string => join(folder, name);
    /** <b>/nested and <holder>/link → <b>/nested: <holder>/link/.. is <b>, as the system reads it. */
    const linkUp = (b: string, holder: string): void => {
      mkdirSync(join(b, "nested"));
      symlinkSync(join(b, "nested"), join(holder, "link"));
    };
    /** Read the file system with every PATH answered as another real path; everything else as it is.
     * A path is read under its REAL name (the walk reads folders as the system spells them:
     * /private/var, not /var), so the paths are registered under that name. */
    const real = (path: string): string => realpathSync.native(path);
    async function readingAs(paths: Record<string, string>, run: () => Promise<void>): Promise<void> {
      const stat = nodeFs.statSync;
      const lstat = nodeFs.lstatSync;
      const real = nodeFs.realpathSync.native;
      const swap = (path: unknown): string => paths[String(path)] ?? String(path);
      type Read = (path: unknown, ...rest: unknown[]) => unknown;
      const spies = [
        spyOn(nodeFs, "statSync").mockImplementation(((path: unknown, ...rest: unknown[]) => (stat as Read)(swap(path), ...rest)) as unknown as typeof nodeFs.statSync),
        spyOn(nodeFs, "lstatSync").mockImplementation(((path: unknown, ...rest: unknown[]) => (lstat as Read)(swap(path), ...rest)) as unknown as typeof nodeFs.lstatSync),
        spyOn(nodeFs.realpathSync, "native").mockImplementation(((path: unknown, ...rest: unknown[]) => (real as Read)(swap(path), ...rest)) as unknown as typeof nodeFs.realpathSync.native),
      ];
      try {
        await run();
      } finally {
        for (const spy of spies) spy.mockRestore();
      }
    }
    /** The first read of PATH says "not there"; every later read, and every other path, is real. */
    async function firstReadMissing(path: string, run: (missed: () => boolean) => Promise<void>): Promise<void> {
      const stat = nodeFs.statSync;
      let missed = false;
      const spy = spyOn(nodeFs, "statSync").mockImplementation(((read: unknown, ...rest: unknown[]) => {
        if (!missed && String(read) === path) {
          missed = true;
          throw Object.assign(new Error("not there yet"), { code: "ENOENT" });
        }
        return (stat as (p: unknown, ...r: unknown[]) => unknown)(read, ...rest);
      }) as unknown as typeof nodeFs.statSync);
      try {
        await run(() => missed);
      } finally {
        spy.mockRestore();
      }
    }
    const two = (ed: Editor, first: string, second: string): string => relation(ed, first, second);
    type Case = { readonly expected: string; readonly title: string; readonly run: (folder: string, holder: string) => Promise<string> };
    const pair = (make: (folder: string, holder: string) => Promise<{ first: string; second: string }>): Case["run"] =>
      async (folder, holder) => {
        const { first, second } = await make(folder, holder);
        return two(await newEditor(), first, second);
      };

    const cases: Case[] = [
      // ── on disk ──
      { expected: "same", title: "a file and itself", run: pair(async (f) => ({ first: fileIn(f), second: join(f, "note.txt") })) },
      { expected: "same", title: "a hard link to a file and the file", run: pair(async (f) => { const file = fileIn(f); const hard = join(f, "hard.txt"); linkSync(file, hard); return { first: hard, second: file }; }) },
      { expected: "same", title: "a symbolic link to a file and the file", run: pair(async (f) => { const file = fileIn(f); const alias = join(f, "alias.txt"); symlinkSync(file, alias); return { first: alias, second: file }; }) },
      { expected: "same", title: "the same file spelled with a `.` folder", run: pair(async (f) => ({ first: `${f}/./note.txt`, second: fileIn(f) })) },
      { expected: "same", title: "the same file by a path relative to the working folder", run: pair(async (f) => ({ first: relative(process.cwd(), fileIn(f)), second: join(f, "note.txt") })) },
      { expected: "same", title: "a hard link in another folder and the file", run: pair(async (f, h) => { const file = fileIn(f); const hard = join(h, "hard.txt"); linkSync(file, hard); return { first: hard, second: file }; }) },
      { expected: "different", title: "two files", run: pair(async (f) => ({ first: fileIn(f, "other.txt", "other"), second: fileIn(f) })) },
      { expected: "different", title: "a folder and a file in it", run: pair(async (f) => ({ first: f, second: fileIn(f) })) },
      { expected: "same", title: "a file and a hard link to it — the other way round", run: pair(async (f) => { const file = fileIn(f); const hard = join(f, "hard.txt"); linkSync(file, hard); return { first: file, second: hard }; }) },
      { expected: "same", title: "a file and a symbolic link to it — the other way round", run: pair(async (f) => { const file = fileIn(f); const alias = join(f, "alias.txt"); symlinkSync(file, alias); return { first: file, second: alias }; }) },
      { expected: "different", title: "two files — the other way round", run: pair(async (f) => ({ first: fileIn(f), second: fileIn(f, "other.txt", "other") })) },
      // ── not on disk ──
      { expected: "same", title: "an absent leaf and itself spelled with a `.` folder", run: pair(async (f) => ({ first: absent(f), second: `${f}/./new.txt` })) },
      { expected: "same", title: "an absent leaf through a link to its folder", run: pair(async (f, h) => { symlinkSync(f, join(h, "folder-link")); return { first: absent(f), second: join(h, "folder-link", "new.txt") }; }) },
      { expected: "same", title: "an absent leaf through a link that leads nowhere to it", run: pair(async (f) => { symlinkSync("new.txt", join(f, "dangling")); return { first: absent(f), second: join(f, "dangling") }; }) },
      { expected: "unknown", title: "two absent names in one folder — the disk may read two names as one", run: pair(async (f) => ({ first: absent(f), second: absent(f, "newer.txt") })) },
      { expected: "different", title: "one absent name in two folders", run: pair(async (f) => { mkdirSync(join(f, "a")); mkdirSync(join(f, "b")); return { first: join(f, "a", "new.txt"), second: join(f, "b", "new.txt") }; }) },
      { expected: "unknown", title: "two absent names in one folder that differ only by case (NEW.TXT, new.txt) — on every disk", run: pair(async (f) => ({ first: absent(f, "NEW.TXT"), second: absent(f) })) },
      { expected: "different", title: "a file that is there and an absent name in its folder", run: pair(async (f) => ({ first: fileIn(f), second: absent(f) })) },
      { expected: "unknown", title: "two absent names in one folder that differ as Σ and ς", run: pair(async (f) => ({ first: absent(f, "Σ.txt"), second: absent(f, "ς.txt") })) },
      { expected: "unknown", title: "two absent names in one folder that differ as S and ſ (the long s)", run: pair(async (f) => ({ first: absent(f, "S.txt"), second: absent(f, "ſ.txt") })) },
      { expected: "unknown", title: "two absent names in one folder that differ as café written in two Unicode forms", run: pair(async (f) => ({ first: absent(f, "café.txt"), second: absent(f, "café.txt") })) },
      // ── links ──
      { expected: "unknown", title: "a link that leads nowhere to a target ending in a slash — the write would make a folder, which it cannot", run: pair(async (f) => { symlinkSync("a/", join(f, "b")); return { first: join(f, "b"), second: join(f, "a") }; }) },
      { expected: "same", title: "a link to `.`: the name after it is made in the link's folder", run: pair(async (f) => { symlinkSync(".", join(f, "link")); return { first: join(f, "link", "new.txt"), second: absent(f) }; }) },
      { expected: "same", title: "a link to `..`: the name after it is made in the parent folder", run: pair(async (f) => { mkdirSync(join(f, "child")); symlinkSync("..", join(f, "child", "link")); return { first: join(f, "child", "link", "new.txt"), second: absent(f) }; }) },
      { expected: "same", title: "a link to the root: what follows it is read from the root", run: pair(async (f, h) => { symlinkSync("/", join(h, "rootlink")); const leaf = absent(f); return { first: `${h}/rootlink${leaf}`, second: leaf }; }) },
      { expected: "same", title: "a chain of two links that leads nowhere", run: pair(async (f) => { symlinkSync("two", join(f, "one")); symlinkSync("new.txt", join(f, "two")); return { first: join(f, "one"), second: absent(f) }; }) },
      { expected: "same", title: "a link to an absolute name that is not there", run: pair(async (f) => { mkdirSync(join(f, "elsewhere")); symlinkSync(join(f, "elsewhere", "new.txt"), join(f, "absolute")); return { first: join(f, "absolute"), second: join(f, "elsewhere", "new.txt") }; }) },
      { expected: "same", title: "a link to a folder, written with a slash, followed by an absent name", run: pair(async (f, h) => { symlinkSync(`${f}/`, join(h, "folder-link")); return { first: join(h, "folder-link", "new.txt"), second: absent(f) }; }) },
      { expected: "same", title: "a relative link that leads nowhere, reached behind link/..", run: pair(async (f, h) => { linkUp(f, h); symlinkSync("new.txt", join(f, "dangling")); return { first: `${h}/link/../dangling`, second: absent(f) }; }) },
      { expected: "different", title: "that path and the name it has when folded by hand — a name in another folder", run: pair(async (f, h) => { linkUp(f, h); symlinkSync("new.txt", join(f, "dangling")); return { first: `${h}/link/../dangling`, second: absent(h) }; }) },
      { expected: "same", title: "a link that leads nowhere to a target with `..` behind another link", run: pair(async (f) => { mkdirSync(join(f, "c", "deep"), { recursive: true }); symlinkSync(join(f, "c", "deep"), join(f, "up")); symlinkSync("up/../x", join(f, "dangling")); return { first: join(f, "dangling"), second: join(f, "c", "x") }; }) },
      { expected: "different", title: "that link and the name its target has when folded by hand", run: pair(async (f) => { mkdirSync(join(f, "c", "deep"), { recursive: true }); symlinkSync(join(f, "c", "deep"), join(f, "up")); symlinkSync("up/../x", join(f, "dangling")); return { first: join(f, "dangling"), second: join(f, "x") }; }) },
      { expected: "same", title: "one absent leaf through two links to one folder", run: pair(async (f, h) => { symlinkSync(f, join(h, "one")); symlinkSync(f, join(h, "two")); return { first: join(h, "one", "new.txt"), second: join(h, "two", "new.txt") }; }) },
      { expected: "unknown", title: "two absent names through two links to one folder — the disk may read two names as one", run: pair(async (f, h) => { symlinkSync(f, join(h, "one")); symlinkSync(f, join(h, "two")); return { first: join(h, "one", "new.txt"), second: join(h, "two", "newer.txt") }; }) },
      // ── a write that reaches nothing ──
      { expected: "unknown", title: "a missing folder before a name (`missing/..`) and the name in the folder", run: pair(async (f) => ({ first: `${f}/missing/../new.txt`, second: absent(f) })) },
      { expected: "unknown", title: "a missing folder before a name — against itself", run: pair(async (f) => ({ first: `${f}/missing/../new.txt`, second: `${f}/missing/../new.txt` })) },
      { expected: "unknown", title: "a slash after an absent name, and the name", run: pair(async (f) => ({ first: `${f}/new.txt/`, second: absent(f) })) },
      { expected: "unknown", title: "a slash after an absent name — against itself", run: pair(async (f) => ({ first: `${f}/new.txt/`, second: `${f}/new.txt/` })) },
      { expected: "unknown", title: "an empty name and a file", run: pair(async (f) => ({ first: "", second: fileIn(f) })) },
      { expected: "unknown", title: "a file and an empty name", run: pair(async (f) => ({ first: fileIn(f), second: "" })) },
      { expected: "unknown", title: "two empty names", run: pair(async () => ({ first: "", second: "" })) },
      { expected: "unknown", title: "a file where a folder is needed, and the file", run: pair(async (f) => ({ first: `${fileIn(f)}/x`, second: join(f, "note.txt") })) },
      { expected: "unknown", title: "a file where a folder is needed — against itself", run: pair(async (f) => ({ first: `${fileIn(f)}/x`, second: `${fileIn(f)}/x` })) },
      { expected: "unknown", title: "a slash after a file, and the file", run: pair(async (f) => ({ first: `${fileIn(f)}/`, second: join(f, "note.txt") })) },
      { expected: "unknown", title: "a link to itself, and a file", run: pair(async (f) => { const loop = join(f, "loop"); symlinkSync(loop, loop); return { first: loop, second: fileIn(f) }; }) },
      { expected: "unknown", title: "a name in a folder nobody may read, and a file", run: async (f) => {
        const locked = join(f, "locked");
        mkdirSync(locked);
        chmodSync(locked, 0o000);
        try {
          // The row proves its own premise — the name in the folder cannot be read — while the folder is locked.
          expect(() => statSync(join(locked, "x"))).toThrow();
          return two(await newEditor(), join(locked, "x"), fileIn(f));
        } finally {
          chmodSync(locked, 0o700);
        }
      } },
    ];

    for (const row of cases) {
      test(`${row.expected}: ${row.title}`, async () => {
        const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
        const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
        expect(await row.run(folder, holder)).toBe(row.expected);
      });
    }

    // ── a fact that changed while it was read ──
    for (const [title, shape] of [
      ["a folder read as missing and found there by the walk", async (f: string): Promise<string> => { mkdirSync(join(f, "d")); return join(f, "d"); }],
      ["a link to `.`, read as missing, whose walk comes to its end", async (f: string): Promise<string> => { symlinkSync(".", join(f, "link")); return join(f, "link"); }],
      ["a link to `..`, read as missing, whose walk comes to its end", async (f: string): Promise<string> => { mkdirSync(join(f, "child")); symlinkSync("..", join(f, "child", "link")); return join(f, "child", "link"); }],
      ["a link to the root, read as missing, whose walk comes to its end", async (f: string, h: string): Promise<string> => { symlinkSync("/", join(h, "rootlink")); return join(h, "rootlink"); }],
    ] as const) {
      test(`unknown: ${title}`, async () => {
        const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
        const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
        const path = await shape(folder, holder);
        const ed = await newEditor();
        await firstReadMissing(path, async (missed) => {
          expect(two(ed, path, join(folder, "note.txt"))).toBe("unknown");
          expect(missed()).toBe(true);
        });
      });
    }

    test("unknown: one file read as missing on one side and as there on the other — the fact changed while it was read", async () => {
      const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
      writeFileSync(join(folder, "note.txt"), "old");
      // Under the name the system gives the folder: the walk builds its names from it.
      const file = `${real(folder)}/note.txt`;
      const ed = await newEditor();
      // The first read of the path says "not there"; the second says "there"; and the walk
      // that follows the first read finds no file of that name. Two reads, two facts.
      const stat = nodeFs.statSync;
      const lstat = nodeFs.lstatSync;
      let firstRead = true;
      const statSpy = spyOn(nodeFs, "statSync").mockImplementation(((path: unknown, ...rest: unknown[]) => {
        if (firstRead && String(path) === file) {
          firstRead = false;
          throw Object.assign(new Error("not there yet"), { code: "ENOENT" });
        }
        return (stat as (p: unknown, ...r: unknown[]) => unknown)(path, ...rest);
      }) as unknown as typeof nodeFs.statSync);
      const lstatSpy = spyOn(nodeFs, "lstatSync").mockImplementation(((path: unknown, ...rest: unknown[]) => {
        if (String(path) === file) throw Object.assign(new Error("not there yet"), { code: "ENOENT" });
        return (lstat as (p: unknown, ...r: unknown[]) => unknown)(path, ...rest);
      }) as unknown as typeof nodeFs.lstatSync);
      try {
        expect(two(ed, file, file)).toBe("unknown");
        expect(firstRead).toBe(false);
      } finally {
        statSpy.mockRestore();
        lstatSpy.mockRestore();
      }
    });

    // ── facts the disk here cannot give, given by stubs ──
    test("same: two spellings of one folder are one folder — a folder is compared by what it is, not by how it is spelled", async () => {
      const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
      const holder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-holder-")));
      await readingAs({ [`${real(holder)}/alias`]: folder }, async () => {
        const ed = await newEditor();
        expect(two(ed, join(folder, "new.txt"), join(holder, "alias", "new.txt"))).toBe("same");
      });
    });

    test("different: two folders that exist under names differing only by case are two — by what they are", async () => {
      const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
      const other = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-other-")));
      const base = real(folder);
      await readingAs({ [`${base}/A`]: other, [`${base}/a`]: folder }, async () => {
        const ed = await newEditor();
        expect(two(ed, join(folder, "A", "new.txt"), join(folder, "a", "new.txt"))).toBe("different");
      });
    });

    // ── each path is read once ──
    test("each path is read once — a second read that fails cannot escape", async () => {
      const { ed, file, folder } = await opened("old");
      const hard = join(folder, "hard.txt");
      linkSync(file, hard);
      const real = nodeFs.statSync;
      const reads: string[] = [];
      const spy = spyOn(nodeFs, "statSync").mockImplementation(((path: unknown, ...rest: unknown[]) => {
        reads.push(String(path));
        if (reads.filter((read) => read === String(path)).length > 1) throw Object.assign(new Error("gone between two reads"), { code: "ENOENT" });
        return (real as (p: unknown, ...more: unknown[]) => unknown)(path, ...rest);
      }) as unknown as typeof nodeFs.statSync);
      try {
        expect(relation(ed, hard, file)).toBe("same");
        expect(reads).toEqual([hard, file]);
      } finally {
        spy.mockRestore();
      }
    });

    // ── the asynchronous evaluation ──
    for (const [title, shape, expected] of [
      ["a hard link and the file", async (f: string): Promise<[string, string]> => { const file = join(f, "note.txt"); writeFileSync(file, "old"); const hard = join(f, "hard.txt"); linkSync(file, hard); return [hard, file]; }, "same"],
      ["an absent leaf and itself spelled with a `.` folder", async (f: string): Promise<[string, string]> => [join(f, "new.txt"), `${f}/./new.txt`], "same"],
      ["a slash after a file, and the file", async (f: string): Promise<[string, string]> => [`${f}/note.txt/`, join(f, "note.txt")], "unknown"],
      ["two absent names in one folder", async (f: string): Promise<[string, string]> => [join(f, "new.txt"), join(f, "newer.txt")], "unknown"],
    ] as const) {
      test(`in the asynchronous evaluation too — ${title}: ${expected}`, async () => {
        const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
        const [first, second] = await shape(folder);
        const ed = await newEditor();
        const answer = (await runInScope({ origin: "command", owner: "file-target-relation-row" }, () =>
          ed.executeCommandAsync(`(file-target-relation ${JSON.stringify(first)} ${JSON.stringify(second)})`))) as
          | { _tag: "Right"; right: { type: string; value?: unknown } }
          | { _tag: "Left" }
          | undefined;
        // The answer is a value, never a rejection.
        expect(answer?._tag).toBe("Right");
        expect(answer && answer._tag === "Right" ? answer.right.value : undefined).toBe(expected);
      });
    }

    test("in the asynchronous evaluation too — a link to itself and a file: unknown (a value, not a rejection)", async () => {
      const folder = privateFolder(mkdtempSync(join(tmpdir(), "tmax-388-")));
      const file = join(folder, "note.txt");
      writeFileSync(file, "old");
      const loop = join(folder, "loop");
      symlinkSync(loop, loop);
      const ed = await newEditor();
      const answer = (await runInScope({ origin: "command", owner: "file-target-relation-row" }, () =>
        ed.executeCommandAsync(`(file-target-relation ${JSON.stringify(loop)} ${JSON.stringify(file)})`))) as
        | { _tag: "Right"; right: { type: string; value?: unknown } }
        | { _tag: "Left" }
        | undefined;
      expect(answer?._tag).toBe("Right");
      expect(answer && answer._tag === "Right" ? answer.right.value : undefined).toBe("unknown");
    });
  });
});
