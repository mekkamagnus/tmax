/** project-search-564.test.ts — #564: the project search takes the ignores list its command passes */
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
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

/**
 * A private project: a.txt holds "alpha has it", keep/b.txt "beta has it", skipme/c.txt "gamma has it", and
 * node_modules/d.txt "delta has it" (a folder the primitive already ignores by its name).
 * One line by file, with no end of line after it: an empty pattern is in every line, the empty one after an end of line too.
 */
function project(): string {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "ps564-"));
  writeFileSync(join(root, "a.txt"), "alpha has it");
  mkdirSync(join(root, "keep"));
  writeFileSync(join(root, "keep", "b.txt"), "beta has it");
  mkdirSync(join(root, "skipme"));
  writeFileSync(join(root, "skipme", "c.txt"), "gamma has it");
  mkdirSync(join(root, "node_modules"));
  writeFileSync(join(root, "node_modules", "d.txt"), "delta has it");
  return root;
}

/** Removes a folder this file made, and only one: under the temp folder, its name begins with `ps564-`. */
function removeProject(root: string): void {
  if (!root.startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("ps564-")) throw new Error(`not a project of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}

/** The lines of the buffer shown, without the empty last one, in the order of the code points: the walk of the disk has no order promised. */
const lines = (ed: Editor): string[] => bufferText(ed).split("\n").filter((l) => l !== "").sort();
/** The lines a search gives, as arrays (the path, the number, the text), in the order of the code points. */
const rows = (v: TLispValue): (string | number)[][] =>
  (v.value as TLispValue[]).map((line) => (line.value as TLispValue[]).map((cell) => cell.value as string | number)).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
/** The lines of the files of the project that a search for "has" finds when nothing more is ignored. */
const allForHas = (root: string): (string | number)[][] =>
  [[join(root, "a.txt"), 1, "alpha has it"], [join(root, "keep", "b.txt"), 1, "beta has it"], [join(root, "skipme", "c.txt"), 1, "gamma has it"]].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
/** What the interpreter answers when an expression is refused; it throws when it is not. */
const leftOf = (ed: Editor, expression: string): { variant?: string; message?: string; field?: string; value?: unknown; constraint?: string } => {
  const r = ed.getInterpreter().execute(expression) as { _tag: string; left?: { variant?: string; message?: string; field?: string; value?: unknown; constraint?: string }; right?: unknown };
  if (r._tag !== "Left") throw new Error(`not refused: ${expression}`);
  return r.left ?? {};
};
/** The variant and the message of a refusal. */
const refusal = (ed: Editor, expression: string): string => {
  const { variant, message } = leftOf(ed, expression);
  return `${variant ?? "<no variant>"}: ${message ?? "<no message>"}`;
};
const ROOT = (root: string): string => JSON.stringify(root);

describe("#564 project-search takes the ignores list", () => {
  test("the third argument is the list of names to ignore on top of the defaults: a folder or a file of one of these names is not searched, and the names already ignored stay so", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      // two arguments: every file the primitive lists, as before (node_modules is ignored by its name)
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has")`))).toEqual(allForHas(root));
      // a folder of the list: not entered
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list "skipme"))`))).toEqual([[join(root, "a.txt"), 1, "alpha has it"], [join(root, "keep", "b.txt"), 1, "beta has it"]]);
      // a file of the list: not searched
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list "b.txt"))`))).toEqual([[join(root, "a.txt"), 1, "alpha has it"], [join(root, "skipme", "c.txt"), 1, "gamma has it"]]);
      // the list is added to the names already ignored, it does not replace them
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list))`))).toEqual(allForHas(root));
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "" (list "skipme"))`)).map((r) => r[0])).not.toContain(join(root, "node_modules", "d.txt"));
      // an element that is not a string is passed over: the others are taken
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list 1 "skipme"))`)).length).toBe(2);
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  test("two or three arguments are taken, and a third that is not a list ignores nothing; one and four are refused as the count was refused before, with a message that says how many are taken", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      const said = "project-search requires 2 or 3 arguments: root, pattern, [ignores]";
      // the refusal of the count keeps what the one it replaces carried: the variant, the field, what was given, what is looked for
      expect(leftOf(f.editor, `(project-search ${ROOT(root)})`)).toMatchObject({ variant: "ConstraintViolation", message: said, field: "args", value: 1, constraint: "2 or 3" });
      expect(leftOf(f.editor, `(project-search ${ROOT(root)} "has" (list) "one more")`)).toMatchObject({ variant: "ConstraintViolation", message: said, field: "args", value: 4, constraint: "2 or 3" });
      // a third argument that is not a list is passed over: every file, as with two arguments
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" "skipme")`))).toEqual(allForHas(root));
      // a call refused by both is refused by the count first
      expect(leftOf(f.editor, `(project-search 1)`)).toMatchObject({ variant: "ConstraintViolation", field: "args", value: 1, constraint: "2 or 3" });
      // the two strings are still checked, after the count
      expect(refusal(f.editor, `(project-search ${ROOT(root)} 1 (list))`)).toBe("TypeError: project-search requires a string for argument at position 2");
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
      executeTlisp(f.editor, `(project-root-set ${ROOT(root)})`);
      executeTlisp(f.editor, '(project-search-cmd "has")');
      expect([executeTlisp(f.editor, "(buffer-current)").value, executeTlisp(f.editor, "(buffer-read-only-p)").value]).toEqual(["*Search Results*", true]);
      expect(lines(f.editor)).toEqual(allForHas(root).map(([p, n, text]) => `${p}:${n}: ${text}`));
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
      executeTlisp(f.editor, `(project-root-set ${ROOT(root)})`);
      await f.editor.handleKey(" ");
      await f.editor.handleKey("p");
      await f.editor.handleKey("s");
      expect([executeTlisp(f.editor, "(buffer-current)").value, executeTlisp(f.editor, "(buffer-read-only-p)").value]).toEqual(["*Search Results*", true]);
      expect(lines(f.editor)).toEqual(allForHas(root).map(([p, n, text]) => `${p}:${n}: ${text}`));
    } finally {
      f.dispose();
      removeProject(root);
    }
  });
});
