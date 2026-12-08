/**
 * @file docstrings-430.test.ts
 * @description #430 / SPEC-430 (RFC-052, phase 7): the missing docstrings, each one written by an agent and
 * checked by a second reader. The call `(callable-command-details)` lists no name whose `documentation` is
 * empty, but for the two names that a command of T-Lisp and a function of TypeScript share (#419,
 * decision 9). A function of TypeScript has an entry in the hand-written table; a function of a module has
 * the docstring of its own `defun`.
 *
 * S-1 to S-4 of the spec. The facts of `main` are in `test/fixtures/help-430/without-docstring-of-main.json`
 * and the names of each piece in `test/fixtures/help-430/pieces.json`.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import { getDocumentation } from "../../src/editor/api/documentation.ts";
import { KEYS_OF_430 } from "../helpers/help-pages-430.ts";

const PIECES = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/pieces.json"), "utf8")) as Record<string, string[]>;
const MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/without-docstring-of-main.json"), "utf8")) as { fixture: string[]; daemon: { name: string; kind: "module" | "typescript"; module: string | null; keys: string[] }[] };
const NONE = "No documentation available";
/** The names that a command of T-Lisp and a function of TypeScript share (#419, decision 9). */
const OF_419 = ["split-window-below", "split-window-right"];
/** Every name the pieces document, once; and the facts of `main` about each. */
const DOCUMENTED = Object.values(PIECES).flat();
const OF_MAIN = new Map(MAIN.daemon.map((entry) => [entry.name, entry]));
/** The modes a key of a piece can be bound in. */
const MODES = ["normal", "command", "visual", "insert", "help"];

/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value, or `ERROR …` when it fails. */
const evalRaw = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, v]) => [k, plain(v)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plain(r.right);
};
type Entry = { name: string; documentation: string; module?: string };
const table = (ed: Editor): Entry[] => evalRaw(ed, "(callable-command-details)") as Entry[];
const pageOf = (ed: Editor, name: string): Record<string, unknown> => evalRaw(ed, `(describe-function-data "${name}")`) as Record<string, unknown>;

describe("SPEC-430 S-1: M9, in the editor of the tests", () => {
  let fixture: EditorFixture | undefined;
  afterEach(() => { fixture?.dispose(); fixture = undefined; });

  test("S-1 the callables whose documentation is empty are the names of main without a docstring, less every name of the pieces, less the two names of #419", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const expected = MAIN.fixture.filter((name) => !DOCUMENTED.includes(name) && !OF_419.includes(name)).sort();
    expect(expected.length).toBeGreaterThan(0); // the witness: before the first piece the list is the whole population
    expect(table(fixture.editor).filter((entry) => entry.documentation === "").map((entry) => entry.name).sort()).toEqual(expected);
  }, 60_000);

  test("the fixtures say what main said: 729 names in the editor of the tests, 767 on the daemon (84 of a module, 683 of TypeScript, 2 commands), and no name twice in the pieces", () => {
    expect({ fixture: MAIN.fixture.length }).toEqual({ fixture: 729 });
    expect({ daemon: MAIN.daemon.length }).toEqual({ daemon: 767 });
    expect(MAIN.daemon.reduce((count, entry) => ({ module: count.module + (entry.kind === "module" ? 1 : 0), typescript: count.typescript + (entry.kind === "typescript" ? 1 : 0) }), { module: 0, typescript: 0 })).toEqual({ module: 84, typescript: 683 });
    expect({ twice: DOCUMENTED.filter((name, i, all) => all.indexOf(name) !== i), outside: DOCUMENTED.filter((name) => !OF_MAIN.has(name)), of419: DOCUMENTED.filter((name) => OF_419.includes(name)) }).toEqual({ twice: [], outside: [], of419: [] });
  });
});

describe("SPEC-430 S-2 to S-4: each name of each piece", () => {
  let fixture: EditorFixture | undefined;
  afterEach(() => { fixture?.dispose(); fixture = undefined; });

  test("S-2 the list and the page agree: one line that ends with a period, the first line of the page of that function; the page of a function of a module names its module and the page of a function of TypeScript names none", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const list = table(fixture.editor);
    const callables = new Set(list.map((entry) => entry.name));
    for (const [piece, names] of Object.entries(PIECES)) {
      for (const name of names) {
        const entry = list.find((e) => e.name === name);
        const documentation = entry?.documentation ?? null;
        const page = pageOf(fixture.editor, name);
        const docstring = page.docstring;
        expect({ piece, name, inTheList: entry !== undefined, empty: documentation === "", lines: documentation?.split("\n").length, period: documentation?.endsWith(".") }).toEqual({ piece, name, inTheList: true, empty: false, lines: 1, period: true });
        expect({ piece, name, firstLineOfThePage: typeof docstring === "string" ? docstring.split("\n")[0] : docstring, placeholder: docstring === NONE }).toEqual({ piece, name, firstLineOfThePage: documentation, placeholder: false });
        const kind = OF_MAIN.get(name)!.kind;
        expect({ piece, name, module: page.module ?? null }).toEqual({ piece, name, module: kind === "module" ? OF_MAIN.get(name)!.module : null });
      }
    }
    expect(callables.size).toBeGreaterThan(0);
  }, 60_000);

  test("S-3 a function of TypeScript has an entry in the table: its name, a category of the table, a signature that begins with the name, one line that ends with a period, a call of the name as every example, related names that are callables, and the type function; a function of a module has no entry", () => {
    for (const name of DOCUMENTED) {
      const entry = getDocumentation(name);
      if (OF_MAIN.get(name)!.kind === "module") { expect({ name, entry: entry !== null }).toEqual({ name, entry: false }); continue; }
      expect({ name, entry: entry !== null }).toEqual({ name, entry: true });
      expect({ name, name_: entry!.name, type: entry!.type }).toEqual({ name, name_: name, type: "function" });
      expect({ name, signature: entry!.signature, begins: entry!.signature.startsWith(`(${name}`) && entry!.signature.endsWith(")") && (entry!.signature.length === name.length + 2 || entry!.signature[name.length + 1] === " ") }).toEqual({ name, begins: true });
      expect({ name, lines: entry!.description.split("\n").length, period: entry!.description.endsWith(".") }).toEqual({ name, lines: 1, period: true });
      expect({ name, examples: entry!.examples.length > 0 && entry!.examples.every((e) => e.trim().startsWith(`(${name}`) && e.trim().endsWith(")")) }).toEqual({ name, examples: true });
      expect({ name, relatedItself: entry!.related.includes(name), twice: new Set(entry!.related).size !== entry!.related.length }).toEqual({ name, relatedItself: false, twice: false });
    }
  });

  test("S-3 every name of related is a callable of the editor; every category is one that documentation-categories answers, and the twelve of main come first", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const callables = new Set(table(fixture.editor).map((entry) => entry.name));
    for (const name of DOCUMENTED) {
      const entry = getDocumentation(name);
      if (!entry) continue;
      expect({ name, notCallable: entry.related.filter((r) => !callables.has(r)) }).toEqual({ name, notCallable: [] });
      expect({ name, listed: (evalRaw(fixture.editor, `(documentation-by-category "${entry.category}")`) as string[][]).some(([n]) => n === name) }).toEqual({ name, listed: true });
    }
    const categories = evalRaw(fixture.editor, "(documentation-categories)") as string[];
    for (const name of DOCUMENTED) {
      const entry = getDocumentation(name);
      if (entry) expect({ name, category: entry.category, known: categories.includes(entry.category) }).toEqual({ name, known: true });
    }
    expect(categories.slice(0, 12)).toEqual(["buffer", "browse", "cursor", "editing", "editor", "eval", "guide", "help", "keymap", "search", "tutorial", "window"]);
  }, 60_000);

  test("S-4 each key bound to the bare cell of a name of a piece: describe-mode-data of its mode answers the description, and the page of that mode has the entry with it", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    expect(KEYS_OF_430.length).toBeGreaterThan(0); // the witness: a piece with no such key proves nothing here
    for (const [key, name] of KEYS_OF_430) {
      const description = getDocumentation(name)!.description;
      const found: string[] = [];
      for (const mode of MODES) {
        const bindings = evalRaw(ed, `(hashmap-get (describe-mode-data "${mode}") "bindings")`) as string[][][];
        if (bindings.some(([[k, command]]) => k === key && command === `(${name})`)) {
          const ofKey = bindings.filter(([b]) => b[0] === key && b[1] === `(${name})`);
          expect({ key, name, mode, docstrings: [...new Set(ofKey.map(([, , , docstring]) => docstring))] }).toEqual({ key, name, mode, docstrings: [description] });
          evalRaw(ed, `(progn (editor/commands/describe/describe-mode "${mode}") (buffer-switch "*Help*"))`);
          const page = evalRaw(ed, "(buffer-text)") as string;
          expect({ key, name, mode, onThePage: page.split("\n").includes(`${key}  →  [(${name})]  ; ${description}`) }).toEqual({ key, name, mode, onThePage: true });
          found.push(mode);
        }
      }
      expect({ key, name, modes: found }).toEqual({ key, name, modes: found, boundSomewhere: true } as unknown);
      expect(found.length).toBeGreaterThan(0);
    }
  }, 60_000);
});
