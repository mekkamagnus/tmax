import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, chmodSync, symlinkSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #273: file-backed bookmarks — CRUD via the async-prompt accept
 * handlers, persistence (TAB records; field-class load validation),
 * realpath-graded path storage, jump clamps, the bmenu list.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tl(editor: Editor, form: string): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = executeTlisp(editor, form) as any;
  // eslint-disable-next-line/no-explicit-any
  const render = (v: any): string => {
    if (Array.isArray(v)) return `(${v.map(render).join(" ")})`;
    if (v && v.type === "list") return render(v.value);
    if (v && v.type === "string") return String(v.value);
    if (v && (v.type === "number" || v.type === "boolean")) return String(v.value);
    if (v && v.type === "nil") return "nil";
    return String(v);
  };
  return render(r);
}

describe("#273: bookmarks", () => {
  let home: string;
  let prevHome: string | undefined;
  let vault: string;
  let prevCwd: string;
  let editor: Editor;

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "bm-home-"));
    vault = mkdtempSync(join(tmpdir(), "bm-vault-"));
    prevHome = process.env.HOME;
    prevCwd = process.cwd();
    process.env.HOME = home;
    process.chdir(vault);
    mkdirSync(join(home, ".config", "tmax"), { recursive: true });
    writeFileSync(join(vault, "target.txt"), "line1\nline2\nline3\n", "utf8");
    editor = await createStartedEditor("hello world");
    executeTlisp(editor, '(find-file-open "target.txt")');
    executeTlisp(editor, "(cursor-move 1 2)");
  }, 30_000);
  afterEach(() => {
    if (prevHome !== undefined) process.env.HOME = prevHome;
    process.chdir(prevCwd);
    rmSync(home, { recursive: true, force: true });
    rmSync(vault, { recursive: true, force: true });
  }, 30_000);

  const bmPath = (): string => join(home, ".config", "tmax", "bookmarks");

  test("set: default name (empty input), collision overwrite, persisted TAB record", () => {
    executeTlisp(editor, '(bookmark-set-accept "")');
    // Default = buffer base name.
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("target.txt");
    // The record: file (absolute), line 2, col 3 (1-based).
    expect(tl(editor, "(nth 2 (nth 0 (bookmark-records)))")).toBe("2");
    expect(tl(editor, "(nth 3 (nth 0 (bookmark-records)))")).toBe("3");
    const saved = readFileSync(bmPath(), "utf8");
    expect(saved).toMatch(/^target\.txt\t\S+target\.txt\t2\t3\n$/);
    // Collision → overwrite with a status note.
    executeTlisp(editor, "(cursor-move 0 0)");
    executeTlisp(editor, '(bookmark-set-accept "target.txt")');
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    expect(tl(editor, "(nth 2 (nth 0 (bookmark-records)))")).toBe("1");
    expect(tl(editor, "(editor-status)")).toBe("bookmark updated: target.txt");
  }, 30_000);

  test("set: non-file buffer refused; TAB/NEWLINE names refused (no record)", () => {
    executeTlisp(editor, '(switch-to-buffer "*scratch*")');
    executeTlisp(editor, '(bookmark-set-accept "scratch")');
    expect(tl(editor, "(editor-status)")).toBe("no file — bookmarks are file-backed");
    expect(tl(editor, "(length (bookmark-records))")).toBe("0");
    executeTlisp(editor, '(switch-to-buffer "target.txt")');
    executeTlisp(editor, '(bookmark-set-accept "bad\tname")');
    expect(tl(editor, "(editor-status)")).toContain("TAB/NEWLINE");
    expect(tl(editor, "(length (bookmark-records))")).toBe("0");
  }, 30_000);

  test("jump: opens at line/col; line clamp with status; col clamp silent", () => {
    executeTlisp(editor, '(bookmark-set-accept "spot")');
    executeTlisp(editor, '(switch-to-buffer "test")');
    executeTlisp(editor, '(bookmark-jump-accept "spot")');
    expect(tl(editor, "(buffer-current)")).toContain("target.txt");
    expect(tl(editor, "(cursor-line)")).toBe("1");
    expect(tl(editor, "(cursor-column)")).toBe("2");
    // Line beyond EOF → last line + status.
    writeFileSync(bmPath(), "spot\t" + join(vault, "target.txt") + "\t99\t1\n", "utf8");
    executeTlisp(editor, "(bookmark-load-file)");
    executeTlisp(editor, "(bookmark-jump-accept \"spot\")");
    expect(tl(editor, "(cursor-line)")).toBe("2");
    expect(tl(editor, "(editor-status)")).toBe("file shorter — landed at line 3");
    // Column beyond line length → clamped silent.
    writeFileSync(bmPath(), "spot\t" + join(vault, "target.txt") + "\t1\t99\n", "utf8");
    executeTlisp(editor, "(bookmark-load-file)");
    executeTlisp(editor, "(bookmark-jump-accept \"spot\")");
    expect(tl(editor, "(cursor-column)")).toBe("5");
    // Missing target: status, bookmark retained.
    writeFileSync(bmPath(), "gone\t" + join(vault, "nope.txt") + "\t1\t1\n", "utf8");
    executeTlisp(editor, "(bookmark-load-file)");
    executeTlisp(editor, "(bookmark-jump-accept \"gone\")");
    expect(tl(editor, "(editor-status)")).toContain("bookmark target missing");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
  }, 30_000);

  test("delete/rename: empty cancels; rename collision → status; TAB rename leaves the old name", () => {
    executeTlisp(editor, '(bookmark-set-accept "one")');
    executeTlisp(editor, '(bookmark-set-accept "two")');
    // Delete is CONFIRMED: the name prompt opens the y/n — nothing is
    // deleted until an explicit y.
    executeTlisp(editor, '(bookmark-delete-accept "one")');
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
    // A bare Enter (empty) lands on n → cancel.
    executeTlisp(editor, '(bookmark-delete-yes "")');
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
    executeTlisp(editor, '(bookmark-delete-accept "one")');
    executeTlisp(editor, '(bookmark-delete-yes "y")');
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("two");
    // Empty delete = cancel (nothing removed, no confirm opened).
    executeTlisp(editor, '(bookmark-delete-accept "")');
    expect(tl(editor, "(editor-status)")).toBe("bookmark delete cancelled");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    // Rename happy path.
    executeTlisp(editor, '(bookmark-rename-accept "two")');
    executeTlisp(editor, '(bookmark-rename-commit "deux")');
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("deux");
    // Rename to an EXISTING name → refused with status.
    executeTlisp(editor, '(bookmark-set-accept "three")');
    executeTlisp(editor, '(bookmark-rename-accept "deux")');
    executeTlisp(editor, '(bookmark-rename-commit "three")');
    expect(tl(editor, "(editor-status)")).toContain("already exists");
    // TAB in the new name → refused, OLD NAME KEPT.
    executeTlisp(editor, '(bookmark-rename-accept "deux")');
    executeTlisp(editor, '(bookmark-rename-commit "x\ty")');
    expect(tl(editor, "(editor-status)")).toContain("refused; old name kept");
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("deux");
  }, 30_000);

  test("load validation: field classes — only exact 4-TAB positive-integer records load", () => {
    const abs = join(vault, "target.txt");
    writeFileSync(
      bmPath(),
      [
        `ok1\t${abs}\t1\t1`, // valid
        `bad-fields\ta\tb`, // 3 fields
        `bad-line\t${abs}\tzero\t1`, // non-numeric line
        `bad-col\t${abs}\t1\t0`, // zero col
        `bad-neg\t${abs}\t-2\t1`, // negative
        `bad-empty\t\t1\t1`, // empty name field
      ].join("\n") + "\n",
      "utf8",
    );
    executeTlisp(editor, "(bookmark-load-file)");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("ok1");
  }, 30_000);

  test("bmenu list: renders rows; RET jumps via the row record", () => {
    executeTlisp(editor, '(bookmark-set-accept "alpha")');
    executeTlisp(editor, '(bookmark-bmenu-list)');
    expect(tl(editor, "(buffer-current)")).toBe("*Bookmark List*");
    expect(tl(editor, "(buffer-text)")).toContain("alpha");
    expect(tl(editor, "(buffer-text)")).toContain("target.txt");
    // Row 0 → alpha's record; RET jumps.
    executeTlisp(editor, "(cursor-move 0 0)");
    executeTlisp(editor, "(bookmark-bmenu-jump)");
    expect(tl(editor, "(buffer-current)")).toContain("target.txt");
  }, 30_000);

  test("realpath ENOENT → the ABSOLUTE LEXICAL path against cwd; other realpath failures → refused", () => {
    // The buffer visits a file in a NOT-YET-EXISTING directory: realpath
    // fails with ENOENT → the lexical absolute path, resolved against
    // the editor's cwd (never HOME, never left relative).
    executeTlisp(editor, '(switch-to-buffer "test")');
    executeTlisp(editor, '(set-buffer-filename "newdir/draft.txt")');
    executeTlisp(editor, '(bookmark-set-accept "draft")');
    const stored = tl(editor, "(nth 1 (nth 0 (bookmark-records)))");
    // The record is exactly <the EDITOR's cwd>/newdir/draft.txt — ABSOLUTE
    // and rooted at the cwd (never HOME, never left relative). The cwd is
    // read from the editor itself, so symlink forms (/var vs /private/var)
    // cannot skew the comparison.
    const cwd = tl(editor, "(editor-working-directory)");
    expect(stored).toBe(`${cwd}/newdir/draft.txt`);
    expect(stored.startsWith("/")).toBe(true);

    // A DANGLING symlink is also ENOENT → still a well-defined lexical
    // target (the spec's missing-target case), stored lexically.
    symlinkSync(join(vault, "does-not-exist"), join(vault, "dangling"));
    executeTlisp(editor, '(set-buffer-filename "dangling")');
    executeTlisp(editor, '(bookmark-set-accept "dan")');
    expect(tl(editor, "(nth 1 (nth 1 (bookmark-records)))")).toBe(`${cwd}/dangling`);

    // Any OTHER realpath failure (EACCES, ELOOP…) is AMBIGUOUS → the set
    // is REFUSED with a status naming the code and NO record is written.
    symlinkSync(join(vault, "loop-b"), join(vault, "loop-a"));
    symlinkSync(join(vault, "loop-a"), join(vault, "loop-b"));
    executeTlisp(editor, '(set-buffer-filename "loop-a")');
    const before = tl(editor, "(length (bookmark-records))");
    executeTlisp(editor, '(bookmark-set-accept "ambig")');
    expect(tl(editor, "(editor-status)")).toContain("bookmark refused");
    expect(tl(editor, "(editor-status)")).toContain("ELOOP");
    expect(tl(editor, "(length (bookmark-records))")).toBe(before);
  }, 30_000);

  test("write failure → status + *Messages* name it; the in-memory change is kept and the next mutation retries", () => {
    // Force an HONEST write failure: the persistence path is itself a
    // DIRECTORY (EISDIR) — robust where mode bits are not enforced.
    mkdirSync(bmPath(), { recursive: true });
    executeTlisp(editor, '(bookmark-set-accept "unsaved")');
    expect(tl(editor, "(editor-status)")).toContain("bookmark save FAILED");
    // In-memory state keeps the change.
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("unsaved");
    // *Messages* carries it too. Snapshot the current buffer and restore
    // it after the read (a set from *Messages* would be rightly refused
    // as non-file — the retry must run from the FILE buffer).
    const fileBuffer = tl(editor, "(buffer-current)");
    const messages = executeTlisp(
      editor,
      '(progn (switch-to-buffer "*Messages*") (buffer-text))',
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(String((messages as any)?.value ?? messages)).toContain("bookmark save FAILED");
    executeTlisp(editor, `(switch-to-buffer "${fileBuffer}")`);
    // The next mutation retries and lands once the obstacle is gone.
    rmSync(bmPath(), { recursive: true, force: true });
    executeTlisp(editor, '(bookmark-set-accept "second")');
    const saved = readFileSync(bmPath(), "utf8");
    expect(saved).toContain("unsaved");
    expect(saved).toContain("second");
    // A healthy save reports its own success (the failure is not sticky).
    expect(tl(editor, "(editor-status)")).toBe("bookmark set: second");
  }, 30_000);
});

describe("#273: bmenu + live-prompt legs", () => {
  let home: string;
  let prevHome: string | undefined;
  let vault: string;
  let prevCwd: string;
  let editor: Editor;
  const bmPath = (): string => join(home, ".config", "tmax", "bookmarks");

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "bm2-home-"));
    vault = mkdtempSync(join(tmpdir(), "bm2-vault-"));
    prevHome = process.env.HOME;
    prevCwd = process.cwd();
    process.env.HOME = home;
    process.chdir(vault);
    mkdirSync(join(home, ".config", "tmax"), { recursive: true });
    writeFileSync(join(vault, "a.txt"), "aaa\n", "utf8");
    writeFileSync(join(vault, "b.txt"), "bbb\n", "utf8");
    editor = await createStartedEditor("hello world");
    for (const f of ["a.txt", "b.txt"]) {
      executeTlisp(editor, `(find-file-open "${f}")`);
      executeTlisp(editor, `(bookmark-set-accept "${f}")`);
    }
  }, 30_000);
  afterEach(() => {
    if (prevHome !== undefined) process.env.HOME = prevHome;
    process.chdir(prevCwd);
    rmSync(home, { recursive: true, force: true });
    rmSync(vault, { recursive: true, force: true });
  }, 30_000);

  test("bmenu d deletes the row's bookmark and refreshes; the list shrinks", () => {
    executeTlisp(editor, "(bookmark-bmenu-list)");
    expect(tl(editor, "(buffer-text)")).toContain("b.txt");
    executeTlisp(editor, "(cursor-move 1 0)"); // row 1 = b.txt
    executeTlisp(editor, "(bookmark-bmenu-delete)");
    // The confirm is ASYNC: nothing is deleted until it is answered…
    expect(tl(editor, "(editor-mode)")).toBe("mx");
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
    // …answering n cancels (a bare Enter lands on n — nothing deleted)…
    executeTlisp(editor, '(bookmark-delete-yes "n")');
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
    // …and answering y deletes + refreshes.
    executeTlisp(editor, "(cursor-move 1 0)");
    executeTlisp(editor, "(bookmark-bmenu-delete)");
    executeTlisp(editor, '(bookmark-delete-yes "y")');
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    expect(tl(editor, "(buffer-current)")).toBe("*Bookmark List*");
    expect(tl(editor, "(buffer-text)")).not.toContain("b.txt");
    expect(tl(editor, "(buffer-text)")).toContain("a.txt");
    // Persisted too.
    expect(readFileSync(bmPath(), "utf8")).not.toContain("b.txt");
  }, 30_000);

  test("bmenu r renames the row's bookmark (old name gone, new name persisted)", () => {
    executeTlisp(editor, "(bookmark-bmenu-list)");
    executeTlisp(editor, "(cursor-move 0 0)"); // row 0 = a.txt
    executeTlisp(editor, "(bookmark-bmenu-rename)");
    // The first prompt was answered by name; the second by the commit.
    executeTlisp(editor, '(bookmark-rename-commit "alpha")');
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
    expect(tl(editor, "(buffer-text)")).toContain("alpha");
    expect(readFileSync(bmPath(), "utf8")).toContain("alpha\t");
    // The OLD name is gone as a RECORD KEY (the path still ends in a.txt).
    expect(readFileSync(bmPath(), "utf8").split("\n").some((l) => l.startsWith("a.txt\t"))).toBe(false);
  }, 30_000);

  test("SPC b m opens the async prompt; C-g cancels with NO state change", async () => {
    const before = tl(editor, "(length (bookmark-records))");
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("m");
    // The async completing-read path: mode flips to the prompt (mx).
    expect(tl(editor, "(editor-mode)")).toBe("mx");
    await editor.handleKey("C-g");
    expect(tl(editor, "(editor-mode)")).toBe("normal");
    expect(tl(editor, "(length (bookmark-records))")).toBe(before);
  }, 30_000);

  test("jump with EMPTY input cancels (no buffer switch)", () => {
    const current = tl(editor, "(buffer-current)");
    executeTlisp(editor, '(bookmark-jump-accept "")');
    expect(tl(editor, "(editor-status)")).toBe("bookmark jump cancelled");
    expect(tl(editor, "(buffer-current)")).toBe(current);
  }, 30_000);

  test("rename with EMPTY input at either prompt cancels; old name kept", () => {
    executeTlisp(editor, '(bookmark-rename-accept "")');
    expect(tl(editor, "(editor-status)")).toBe("bookmark rename cancelled");
    executeTlisp(editor, '(bookmark-rename-accept "a.txt")');
    executeTlisp(editor, '(bookmark-rename-commit "")');
    expect(tl(editor, "(editor-status)")).toBe("bookmark rename cancelled");
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("a.txt");
  }, 30_000);

  test("the accept handlers RETURN the resulting status (e2e/playbook contract)", () => {
    // A refactor once made these return the save verdict (t/nil) instead —
    // both tmax-use legs read the returned status and went red.
    expect(tl(editor, '(bookmark-set-accept "retval")')).toBe("bookmark set: retval");
    executeTlisp(editor, '(bookmark-delete-accept "retval")');
    expect(tl(editor, '(bookmark-delete-yes "y")')).toBe("bookmark deleted: retval");
    // A failed save returns the FAILURE status, not nil.
    const bm = bmPath();
    rmSync(bm, { force: true });
    mkdirSync(bm, { recursive: true });
    expect(tl(editor, '(bookmark-set-accept "nosave")')).toContain("bookmark save FAILED");
    rmSync(bm, { recursive: true, force: true });
  }, 30_000);
});

describe("#273: the y/n confirm is safe by construction", () => {
  test("the yes/no table lists n FIRST — a bare Enter (empty input) cancels", async () => {
    const editor = await createStartedEditor("x");
    executeTlisp(editor, '(require-module editor/commands/bookmarks)');
    // The table's candidate order is the contract: n precedes y.
    const table = tl(editor, '(mapcar (lambda (c) (hashmap-get c "value")) (bookmark-yes-no-table "" "candidates"))');
    expect(table).toBe("(n y)");
  }, 30_000);

  test("SPC b d → the confirm prompt opens; an EMPTY answer cancels; nothing is deleted", async () => {
    const home = mkdtempSync(join(tmpdir(), "bm3-home-"));
    const vault = mkdtempSync(join(tmpdir(), "bm3-vault-"));
    const prevHome = process.env.HOME;
    const prevCwd = process.cwd();
    process.env.HOME = home;
    process.chdir(vault);
    try {
      mkdirSync(join(home, ".config", "tmax"), { recursive: true });
      writeFileSync(join(vault, "t.txt"), "t\n", "utf8");
      const editor = await createStartedEditor("hello world");
      executeTlisp(editor, '(find-file-open "t.txt")');
      executeTlisp(editor, '(bookmark-set-accept "keepme")');
      // The interactive delete prompts over names (async).
      executeTlisp(editor, "(bookmark-delete)");
      expect(tl(editor, "(editor-mode)")).toBe("mx");
      // Answer the name prompt → the y/n confirm opens; the bookmark is
      // STILL THERE (nothing deleted before the explicit y).
      executeTlisp(editor, '(bookmark-delete-accept "keepme")');
      expect(tl(editor, "(length (bookmark-records))")).toBe("1");
      // An EMPTY answer lands on n → cancel; the bookmark survives.
      executeTlisp(editor, '(bookmark-delete-yes "")');
      expect(tl(editor, "(length (bookmark-records))")).toBe("1");
      expect(tl(editor, "(editor-status)")).toBe("bookmark delete cancelled");
      executeTlisp(editor, '(editor-set-mode "normal")');
    } finally {
      if (prevHome !== undefined) process.env.HOME = prevHome;
      process.chdir(prevCwd);
      rmSync(home, { recursive: true, force: true });
      rmSync(vault, { recursive: true, force: true });
    }
  }, 30_000);
});

describe("#273 gate r1: live-path tests (real keys — the handler-level tests above could not see these bugs)", () => {
  let home: string;
  let prevHome: string | undefined;
  let vault: string;
  let prevCwd: string;
  let editor: Editor;
  const fileA = (): string => join(vault, "a.txt");
  const fileB = (): string => join(vault, "b.txt");
  const bmPath = (): string => join(home, ".config", "tmax", "bookmarks");
  const type = async (text: string): Promise<void> => {
    for (const k of text) await editor.handleKey(k);
  };
  const mode = (): string => tl(editor, "(editor-mode)");
  /** Where a bookmark points: "line:col" of its record, or "gone". */
  const pointsTo = (name: string): string => {
    const r = tl(editor, `(if (bookmark-get "${name}") (bookmark-get "${name}") "gone")`);
    return r === "gone" ? "gone" : r;
  };
  /** The live prompt's label (the minibuffer view's own field). */
  const promptText = (): string =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    String((editor.getState().minibufferView as any)?.prompt ?? "");
  /** What the prompt currently holds as typed input. */
  const promptInput = (): string =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    String((editor.getState().minibufferView as any)?.input ?? "");

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "bm4-home-"));
    vault = mkdtempSync(join(tmpdir(), "bm4-vault-"));
    prevHome = process.env.HOME;
    prevCwd = process.cwd();
    process.env.HOME = home;
    process.chdir(vault);
    mkdirSync(join(home, ".config", "tmax"), { recursive: true });
    writeFileSync(fileA(), "aaa\nsecond\n", "utf8");
    writeFileSync(fileB(), "bbb\n", "utf8");
    editor = await createStartedEditor("test");
  }, 30_000);
  afterEach(() => {
    if (prevHome !== undefined) process.env.HOME = prevHome;
    process.chdir(prevCwd);
    rmSync(home, { recursive: true, force: true });
    rmSync(vault, { recursive: true, force: true });
  }, 30_000);

  /** Delete NAME the way a user would from another buffer: the y/n
   *  confirm answered through real keys, so no prompt is left open. */
  const deleteElsewhere = async (name: string): Promise<void> => {
    executeTlisp(editor, `(bookmark-delete-confirm "${name}")`);
    await type("y");
    await editor.handleKey("Enter");
    expect(mode()).toBe("normal");
  };
  const openA = (line = 0, col = 0): void => {
    executeTlisp(editor, `(find-file-open "${fileA()}")`);
    executeTlisp(editor, `(cursor-move ${line} ${col})`);
  };

  test("Enter in *Bookmark List* jumps (the binding was spelled RET, which the editor never produces)", async () => {
    openA(1);
    executeTlisp(editor, '(bookmark-set-accept "one")');
    executeTlisp(editor, '(switch-to-buffer "test")');
    executeTlisp(editor, "(bookmark-bmenu-list)");
    for (const enter of ["Enter", "\r", "\n"]) {
      expect(tl(editor, "(buffer-current)")).toBe("*Bookmark List*");
      await editor.handleKey(enter);
      expect(tl(editor, "(buffer-current)")).toContain("a.txt");
      expect(tl(editor, "(cursor-line)")).toBe("1");
      executeTlisp(editor, '(switch-to-buffer "test")');
      executeTlisp(editor, "(bookmark-bmenu-list)");
    }
    expect(tl(editor, "(editor-status)")).not.toContain("Unbound key");
  }, 30_000);

  test("d and r in the list run the list's commands (not normal-mode d/r) and delete nothing before the y", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "one")');
    executeTlisp(editor, "(bookmark-bmenu-list)");
    await editor.handleKey("d");
    // The y/n confirm opened — for the displayed row's bookmark.
    expect(mode()).toBe("mx");
    expect(promptText()).toContain("Delete bookmark 'one'?");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    await editor.handleKey("Escape");
    expect(mode()).toBe("normal");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    await editor.handleKey("r");
    expect(mode()).toBe("mx");
    expect(promptText()).toContain("Rename 'one' to");
    await editor.handleKey("Escape");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
  }, 30_000);

  test("SET: a bare Enter on the pre-filled default never repoints a DIFFERENT bookmark (data loss)", async () => {
    // Only "a.txt2" exists. The default name for a.txt is "a.txt".
    openA();
    executeTlisp(editor, '(bookmark-set-accept "a.txt2")');
    const before = pointsTo("a.txt2");
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("m");
    expect(mode()).toBe("mx");
    expect(promptInput()).toBe("a.txt"); // the default name is pre-filled
    // Bare Enter on the pre-filled default "a.txt".
    await editor.handleKey("Enter");
    expect(mode()).toBe("normal");
    // BEFORE THE FIX this read "bookmark updated: a.txt2" and a.txt2 was
    // repointed at a.txt — nothing was created for a.txt.
    expect(tl(editor, "(editor-status)")).toBe("bookmark set: a.txt");
    expect(pointsTo("a.txt2")).toBe(before);
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
  }, 30_000);

  test("SET: clearing the prompt and pressing Enter accepts the DEFAULT name; other bookmarks untouched", async () => {
    openA(1);
    executeTlisp(editor, '(bookmark-set-accept "spot")');
    const spotBefore = pointsTo("spot");
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("m");
    for (let i = 0; i < "a.txt".length; i += 1) await editor.handleKey("Backspace");
    await editor.handleKey("Enter");
    // BEFORE THE FIX a candidate was preselected: "bookmark updated: spot"
    // and spot was repointed to the current buffer/point.
    expect(tl(editor, "(editor-status)")).toBe("bookmark set: a.txt");
    expect(pointsTo("spot")).toBe(spotBefore);
  }, 30_000);

  test("SET: typing a strict PREFIX of an existing name creates a new bookmark, it does not overwrite", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "notes")');
    const notesBefore = pointsTo("notes");
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("m");
    for (let i = 0; i < "a.txt".length; i += 1) await editor.handleKey("Backspace");
    await type("note");
    await editor.handleKey("Enter");
    // BEFORE THE FIX: "bookmark updated: notes" (the selected candidate won).
    expect(tl(editor, "(editor-status)")).toBe("bookmark set: note");
    expect(pointsTo("notes")).toBe(notesBefore);
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
  }, 30_000);

  test("SET: typing an existing name EXACTLY is the one case that overwrites (point updates)", async () => {
    openA(1);
    executeTlisp(editor, '(bookmark-set-accept "one")');
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("m");
    for (let i = 0; i < "a.txt".length; i += 1) await editor.handleKey("Backspace");
    await type("one");
    await editor.handleKey("Enter");
    expect(tl(editor, "(editor-status)")).toBe("bookmark updated: one");
    expect(tl(editor, "(nth 2 (bookmark-get \"one\"))")).toBe("2");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
  }, 30_000);

  test("RENAME by keys: a prefix of another name is accepted; an exact collision → status + the prompt reopens", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "notes")');
    executeTlisp(editor, "(cursor-move 1 0)");
    executeTlisp(editor, '(bookmark-set-accept "old")');
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("r");
    await type("old");
    await editor.handleKey("Enter");
    expect(promptText()).toContain("Rename 'old' to");
    // A strict prefix of "notes" is a fresh name (BEFORE: "already exists").
    await type("note");
    await editor.handleKey("Enter");
    expect(tl(editor, "(editor-status)")).toContain("bookmark renamed: old → note");
    expect(pointsTo("notes") === "gone").toBe(false);
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
  }, 30_000);

  test("RENAME collision from the list → status names it and the prompt REOPENS with the reason", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "first")');
    executeTlisp(editor, "(cursor-move 1 0)");
    executeTlisp(editor, '(bookmark-set-accept "second")');
    executeTlisp(editor, "(bookmark-bmenu-list)");
    await editor.handleKey("r"); // row 0 = first
    await type("second");
    await editor.handleKey("Enter");
    // Collision: refused, the user is asked again (no need to press r anew).
    expect(tl(editor, "(editor-status)")).toBe("bookmark already exists: second");
    expect(mode()).toBe("mx");
    expect(promptText()).toContain("second already exists");
    await type("renamed");
    await editor.handleKey("Enter");
    expect(tl(editor, "(editor-status)")).toContain("bookmark renamed: first → renamed");
    expect(tl(editor, "(length (bookmark-records))")).toBe("2");
    // The renamed bookmark kept its list position (row 0) and so did the cursor.
    expect(tl(editor, "(buffer-current)")).toBe("*Bookmark List*");
    expect(tl(editor, "(cursor-line)")).toBe("0");
    expect(tl(editor, "(buffer-line 0)")).toContain("renamed\t");
  }, 30_000);

  test("STALE LIST: list actions target the row AS DISPLAYED, never a record that shifted underneath", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "bmark")');
    executeTlisp(editor, "(cursor-move 1 0)");
    executeTlisp(editor, '(bookmark-set-accept "a.txt")');
    executeTlisp(editor, "(bookmark-bmenu-list)");
    expect(tl(editor, "(buffer-line 1)")).toContain("a.txt\t");
    executeTlisp(editor, '(switch-to-buffer "test")');
    // While the list is open, "bmark" is deleted from elsewhere: in the LIVE
    // set, index 1 is now nothing; in the DISPLAYED list row 1 is still "a.txt".
    await deleteElsewhere("bmark");
    executeTlisp(editor, '(switch-to-buffer "*Bookmark List*")');
    executeTlisp(editor, "(cursor-move 1 0)");
    await editor.handleKey("d");
    // The confirm names the DISPLAYED row's bookmark.
    expect(promptText()).toContain("Delete bookmark 'a.txt'?");
    await editor.handleKey("y");
    await editor.handleKey("Enter");
    expect(tl(editor, "(editor-status)")).toBe("bookmark deleted: a.txt");
  }, 30_000);

  test("STALE LIST: a row whose bookmark is already gone only refreshes — nothing else is targeted", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "gone")');
    executeTlisp(editor, "(cursor-move 1 0)");
    executeTlisp(editor, '(bookmark-set-accept "kept")');
    executeTlisp(editor, "(bookmark-bmenu-list)");
    executeTlisp(editor, '(switch-to-buffer "test")');
    await deleteElsewhere("gone");
    executeTlisp(editor, '(switch-to-buffer "*Bookmark List*")');
    executeTlisp(editor, "(cursor-move 0 0)"); // row 0 displays "gone"
    await editor.handleKey("d");
    expect(mode()).toBe("normal"); // no confirm was opened
    expect(tl(editor, "(editor-status)")).toContain("no longer exists");
    expect(pointsTo("kept") === "gone").toBe(false);
    expect(tl(editor, "(buffer-text)")).not.toContain("gone\t");
  }, 30_000);

  test("C-g and Escape cancel EVERY prompt with no state change", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "one")');
    const snapshot = tl(editor, "(bookmark-records)");
    const chords: [string[], string][] = [
      [[" ", "b", "j"], "Jump to bookmark"],
      [[" ", "b", "d"], "Delete bookmark"],
      [[" ", "b", "r"], "Rename bookmark"],
      [[" ", "b", "m"], "Set bookmark"],
    ];
    for (const cancelKey of ["C-g", "Escape"]) {
      for (const [chord, prompt] of chords) {
        for (const k of chord) await editor.handleKey(k);
        expect(mode()).toBe("mx");
        expect(promptText()).toContain(prompt);
        await editor.handleKey(cancelKey);
        expect(mode()).toBe("normal");
        expect(tl(editor, "(bookmark-records)")).toBe(snapshot);
      }
    }
  }, 30_000);

  test("NEWLINE and TAB are refused in the NAME and in the PATH (no record written)", () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "bad\nname")');
    expect(tl(editor, "(editor-status)")).toContain("TAB/NEWLINE");
    executeTlisp(editor, '(bookmark-set-accept "bad\tname")');
    expect(tl(editor, "(editor-status)")).toContain("TAB/NEWLINE");
    // A path that carries a newline (legal in a filename on this filesystem).
    executeTlisp(editor, '(set-buffer-filename "bad\\npath.txt")');
    executeTlisp(editor, '(bookmark-set-accept "p")');
    expect(tl(editor, "(editor-status)")).toContain("path contains TAB/NEWLINE");
    executeTlisp(editor, '(set-buffer-filename "bad\\tpath.txt")');
    executeTlisp(editor, '(bookmark-set-accept "p")');
    expect(tl(editor, "(editor-status)")).toContain("path contains TAB/NEWLINE");
    expect(tl(editor, "(length (bookmark-records))")).toBe("0");
  }, 30_000);

  test("load: the malformed-line count reaches *Messages*", () => {
    const abs = fileA();
    writeFileSync(bmPath(), `ok\t${abs}\t1\t1\nbroken\tonly-two\nzero\t${abs}\t0\t1\n`, "utf8");
    executeTlisp(editor, "(bookmark-load-file)");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    const fileBuffer = tl(editor, "(buffer-current)");
    const messages = executeTlisp(editor, '(progn (switch-to-buffer "*Messages*") (buffer-text))');
    executeTlisp(editor, `(switch-to-buffer "${fileBuffer}")`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(String((messages as any)?.value ?? messages)).toContain("2 malformed bookmark lines skipped");
  }, 30_000);

  test("jump: a column beyond the line is clamped SILENTLY (the status is left alone)", () => {
    // "fits" lands inside the line; "wide" (column 99) is far beyond "aaa".
    writeFileSync(bmPath(), `fits\t${fileA()}\t1\t2\nwide\t${fileA()}\t1\t99\n`, "utf8");
    executeTlisp(editor, "(bookmark-load-file)");
    // Control: a jump that needs no clamp, and the status it leaves.
    executeTlisp(editor, '(bookmark-jump-accept "fits")');
    const unclampedStatus = tl(editor, "(editor-status)");
    executeTlisp(editor, '(switch-to-buffer "test")');
    executeTlisp(editor, '(bookmark-jump-accept "wide")');
    expect(tl(editor, "(cursor-line)")).toBe("0");
    expect(tl(editor, "(cursor-column)")).toBe("3"); // "aaa".length
    // SILENT: the clamping jump is indistinguishable from the unclamped one.
    expect(tl(editor, "(editor-status)")).toBe(unclampedStatus);
    expect(unclampedStatus).not.toMatch(/shorter|clamp/i);
  }, 30_000);

  test("list: an updated bookmark keeps its row; the cursor keeps its row after d", async () => {
    openA();
    executeTlisp(editor, '(bookmark-set-accept "first")');
    executeTlisp(editor, "(cursor-move 1 0)");
    executeTlisp(editor, '(bookmark-set-accept "second")');
    executeTlisp(editor, "(cursor-move 0 0)");
    executeTlisp(editor, '(bookmark-set-accept "first")'); // update
    expect(tl(editor, "(nth 0 (nth 0 (bookmark-records)))")).toBe("first");
    executeTlisp(editor, "(bookmark-bmenu-list)");
    expect(tl(editor, "(buffer-line 0)")).toContain("first\t");
    await editor.handleKey("j");
    expect(tl(editor, "(cursor-line)")).toBe("1");
    await editor.handleKey("d");
    await type("y");
    await editor.handleKey("Enter");
    expect(tl(editor, "(editor-status)")).toBe("bookmark deleted: second");
    expect(tl(editor, "(length (bookmark-records))")).toBe("1");
    // One row left: the cursor is clamped onto it.
    expect(tl(editor, "(cursor-line)")).toBe("0");
    expect(tl(editor, "(buffer-line 0)")).toContain("first\t");
  }, 30_000);

  test("list: paths under the home directory are shown abbreviated with ~", () => {
    const inHome = join(home, "notes.txt");
    writeFileSync(inHome, "x\n", "utf8");
    executeTlisp(editor, `(find-file-open "${inHome}")`);
    executeTlisp(editor, '(bookmark-set-accept "home")');
    executeTlisp(editor, "(bookmark-bmenu-list)");
    expect(tl(editor, "(buffer-line 0)")).toBe("home\t~/notes.txt\t1");
  }, 30_000);
});

describe("#273 gate r1: the remaining interactive flows, by keys", () => {
  let home: string;
  let prevHome: string | undefined;
  let vault: string;
  let prevCwd: string;
  let editor: Editor;
  const fileA = (): string => join(vault, "a.txt");
  const type = async (text: string): Promise<void> => {
    for (const k of text) await editor.handleKey(k);
  };
  const mode = (): string => tl(editor, "(editor-mode)");

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "bm5-home-"));
    vault = mkdtempSync(join(tmpdir(), "bm5-vault-"));
    prevHome = process.env.HOME;
    prevCwd = process.cwd();
    process.env.HOME = home;
    process.chdir(vault);
    mkdirSync(join(home, ".config", "tmax"), { recursive: true });
    writeFileSync(fileA(), "aaa\nsecond\n", "utf8");
    editor = await createStartedEditor("hello world");
  }, 30_000);
  afterEach(() => {
    if (prevHome !== undefined) process.env.HOME = prevHome;
    process.chdir(prevCwd);
    rmSync(home, { recursive: true, force: true });
    rmSync(vault, { recursive: true, force: true });
  }, 30_000);

  test("a BARE Enter on the delete confirm cancels — it never deletes", async () => {
    executeTlisp(editor, `(find-file-open "${fileA()}")`);
    executeTlisp(editor, '(bookmark-set-accept "keepme")');
    for (const start of ["command", "list"]) {
      if (start === "command") {
        await editor.handleKey(" ");
        await editor.handleKey("b");
        await editor.handleKey("d");
        await type("keepme");
        await editor.handleKey("Enter");
      } else {
        executeTlisp(editor, "(bookmark-bmenu-list)");
        await editor.handleKey("d");
      }
      expect(mode()).toBe("mx");
      await editor.handleKey("Enter"); // the preselected candidate is n
      expect(mode()).toBe("normal");
      expect(tl(editor, "(editor-status)")).toBe("bookmark delete cancelled");
      expect(tl(editor, "(length (bookmark-records))")).toBe("1");
      executeTlisp(editor, '(editor-set-mode "normal")');
    }
  }, 30_000);

  test("SPC b j by keys: pick a name, land on the bookmarked point", async () => {
    executeTlisp(editor, `(find-file-open "${fileA()}")`);
    executeTlisp(editor, "(cursor-move 1 2)");
    executeTlisp(editor, '(bookmark-set-accept "there")');
    executeTlisp(editor, '(switch-to-buffer "test")');
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("j");
    expect(mode()).toBe("mx");
    await type("ther");
    await editor.handleKey("Enter"); // require-match: the candidate completes the name
    expect(mode()).toBe("normal");
    expect(tl(editor, "(buffer-current)")).toContain("a.txt");
    expect(tl(editor, "(cursor-line)")).toBe("1");
    expect(tl(editor, "(cursor-column)")).toBe("2");
  }, 30_000);

  test("SPC b d by keys: name prompt → y/n → only an explicit y deletes", async () => {
    executeTlisp(editor, `(find-file-open "${fileA()}")`);
    executeTlisp(editor, '(bookmark-set-accept "one")');
    executeTlisp(editor, "(cursor-move 1 0)");
    executeTlisp(editor, '(bookmark-set-accept "two")');
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("d");
    await type("two");
    await editor.handleKey("Enter");
    expect(mode()).toBe("mx"); // the y/n confirm
    await type("y");
    await editor.handleKey("Enter");
    expect(mode()).toBe("normal");
    expect(tl(editor, "(editor-status)")).toBe("bookmark deleted: two");
    expect(tl(editor, "(mapcar (lambda (r) (nth 0 r)) (bookmark-records))")).toBe("(one)");
    expect(readFileSync(join(home, ".config", "tmax", "bookmarks"), "utf8")).not.toContain("two\t");
  }, 30_000);

  test("SPC b m in a buffer with NO file refuses up front — no prompt opens", async () => {
    // The fixture's initial buffer has no filename.
    expect(tl(editor, "(buffer-filename)")).toBe("nil");
    await editor.handleKey(" ");
    await editor.handleKey("b");
    await editor.handleKey("m");
    expect(mode()).toBe("normal");
    expect(tl(editor, "(editor-status)")).toBe("no file — bookmarks are file-backed");
  }, 30_000);
});

describe("#273 gate r2: pick prompts, end-of-file, and a list that cannot be corrupted", () => {
  let home: string;
  let prevHome: string | undefined;
  let vault: string;
  let prevCwd: string;
  let editor: Editor;
  const fileA = (): string => join(vault, "a.txt");
  const fileB = (): string => join(vault, "b.txt");
  const bmPath = (): string => join(home, ".config", "tmax", "bookmarks");
  const type = async (text: string): Promise<void> => {
    for (const k of text) await editor.handleKey(k);
  };
  const chord = async (...keys: string[]): Promise<void> => {
    for (const k of keys) await editor.handleKey(k);
  };
  const mode = (): string => tl(editor, "(editor-mode)");
  const status = (): string => tl(editor, "(editor-status)");
  const count = (): string => tl(editor, "(length (bookmark-records))");
  const names = (): string => tl(editor, "(mapcar (lambda (r) (nth 0 r)) (bookmark-records))");

  beforeEach(async () => {
    home = mkdtempSync(join(tmpdir(), "bm6-home-"));
    vault = mkdtempSync(join(tmpdir(), "bm6-vault-"));
    prevHome = process.env.HOME;
    prevCwd = process.cwd();
    process.env.HOME = home;
    process.chdir(vault);
    mkdirSync(join(home, ".config", "tmax"), { recursive: true });
    writeFileSync(fileA(), "aaa\nsecond\n", "utf8");
    writeFileSync(fileB(), "bbb\n", "utf8");
    editor = await createStartedEditor("hello world");
  }, 30_000);
  afterEach(() => {
    if (prevHome !== undefined) process.env.HOME = prevHome;
    process.chdir(prevCwd);
    rmSync(home, { recursive: true, force: true });
    rmSync(vault, { recursive: true, force: true });
  }, 30_000);

  /** Two bookmarks: name → file, both set through the real set prompt. */
  const seedTwo = async (): Promise<void> => {
    executeTlisp(editor, `(find-file-open "${fileA()}")`);
    await chord(" ", "b", "m");
    await editor.handleKey("Enter"); // default name a.txt
    executeTlisp(editor, `(find-file-open "${fileB()}")`);
    await chord(" ", "b", "m");
    await editor.handleKey("Enter"); // default name b.txt
    expect(names()).toBe("(a.txt b.txt)");
  };

  test("a BARE Enter on each pick prompt CANCELS (jump used to act on the first bookmark)", async () => {
    await seedTwo();
    executeTlisp(editor, '(switch-to-buffer "test")');
    const cases: [string[], string][] = [
      [[" ", "b", "j"], "bookmark jump cancelled"],
      [[" ", "b", "d"], "bookmark delete cancelled"],
      [[" ", "b", "r"], "bookmark rename cancelled"],
    ];
    for (const [keys, cancelled] of cases) {
      await chord(...keys);
      expect(mode(), keys.join("")).toBe("mx");
      // Nothing is typed: an empty prompt + Enter must cancel.
      await editor.handleKey("Enter");
      expect(mode(), keys.join("")).toBe("normal");
      expect(status(), keys.join("")).toBe(cancelled);
      // …and it did not act: no jump, no second prompt, nothing deleted.
      expect(tl(editor, "(buffer-current)"), keys.join("")).toBe("test");
      expect(count(), keys.join("")).toBe("2");
    }
  }, 30_000);

  test("with NO bookmarks a bare Enter still cancels each pick prompt (it used to be inert)", async () => {
    expect(count()).toBe("0");
    for (const [keys, cancelled] of [
      [[" ", "b", "j"], "bookmark jump cancelled"],
      [[" ", "b", "d"], "bookmark delete cancelled"],
      [[" ", "b", "r"], "bookmark rename cancelled"],
    ] as [string[], string][]) {
      await chord(...keys);
      expect(mode()).toBe("mx");
      await editor.handleKey("Enter");
      expect(mode(), keys.join("")).toBe("normal");
      expect(status(), keys.join("")).toBe(cancelled);
    }
  }, 30_000);

  test("typing a name that does not exist closes the prompt with 'no bookmark named'; nothing acts", async () => {
    await seedTwo();
    executeTlisp(editor, '(switch-to-buffer "test")');
    await chord(" ", "b", "j");
    await type("zzz");
    await editor.handleKey("Enter");
    expect(mode()).toBe("normal");
    expect(status()).toBe("no bookmark named: zzz");
    expect(tl(editor, "(buffer-current)")).toBe("test");
    // rename-from: an unknown name is refused without a second prompt.
    await chord(" ", "b", "r");
    await type("zzz");
    await editor.handleKey("Enter");
    expect(mode()).toBe("normal");
    expect(status()).toBe("no bookmark named: zzz");
    // delete-from: refused without the y/n confirm.
    await chord(" ", "b", "d");
    await type("zzz");
    await editor.handleKey("Enter");
    expect(mode()).toBe("normal");
    expect(status()).toBe("no bookmark named: zzz");
    expect(count()).toBe("2");
  }, 30_000);

  test("a bookmark set on the file's TRAILING row round-trips (no false 'file shorter')", async () => {
    executeTlisp(editor, `(find-file-open "${fileA()}")`);
    await editor.handleKey("G"); // the last addressable row: the trailing one
    expect(tl(editor, "(cursor-line)")).toBe("2");
    expect(tl(editor, "(buffer-line-count)")).toBe("3");
    await chord(" ", "b", "m");
    await editor.handleKey("Enter");
    expect(status()).toBe("bookmark set: a.txt");
    expect(tl(editor, "(nth 2 (bookmark-get \"a.txt\"))")).toBe("3");
    // Leave, then jump back by keys: same file, same row, and no "shorter".
    executeTlisp(editor, '(switch-to-buffer "test")');
    executeTlisp(editor, '(editor-set-mode "normal")');
    await chord(" ", "b", "j");
    await type("a.txt");
    await editor.handleKey("Enter");
    expect(tl(editor, "(buffer-current)")).toContain("a.txt");
    expect(tl(editor, "(cursor-line)")).toBe("2");
    expect(status()).not.toContain("file shorter");
    expect(readFileSync(fileA(), "utf8")).toBe("aaa\nsecond\n");
  }, 30_000);

  test("boundaries: a column exactly one past the line lands at its end silently; a 5-field record is malformed", async () => {
    // "aaa" has 3 columns: col 3 is the last character, col 4 is one past it.
    writeFileSync(bmPath(), `inside\t${fileA()}\t1\t3\npast\t${fileA()}\t1\t4\n`, "utf8");
    executeTlisp(editor, "(bookmark-load-file)");
    executeTlisp(editor, '(bookmark-jump-accept "inside")');
    const insideStatus = status();
    expect(tl(editor, "(cursor-column)")).toBe("2");
    executeTlisp(editor, '(bookmark-jump-accept "past")');
    expect(tl(editor, "(cursor-column)")).toBe("3");
    expect(status()).toBe(insideStatus);
    // A 5-field line is not a record (exactly 4 fields).
    writeFileSync(bmPath(), `five\t${fileA()}\t1\t1\textra\n`, "utf8");
    executeTlisp(editor, "(bookmark-load-file)");
    expect(count()).toBe("0");
  }, 30_000);

  test("the list is read-only in practice: the editing keys that ignore the flag change nothing", async () => {
    await seedTwo();
    executeTlisp(editor, "(bookmark-bmenu-list)");
    const text = tl(editor, "(buffer-text)");
    // BEFORE THE FIX: D wiped a row, J joined two rows, p pasted into the list.
    for (const key of ["D", "J", "p", "P", "u", "~", "c", "C", "s", "S", "R", "x", "X", ">", "<"]) {
      executeTlisp(editor, "(cursor-move 0 0)");
      await editor.handleKey(key);
      executeTlisp(editor, '(editor-set-mode "normal")');
      expect(tl(editor, "(buffer-text)"), `after ${key}`).toBe(text);
      expect(status(), `after ${key}`).toContain("read-only");
    }
  }, 30_000);

  test("an edited list never acts on a row that no longer shows its record — it is redrawn, nothing happens", async () => {
    await seedTwo();
    executeTlisp(editor, "(bookmark-bmenu-list)");
    // Tamper the way any operator that bypasses the flag would: cut the
    // name off row 0 (still displaying a path that belongs to a.txt).
    const tamper = (): void => {
      executeTlisp(editor, "(buffer-set-read-only nil)");
      executeTlisp(editor, "(cursor-move 0 0)");
      executeTlisp(editor, "(buffer-delete-range 0 0 0 6)");
      executeTlisp(editor, "(buffer-set-read-only t)");
      expect(tl(editor, "(buffer-line 0)").startsWith("a.txt")).toBe(false);
    };
    tamper();
    await editor.handleKey("d");
    expect(mode()).toBe("normal"); // NO confirm was opened
    expect(status()).toContain("list was modified");
    expect(tl(editor, "(buffer-line 0)")).toContain("a.txt\t"); // redrawn
    expect(count()).toBe("2");
    tamper();
    await editor.handleKey("Enter");
    expect(tl(editor, "(buffer-current)")).toBe("*Bookmark List*"); // no jump
    expect(status()).toContain("list was modified");
    tamper();
    await editor.handleKey("r");
    expect(mode()).toBe("normal"); // no rename prompt
    expect(count()).toBe("2");
  }, 30_000);

  test("Enter on a row whose bookmark is gone refreshes the list and does not jump (same as d and r)", async () => {
    await seedTwo();
    executeTlisp(editor, "(bookmark-bmenu-list)");
    executeTlisp(editor, '(switch-to-buffer "test")');
    executeTlisp(editor, '(bookmark-delete-confirm "a.txt")');
    await type("y");
    await editor.handleKey("Enter");
    expect(status()).toBe("bookmark deleted: a.txt");
    executeTlisp(editor, '(switch-to-buffer "*Bookmark List*")');
    executeTlisp(editor, "(cursor-move 0 0)"); // row 0 still displays a.txt
    await editor.handleKey("Enter");
    expect(tl(editor, "(buffer-current)")).toBe("*Bookmark List*");
    expect(status()).toContain("no longer exists");
    expect(tl(editor, "(buffer-line 0)").startsWith("b.txt")).toBe(true);
    expect(readFileSync(fileA(), "utf8")).toBe("aaa\nsecond\n");
  }, 30_000);

  test("g redraws the list after bookmarks changed elsewhere", async () => {
    await seedTwo();
    executeTlisp(editor, "(bookmark-bmenu-list)");
    expect(tl(editor, "(buffer-line-count)")).toBe("2"); // 2 rows, no trailing row
    executeTlisp(editor, '(switch-to-buffer "test")');
    writeFileSync(join(vault, "c.txt"), "ccc\n", "utf8");
    executeTlisp(editor, `(find-file-open "${join(vault, "c.txt")}")`);
    await chord(" ", "b", "m");
    await editor.handleKey("Enter");
    expect(names()).toBe("(a.txt b.txt c.txt)");
    executeTlisp(editor, '(switch-to-buffer "*Bookmark List*")');
    expect(tl(editor, "(buffer-line-count)")).toBe("2"); // still the old drawing
    await editor.handleKey("g");
    expect(tl(editor, "(buffer-line-count)")).toBe("3");
    expect(tl(editor, "(buffer-line 2)")).toContain("c.txt\t");
  }, 30_000);
});
