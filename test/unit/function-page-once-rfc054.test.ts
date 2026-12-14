/**
 * @file function-page-once-rfc054.test.ts
 * @description RFC-054, M10: a repeat on the page of a function. "Done when: the docstring once, under the title;
 * the module once, in the line of the signature."
 *
 * HELD: the module once. The signature of the page of a function ends with "— from module M"; the line
 * "From module: M" that said it a second time is gone (2026-12-14). A page whose signature does not say the module
 * (a function the table of the documentation describes and no module holds) keeps its line.
 *
 * DECIDED on 2026-12-15 (the user: "All nine (a)"; O-4 of SPEC-RFC054-run-repair.md): the definition the page shows
 * under the title Source is the whole defining form as it was written (SPEC-426), and so it carries its copy of the
 * docstring. M10 is met for the module; the copy in the definition is by that decision, and the row below pins it.
 */

import { describe, expect, test } from "bun:test";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";

const D = "editor/commands/describe";
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    const map = (v as { value?: unknown }).value;
    if (x.type === "hashmap" && map instanceof Map) return Object.fromEntries([...map.entries()].map(([k, w]) => [k, plain(w)]));
    if (x.type === "nil") return null;
    if ("value" in v) return v.value;
    return v;
  };
  return plain(r.right);
};
const helpText = (ed: Editor): string => String(ev(ed, '(progn (buffer-switch "*Help*") (buffer-text))'));
const count = (text: string, part: string): number => text.split(part).length - 1;

describe("RFC-054, M10: a repeat on the page of a function", () => {
  test("M10 the module is said once, in the line of the signature; no line says it again", async () => {
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    try {
      for (const name of ["help-follow", "save-buffer", "next-buffer", "markdown-tab", "copy-file"]) {
        executeTlisp(ed, `(${D}/describe-function ${JSON.stringify(name)})`);
        const page = helpText(ed);
        const signature = (ev(ed, `(hashmap-get (describe-function-data ${JSON.stringify(name)}) "signature")`)) as string;
        const module = (ev(ed, `(hashmap-get (describe-function-data ${JSON.stringify(name)}) "module")`)) as string;
        expect({ name, signatureSaysTheModule: signature.endsWith(`— from module ${module}`) }).toEqual({ name, signatureSaysTheModule: true });
        // the line of the signature is the third line of the page (the name in brackets is the link of the page), it
        // says the module, and no line before the title Source says it again (the section of the references can name it)
        const head = page.slice(0, page.indexOf("— Source —"));
        expect({ name, saysIt: page.split("\n")[2]!.endsWith(`— from module ${module}`), times: count(head, module), ownLine: page.includes("From module:") }).toEqual({ name, saysIt: true, times: 1, ownLine: false });
      }
      // the page of a variable and that of a macro say their module on a line of their own: they have no signature that says it
      executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`);
      expect(helpText(ed)).toContain("\nFrom module: editor/commands/describe\n");
    } finally { fixture.dispose(); }
  });

  test("M10 the docstring is under the title once, whole; and DECIDED on 2026-12-15 (O-4): its copy is in the definition the page shows (SPEC-426)", async () => {
    const fixture: EditorFixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    try {
      const name = "help-follow";
      executeTlisp(ed, `(${D}/describe-function "${name}")`);
      const page = helpText(ed);
      const docstring = String(ev(ed, `(hashmap-get (describe-function-data "${name}") "docstring")`));
      const firstLine = docstring.split("\n")[0]!;
      // under the title: once, whole
      expect(page.startsWith(`Function: ${name}\n\n`)).toBe(true);
      expect({ underTheTitle: page.slice(page.indexOf(firstLine), page.indexOf(firstLine) + docstring.length) === docstring, whole: page.includes(docstring) }).toEqual({ underTheTitle: true, whole: true });
      // DECIDED on 2026-12-15 (O-4): the definition under the title Source is the whole defining form as it was written (SPEC-426), with
      // the copy of its docstring: the first line of the docstring is on the page twice
      expect(count(page, firstLine)).toBe(2);
    } finally { fixture.dispose(); }
  });
});
