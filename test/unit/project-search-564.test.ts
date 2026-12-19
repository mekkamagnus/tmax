/** project-search-564.test.ts — #564: the project search takes the ignores list its command passes */
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import type { TLispValue } from "../../src/tlisp/types.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { bufferText, createEditorFixture, executeTlisp } from "../helpers/editor-fixture.ts";

// #564. `project-search-cmd` calls `(project-search *project-root* pattern *project-ignore-extra*)`
// with THREE arguments (#164 wrote it so, 2026-11); the primitive validates "exactly 2" while its
// body already reads a third (the list of names to ignore on top of the defaults). So every call of
// the command failed with "project-search requires exactly 2 arguments", and `SPC p s` with it.
// The primitive takes the third argument now; nothing else changes.

/** A private project: a.txt holds "alpha has it", keep/b.txt "beta has it", skipme/c.txt "gamma has it". */
function project(): string {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "ps564-"));
  writeFileSync(join(root, "a.txt"), "alpha has it");
  mkdirSync(join(root, "keep"));
  writeFileSync(join(root, "keep", "b.txt"), "beta has it");
  mkdirSync(join(root, "skipme"));
  writeFileSync(join(root, "skipme", "c.txt"), "gamma has it");
  return root;
}

/** Removes a folder this file made, and only one: under the temp folder, its name begins with `ps564-`. */
function removeProject(root: string): void {
  if (!root.startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("ps564-")) throw new Error(`not a project of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}

// One line by file, with no end of line after it: an empty pattern is in every line, the empty one after an end of line too.
const readText = (p: string): string => readFileSync(p, "utf8");
/** The lines of the buffer shown, without the empty last one, in the order of the code points: the walk of the disk has no order promised. */
const lines = (ed: Editor): string[] => bufferText(ed).split("\n").filter((l) => l !== "").sort();
/** The lines a search gives, as arrays (the path, the number, the text), in the order of the code points. */
const rows = (v: TLispValue): (string | number)[][] => (v.value as TLispValue[]).map((line) => (line.value as TLispValue[]).map((cell) => cell.value as string | number)).sort((a, b) => String(a[0]).localeCompare(String(b[0])));

/** What the interpreter answers for an expression when it is refused: its variant and its message. */
const refusal = (ed: Editor, expression: string): string => {
  const r = ed.getInterpreter().execute(expression) as { _tag: string; left?: { message?: string; variant?: string }; right?: unknown };
  if (r._tag !== "Left") throw new Error(`not refused: ${expression}`);
  return `${r.left?.variant ?? "<no variant>"}: ${r.left?.message ?? "<no message>"}`;
};

describe("#564 project-search takes the ignores list", () => {
  test("the third argument is the list of names to ignore on top of the defaults: the files under a named folder are not searched", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      const withList = executeTlisp(f.editor, `(project-search ${JSON.stringify(root)} "has" (list "skipme"))`);
      expect(rows(withList)).toEqual([[join(root, "a.txt"), 1, "alpha has it"], [join(root, "keep", "b.txt"), 1, "beta has it"]]);
      // two arguments: every file, as before
      const two = executeTlisp(f.editor, `(project-search ${JSON.stringify(root)} "has")`);
      expect(rows(two)).toEqual([
        [join(root, "a.txt"), 1, "alpha has it"],
        [join(root, "keep", "b.txt"), 1, "beta has it"],
        [join(root, "skipme", "c.txt"), 1, "gamma has it"],
      ]);
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  test("two or three arguments are taken, and a third that is not a list ignores nothing; one and four are refused, and the refusal says how many are taken", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      // the variant is the one the refusal had before the piece
      expect(refusal(f.editor, `(project-search ${JSON.stringify(root)})`)).toBe("ConstraintViolation: project-search requires 2 or 3 arguments: root, pattern, [ignores]");
      expect(refusal(f.editor, `(project-search ${JSON.stringify(root)} "has" (list) "one more")`)).toBe("ConstraintViolation: project-search requires 2 or 3 arguments: root, pattern, [ignores]");
      // a third argument that is not a list is passed over: every file, as with two arguments
      expect(rows(executeTlisp(f.editor, `(project-search ${JSON.stringify(root)} "has" "skipme")`)).length).toBe(3);
      // the two strings are still checked, after the count
      expect(refusal(f.editor, `(project-search ${JSON.stringify(root)} 1 (list))`)).toBe("TypeError: project-search requires a string for argument at position 2");
      expect(refusal(f.editor, `(project-search 1 "a")`)).toBe("TypeError: project-search requires a string for argument at position 1");
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  test("project-search-cmd, with a root and a pattern, puts the matches in *Search Results* and shows that buffer", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, `(project-root-set ${JSON.stringify(root)})`);
      executeTlisp(f.editor, '(project-search-cmd "has")');
      expect([executeTlisp(f.editor, "(buffer-current)").value, executeTlisp(f.editor, "(buffer-read-only-p)").value]).toEqual(["*Search Results*", true]);
      expect(lines(f.editor)).toEqual([join(root, "a.txt"), join(root, "keep", "b.txt"), join(root, "skipme", "c.txt")].map((p) => `${p}:1: ${readText(p)}`).sort());
      // the root is kept: the search of another pattern goes on in the same buffer, which is written anew
      executeTlisp(f.editor, '(project-search-cmd "beta")');
      expect(lines(f.editor)).toEqual([`${join(root, "keep", "b.txt")}:1: beta has it`]);
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  // The limit of this row, said plainly: `read-string` opens no prompt on this head (#499: it gives the
  // empty string), so the pattern the key searches for is "" — every line. The prompt that takes a
  // pattern typed is #499; what this row holds is that the KEY ends in the buffer of the results.
  test("SPC p s ends in *Search Results*, shown, with the lines of the project", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, `(project-root-set ${JSON.stringify(root)})`);
      await f.editor.handleKey(" ");
      await f.editor.handleKey("p");
      await f.editor.handleKey("s");
      expect([executeTlisp(f.editor, "(buffer-current)").value, executeTlisp(f.editor, "(buffer-read-only-p)").value]).toEqual(["*Search Results*", true]);
      expect(lines(f.editor)).toEqual(
        [join(root, "a.txt"), join(root, "keep", "b.txt"), join(root, "skipme", "c.txt")].map((p) => `${p}:1: ${readText(p)}`).sort(),
      );
    } finally {
      f.dispose();
      removeProject(root);
    }
  });
});
