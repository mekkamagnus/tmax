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
import { getDocumentation, listDocumentation } from "../../src/editor/api/documentation.ts";
import { TLispParser } from "../../src/tlisp/parser.ts";
import { Either } from "../../src/utils/task-either.ts";
import { KEYS_OF_430, withoutDocstringsOf430 } from "../helpers/help-pages-430.ts";

const PIECES = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/pieces.json"), "utf8")) as Record<string, string[]>;
const MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/without-docstring-of-main.json"), "utf8")) as { fixture: string[]; daemon: { name: string; kind: "module" | "typescript"; module: string | null; keys: string[] }[] };
/** The twelve categories of the table on `main` (the record of #429). */
const CATEGORIES_OF_MAIN = (JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-429/callables-of-main.json"), "utf8")) as { categories: string[] }).categories;
/** The categories each piece adds to the table, as its spec names them. */
/** The names of the 1673 callables of a daemon of `main` `0c774211` (`GRADE/430/p1b/population-before-main.tsv`): a related name must be one of them or of the editor of the tests. */
const DAEMON_OF_MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/callables-of-main.json"), "utf8")) as string[];
const CATS = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/categories.json"), "utf8")) as Record<string, string[]>;
const NONE = "No documentation available";
/** The names that a command of T-Lisp and a function of TypeScript share (#419, decision 9). */
const OF_419 = ["split-window-below", "split-window-right"];
/** Every name the pieces document, once; and the facts of `main` about each. */
const DOCUMENTED = Object.values(PIECES).flat();
const OF_MAIN = new Map(MAIN.daemon.map((entry) => [entry.name, entry]));
/** Every mode the editor binds a key in, and no list of the test: the distinct `mode` of the key mappings of the editor (round 2 of 2026-12-10: a list of five modes read a key bound in another mode in none). */
const modesOfTheEditor = (ed: Editor): string[] => [...new Set([...ed.getKeyMappings().values()].flat().map((mapping): string | undefined => mapping.mode).filter((mode): mode is string => typeof mode === "string" && mode.length > 0))].sort();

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
/** An example is a call of NAME when it reads as exactly one form: a list whose first element is the symbol NAME. It is read, never evaluated. */
const isCallOf = (example: string, name: string): boolean => {
  let forms;
  try { forms = new TLispParser().parseProgram(example); } catch { return false; }
  if (Either.isLeft(forms)) return false;
  const [first, ...rest] = forms.right;
  const elements = first?.value.type === "list" ? (first.value as { value: { type: string; value?: unknown }[] }).value : [];
  const head = elements[0];
  return rest.length === 0 && head?.type === "symbol" && head.value === name;
};
type Entry = { name: string; documentation: string; module?: string };
/** The verbs the descriptions of the table begin with (`test/fixtures/help-430/first-words.json`): a piece that needs another one adds it there. */
const FIRST_WORDS = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-430/first-words.json"), "utf8")) as string[];
/** Does a description begin with what the function does? A capital letter, then a verb of the table: not a clause (`With the cursor on a word, …`), not the tail of a sentence (`or /bin/sh when …`). */
const firstWordOf = (description: string): string => (description.match(/^[A-Za-z]+/) ?? [""])[0]!;
const beginsWithTheAction = (description: string): boolean => /^[A-Z]/.test(description) && FIRST_WORDS.includes(firstWordOf(description));
const table = (ed: Editor): Entry[] => evalRaw(ed, "(callable-command-details)") as Entry[];
const pageOf = (ed: Editor, name: string): Record<string, unknown> => evalRaw(ed, `(describe-function-data "${name}")`) as Record<string, unknown>;

describe("SPEC-430 S-1: M9, in the editor of the tests", () => {
  let fixture: EditorFixture | undefined;
  afterEach(() => { fixture?.dispose(); fixture = undefined; });

  test("S-1 the callables whose documentation is empty are the names of main without a docstring less every name of the pieces; the two names of #419 are among them", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const expected = MAIN.fixture.filter((name) => !DOCUMENTED.includes(name)).sort();
    expect(expected.length).toBeGreaterThan(0); // the witness: before the first piece the list is the whole population
    const empty = table(fixture.editor).filter((entry) => entry.documentation === "").map((entry) => entry.name).sort();
    expect(empty).toEqual(expected);
    // the two names of #419 are among them until #419 decides (decision 9): they are of the population and of no piece
    expect({ of419Empty: OF_419.every((name) => empty.includes(name)), of419InAPiece: OF_419.some((name) => DOCUMENTED.includes(name)) }).toEqual({ of419Empty: true, of419InAPiece: false });
  }, 60_000);

  test("the fixtures say what main said: 731 names in the editor of the tests, 769 on the daemon (84 of a module and 685 of TypeScript), and no name twice in the pieces", () => {
    expect({ fixture: MAIN.fixture.length }).toEqual({ fixture: 731 });
    expect({ daemon: MAIN.daemon.length }).toEqual({ daemon: 769 });
    expect(MAIN.daemon.reduce((count, entry) => ({ module: count.module + (entry.kind === "module" ? 1 : 0), typescript: count.typescript + (entry.kind === "typescript" ? 1 : 0) }), { module: 0, typescript: 0 })).toEqual({ module: 84, typescript: 685 });
    expect({ twice: DOCUMENTED.filter((name, i, all) => all.indexOf(name) !== i), outside: DOCUMENTED.filter((name) => !OF_MAIN.has(name)), of419: DOCUMENTED.filter((name) => OF_419.includes(name)) }).toEqual({ twice: [], outside: [], of419: [] });
  });
});

describe("SPEC-430 the helper of the delta of the page of a mode (test/helpers/help-pages-430.ts)", () => {
  const first = KEYS_OF_430[0]!;
  const description = getDocumentation(first[1])!.description;
  const bare = `${first[0]}  →  [(${first[1]})]`;
  const withDoc = `${bare}  ; ${description}`;
  /** The problems the helper names when it refuses a page, or what it answers. */
  const of = (lines: string[], documented: boolean): unknown => {
    try { return withoutDocstringsOf430(lines, documented); }
    catch (error) { return `REFUSED: ${[...String(error).matchAll(/"[^"]*(?:no entry|entries|bare, without its docstring|with a docstring on the record of main)[^"]*"/g)].filter((m) => !m[0].includes("REFUSED")).map((m) => m[0].slice(1, -1)).join(" | ")}`; }
  };

  test("the helper cuts an entry with its docstring on this code and checks the entry of each key it names: bare on this code, with a docstring on the record, or twice is refused; a text it does not name is left as it is", () => {
    expect(KEYS_OF_430.length).toBeGreaterThan(0); // the witness: no key, no proof
    expect(description.length).toBeGreaterThan(0);
    expect(of([withDoc], true)).toEqual([bare]);
    expect(of([bare], false)).toEqual([bare]);
    expect(of([bare], true)).toBe(`REFUSED: ${first[0]}: bare, without its docstring`);
    expect(of([withDoc], false)).toBe(`REFUSED: ${first[0]}: with a docstring on the record of main`);
    expect(of([withDoc, withDoc], true)).toBe(`REFUSED: ${first[0]}: 2 entries`);
    expect(of([`${bare}  ; another text`], true)).toEqual([`${bare}  ; another text`]);
    expect(of(["q  →  [(editor-quit)]  ; nothing of these keys"], true)).toEqual(["q  →  [(editor-quit)]  ; nothing of these keys"]);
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

  test("S-2 the limit, by decision 7 of RFC-052: a function defined again under the name of a piece shows the docstring of the new definition in the list and on the page, and keeps the block of the table under it on the page; without a docstring it shows the description of the table in both, as a name of the table does on main", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    const table_ = getDocumentation("downcase")!;
    const line = (): string => table(ed).find((entry) => entry.name === "downcase")?.documentation ?? "";
    expect(line()).toBe(table_.description); // the witness: before, the table speaks for the primitive
    evalRaw(ed, '(defun downcase (s) "the words of the user for downcase" s)');
    const own = pageOf(ed, "downcase");
    expect({ line: line(), page: own.docstring, block: String(own.documentation).includes(table_.description), examples: own.examples }).toEqual({ line: "the words of the user for downcase", page: "the words of the user for downcase", block: true, examples: table_.examples });
    evalRaw(ed, "(defun downcase (s) s)");
    const bare = pageOf(ed, "downcase");
    expect({ line: line(), page: bare.docstring }).toEqual({ line: table_.description, page: table_.description });
    // the same page on the path of main: every name that was in the table before this issue, has a docstring of its own and resolves to a function: its docstring, then the block of the table
    const both = listDocumentation().filter((e) => !DOCUMENTED.includes(e.name)).map((e) => ({ e, page: pageOf(ed, e.name) })).filter(({ page }) => page !== null).filter(({ e, page }) => page.docstring !== NONE && page.docstring !== e.description);
    expect({ names: both.map(({ e }) => e.name), atLeastOne: both.length > 0 }).toEqual({ names: both.map(({ e }) => e.name), atLeastOne: true });
    for (const { e, page } of both) expect({ name: e.name, block: String(page.documentation).includes(e.description) }).toEqual({ name: e.name, block: true });
  }, 60_000);

  test("S-2 the limit, in a reader of the table by name alone (round 3 of 2026-12-10): the page of a VARIABLE never shows the description of the function of the same name, before and after the variable is defined", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    const page = (name: string): unknown => evalRaw(ed, `(hashmap-get (describe-variable-data "${name}") "documentation")`);
    // the control: the page of the FUNCTION of each name has the description of the table
    for (const name of ["downcase", "shell", "error"]) {
      expect({ name, functionPage: evalRaw(ed, `(hashmap-get (describe-function-data "${name}") "docstring")`) }).toEqual({ name, functionPage: getDocumentation(name)!.description });
      evalRaw(ed, `(defvar ${name} 7)`);
      expect({ name, value: evalRaw(ed, `(hashmap-get (describe-variable-data "${name}") "value")`), variablePage: page(name) }).toEqual({ name, value: 7, variablePage: null });
    }
  }, 60_000);

  test("S-3 the table is one entry a name (round 3 of 2026-12-10: a name twice is read by nobody: the lookup takes the first and the search answers both), and the lookup by name answers the entry of each name of the table", () => {
    const all = listDocumentation();
    expect(all.length).toBeGreaterThan(0); // the witness: an empty table proves nothing
    expect({ entries: all.length, names: new Set(all.map((entry) => entry.name)).size }).toEqual({ entries: all.length, names: all.length });
    // the same object, not a copy: a reader that changes an entry sees one entry
    expect(all.filter((entry) => getDocumentation(entry.name) !== entry).map((entry) => entry.name)).toEqual([]);
    expect({ noSuchName: getDocumentation("zz430-no-such-name") }).toEqual({ noSuchName: null });
  });

  test("S-3 a function of TypeScript has an entry in the table: its name, a category of the table, a signature that begins with the name, one line that ends with a period that begins with what the function does, a call of the name as every example, related names that are neither the name itself nor twice, and the type function; a function of a module has no entry", () => {
    for (const name of DOCUMENTED) {
      const entry = getDocumentation(name);
      if (OF_MAIN.get(name)!.kind === "module") { expect({ name, entry: entry !== null }).toEqual({ name, entry: false }); continue; }
      expect({ name, entry: entry !== null }).toEqual({ name, entry: true });
      expect({ name, name_: entry!.name, type: entry!.type }).toEqual({ name, name_: name, type: "function" });
      const signature = entry!.signature;
      expect({ name, signature, begins: signature.startsWith(`(${name}`) && signature.endsWith(")") && (signature.length === name.length + 2 || signature[name.length + 1] === " ") }).toEqual({ name, signature, begins: true });
      expect({ name, lines: entry!.description.split("\n").length, period: entry!.description.endsWith(".") }).toEqual({ name, lines: 1, period: true });
      // the first sentence says what the function does (the spec, 3.2): it begins with a capital letter and with one of the verbs the
      // descriptions of the table begin with (test/fixtures/help-430/first-words.json), never with a clause or with the tail of a sentence
      expect({ name, begins: beginsWithTheAction(entry!.description) }).toEqual({ name, begins: true });
      expect({ name, examples: entry!.examples.length > 0 && entry!.examples.every((e) => isCallOf(e, name)) }).toEqual({ name, examples: true });
      expect({ name, relatedItself: entry!.related.includes(name), twice: new Set(entry!.related).size !== entry!.related.length }).toEqual({ name, relatedItself: false, twice: false });
    }
  });

  test("S-3 the first sentence begins with the action: the check refuses the tail of a sentence (round 1 of 2026-12-10: `or /bin/sh when SHELL is not set`), a clause before the verb and a lowercase start, and takes a verb of the table", () => {
    // the witness of each refusal is what it refuses; the last row is the control
    const rows: [string, boolean][] = [
      ["or /bin/sh when SHELL is not set (SHELL set to an empty string is not replaced).", false],
      ["Or /bin/sh when SHELL is not set (SHELL set to an empty string is not replaced).", false], // with a capital letter: refused because `Or` is no verb of the table
      ["With the cursor on a word, move it to the first character of the word before.", false],
      ["For a finite positive COUNT no greater than 2^53, move the cursor down COUNT lines.", false],
      ["move the cursor to the first character of the next word.", false],
      ["Move the cursor to the first character of the next word.", true],
    ];
    expect(FIRST_WORDS.length).toBeGreaterThan(0); // the witness: no verb, no check
    for (const [description, expected] of rows) expect({ description, begins: beginsWithTheAction(description) }).toEqual({ description, begins: expected });
  });

  test("S-3 every name of related is a callable of the editor of the tests or of a daemon of main; the categories of the table are the twelve of main and the ones the pieces add, and no other", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    // the callables of the editor of the tests and those of a daemon of main (the runner of the tests is loaded there, not here)
    const callables = new Set([...table(fixture.editor).map((entry) => entry.name), ...DAEMON_OF_MAIN]);
    for (const name of DOCUMENTED) {
      const entry = getDocumentation(name);
      if (!entry) continue;
      expect({ name, notCallable: entry.related.filter((r) => !callables.has(r)) }).toEqual({ name, notCallable: [] });
      expect({ name, listed: (evalRaw(fixture.editor, `(documentation-by-category "${entry.category}")`) as string[][]).some(([n]) => n === name) }).toEqual({ name, listed: true });
    }
    const categories = evalRaw(fixture.editor, "(documentation-categories)") as string[];
    for (const name of DOCUMENTED) {
      const entry = getDocumentation(name);
      if (entry) expect({ name, known: categories.includes(entry.category) }).toEqual({ name, known: true });
    }
    // exactly the categories of main (its twelve) and the ones the pieces add (CATS), sorted as the table sorts them, and no other
    expect(categories).toEqual([...new Set([...CATEGORIES_OF_MAIN, ...Object.values(CATS).flat()])].sort());
  }, 60_000);

  test("S-4 each key bound to the bare cell of a name of a piece: describe-mode-data of every mode the editor binds a key in (the modes of its key mappings, no list of the test) answers the description for the modes that hold that key, and the page of each of them has the entry with it", async () => {
    fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    expect(KEYS_OF_430.length).toBeGreaterThan(0); // the witness: a piece with no such key proves nothing here
    for (const [key, name] of KEYS_OF_430) {
      const description = getDocumentation(name)!.description;
      const found: string[] = [];
      const modes = modesOfTheEditor(ed);
      expect(modes.length).toBeGreaterThan(0); // the witness: no mode, no proof
      for (const mode of modes) {
        const bindings = evalRaw(ed, `(hashmap-get (describe-mode-data "${mode}") "bindings")`) as string[][];
        const ofKey = bindings.filter(([k, command]) => k === key && command === `(${name})`);
        if (ofKey.length > 0) {
          expect({ key, name, mode, docstrings: [...new Set(ofKey.map(([, , , docstring]) => docstring))] }).toEqual({ key, name, mode, docstrings: [description] });
          evalRaw(ed, `(progn (editor/commands/describe/describe-mode "${mode}") (buffer-switch "*Help*"))`);
          const page = evalRaw(ed, "(buffer-text)") as string;
          expect({ key, name, mode, onThePage: page.split("\n").includes(`${key}  →  [(${name})]  ; ${description}`) }).toEqual({ key, name, mode, onThePage: true });
          found.push(mode);
        }
      }
      expect({ key, name, there: found.length > 0 }).toEqual({ key, name, there: true });
    }
  }, 60_000);
});
