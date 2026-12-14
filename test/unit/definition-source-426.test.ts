/**
 * @file definition-source-426.test.ts
 * @description #426 / SPEC-426 (RFC-052, phase 3, sections 6.1 and 6.2): the definition that runs.
 *   The primitive `help-definition-source` answers the text of the defining form of the function a page
 *   describes, from the same function value as its docstring; the page of a function shows it, and
 *   says where the definition is; the key `s` opens the text that was loaded in a read-only buffer.
 *
 * Two levels, each with its own proof:
 * 1. THE PRIMITIVE (`help-definition-source`) in an editor with the real core modules, and its walk
 *    of every module of the tree (M2).
 * 2. THE PAGE AND THE KEY in the same editor: the text of the *Help* buffer, its faces, and the keys
 *    through `handleKey`.
 * The real path (the terminal client in a pseudo-terminal) is `definition-source-426-real.test.ts`.
 *
 * The expected text of a definition is never read through the code under test: each test finds it
 * with a scanner of its own in the file on disk (`formEnd`, `defunIn`).
 */

import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { FaceSpans } from "../../src/core/contracts/editor.ts";
import type { SourceRevision } from "../../src/tlisp/source-identity.ts";

const REPO = join(import.meta.dir, "../..");
const CORE = join(REPO, "src/tlisp/core");
const D = "editor/commands/describe";
const SOURCE = "— Source —";
const LIVE = `${SOURCE}  evaluated live; no file holds it`;
const TYPESCRIPT = `${SOURCE}  a function of TypeScript`;

/** A T-Lisp form evaluated as a program evaluates it: in the global scope. Its answer as a plain value
 *  (a list of lists of strings becomes an array of arrays of strings), or `ERROR …` when it fails. */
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
/** Type TEXT in the *scratch* buffer, alone (what a person does who clears it and writes a definition). */
const typeInScratch = (ed: Editor, text: string): void => {
  executeTlisp(ed, '(buffer-switch "*scratch*")');
  const last = Number(executeTlisp(ed, "(- (buffer-line-count) 1)").value);
  if (last > 0 || Number(executeTlisp(ed, "(length (buffer-line 0))").value) > 0) executeTlisp(ed, `(buffer-delete-range 0 0 ${last} (length (buffer-line ${last})))`);
  executeTlisp(ed, `(buffer-insert-at-position 0 0 ${JSON.stringify(text)})`);
  expect(bufferText(ed)).toBe(text); // the witness: what will be evaluated is the text, and all of it
};
/** An editor with the real core bindings, on a small buffer. */
const open = async (): Promise<EditorFixture> => createEditorFixture({ initialContent: "one\ntwo\nthree\n", bufferName: "a.txt" });
const openFixtures: EditorFixture[] = [];
afterEach(() => { while (openFixtures.length) openFixtures.pop()!.dispose(); });
const started = async (): Promise<Editor> => {
  const fixture = await open();
  openFixtures.push(fixture);
  return fixture.editor;
};
/** The text of the *Help* buffer (it switches to it). */
const helpText = (ed: Editor): string => String(executeTlisp(ed, '(progn (buffer-switch "*Help*") (buffer-text))').value);
/** The text of the current buffer. */
const bufferText = (ed: Editor): string => String(executeTlisp(ed, "(buffer-text)").value);
const line = (ed: Editor, n: number): string => String(executeTlisp(ed, `(buffer-line ${n})`).value);
const count = (ed: Editor): number => Number(executeTlisp(ed, "(buffer-line-count)").value);
const sourceOf = (ed: Editor, name: string): Record<string, unknown> => evalRaw(ed, `(help-definition-source "${name}")`) as Record<string, unknown>;

// ── scanners of the tests: no tokenizer of the interpreter ───────────────
const escapeRe = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The offset just after the parenthesis that closes the form opening at OFFSET of TEXT, or -1 when it does not close. */
const formEnd = (text: string, offset: number): number => {
  const end = text.length;
  let depth = 0;
  let inString = false;
  let inComment = false;
  for (let i = offset; i < end; i++) {
    const c = text[i]!;
    if (inComment) { if (c === "\n") inComment = false; continue; }
    if (inString) { if (c === "\\") i++; else if (c === '"') inString = false; continue; }
    if (c === ";") inComment = true;
    else if (c === '"') inString = true;
    else if (c === "(") depth += 1;
    else if (c === ")") { depth -= 1; if (depth === 0) return i + 1; }
  }
  return -1;
};
/** The offsets where TEXT has the form `(defun NAME` — in code, not in a string or a comment. */
const defunStarts = (text: string, name: string): number[] =>
  [...text.matchAll(new RegExp(`\\(defun\\s+${escapeRe(name)}(?=[\\s()])`, "g"))].map((m) => m.index!).filter((at) => {
    // the parenthesis is code: the text before it does not hold one more list than it closes inside a string
    let inString = false;
    let inComment = false;
    for (let i = 0; i < at; i++) {
      const c = text[i]!;
      if (inComment) { if (c === "\n") inComment = false; }
      else if (inString) { if (c === "\\") i++; else if (c === '"') inString = false; }
      else if (c === ";") inComment = true;
      else if (c === '"') inString = true;
    }
    return !inString && !inComment;
  });
const lineStarts = (text: string): number[] => { const starts = [0]; for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1); return starts; };
/** The 1-based line and column of OFFSET in TEXT. */
const placeOf = (text: string, offset: number): { line: number; column: number } => {
  const starts = lineStarts(text);
  let line = 0;
  while (line + 1 < starts.length && starts[line + 1]! <= offset) line += 1;
  return { line: line + 1, column: offset - starts[line]! + 1 };
};
type Definition = { text: string; line: number; column: number };
/** The definition of NAME in TEXT as the tests read it themselves: the last `(defun NAME` of the file,
 *  whole; undefined when the file has none or when its form does not close. */
const defunIn = (text: string, name: string): Definition => {
  const starts = defunStarts(text, name);
  const start = starts.at(-1);
  if (start === undefined) throw new Error(`no (defun ${name} in the text`);
  const end = formEnd(text, start);
  if (end < 0) throw new Error(`the form of ${name} does not close`);
  return { text: text.slice(start, end), ...placeOf(text, start) };
};
const readCore = (path: string): string => readFileSync(join(CORE, path), "utf8");
type Answer = { origin: string; path?: string; line?: number; column?: number; text?: string; loaded?: string };
/** Check an answer of `help-definition-source` for a function NAME that a module of the core holds: its
 *  text is a slice of the file on disk that is one whole form defining NAME, at the line and the column
 *  it names; nothing later in the file defines NAME again; the text that was loaded is the file. */
const checkModuleAnswer = (answer: Answer, name: string, what: string): void => {
  const file = answer.path!;
  const content = readCore(file);
  expect({ what, keys: Object.keys(answer).sort() }).toEqual({ what, keys: ["column", "line", "loaded", "origin", "path", "text"] });
  expect({ what, origin: answer.origin }).toEqual({ what, origin: "core" });
  const start = lineStarts(content)[answer.line! - 1]! + answer.column! - 1;
  expect({ what, line: answer.line, startsWith: content.split("\n")[answer.line! - 1]?.slice(answer.column! - 1, answer.column! + 5) }).toEqual({ what, line: answer.line, startsWith: "(defun" });
  const end = start + answer.text!.length;
  expect({ what, name, sliceIsTheText: content.slice(start, end) === answer.text, wholeForm: formEnd(content, start) === end, loadedIsTheFile: answer.loaded === content }).toEqual({ what, name, sliceIsTheText: true, wholeForm: true, loadedIsTheFile: true });
  expect({ what, name, defines: new RegExp(`^\\(defun\\s+${escapeRe(name)}(?=[\\s()])`).test(answer.text!) }).toEqual({ what, name, defines: true });
  const later = defunStarts(content, name).filter((at) => at >= end);
  expect({ what, name, laterDefinitions: later.length }).toEqual({ what, name, laterDefinitions: 0 });
};

describe("SPEC-426 D-1: help-definition-source answers the definition that runs", () => {
  test("D-1 a function of a loaded module: where the definition is and its whole text", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`); // loads the module of the help
    const answer = sourceOf(ed, "help-follow") as Answer;
    checkModuleAnswer(answer, "help-follow", "help-follow");
    // the text and the place, read from the file by the scanner of the tests
    const file = readCore("commands/describe.tlisp");
    const expected = defunIn(file, "help-follow");
    expect({ path: answer.path, line: answer.line, column: answer.column }).toEqual({ path: "commands/describe.tlisp", line: expected.line, column: expected.column });
    expect(answer.text).toBe(expected.text);
    // by the public name of the module, and by the bare name: the same answer
    expect(sourceOf(ed, "editor/commands/describe/help-follow")).toEqual(answer);
    // a definition that is not at the first line of its form, and a module under a folder: read with the same scanner
    checkModuleAnswer(sourceOf(ed, "keymap-set-key") as Answer, "keymap-set-key", "keymap-set-key");
    checkModuleAnswer(sourceOf(ed, "editor/commands/eval/eval-buffer") as Answer, "eval-buffer", "eval-buffer");
    expect((sourceOf(ed, "keymap-set-key") as Answer).path).toBe("keymaps.tlisp");
  });

  test("D-1 a function of TypeScript: the origin alone, and nil for a name that is no function", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    for (const name of ["key-bind", "cursor-move", "editor-quit", "apropos-documentation-search"]) {
      expect({ name, answer: sourceOf(ed, name) }).toEqual({ name, answer: { origin: "typescript" } });
    }
    // the witness: these are functions a page describes, with a signature
    expect(evalRaw(ed, '(hashmap-get (describe-function-data "key-bind") "name")')).toBe("key-bind");
    expect(sourceOf(ed, "help-buffer-name")).toBeNull(); // a variable
    expect(sourceOf(ed, "no-such-name-426")).toBeNull();
    expect(sourceOf(ed, "defun")).toBeNull(); // a special form: no function value
  });

  test("D-1 a name that is not a string, a call with no argument and a call with two are errors", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    // the witness: the primitive is there (a builtin, called by its bare name), so the errors below are its own
    expect(String(evalRaw(ed, '(help-definition-source "help-follow")')).startsWith("ERROR")).toBe(false);
    for (const call of [`(help-definition-source)`, `(help-definition-source "help-follow" 1)`, `(help-definition-source 42)`, `(help-definition-source 'help-follow)`, `(help-definition-source nil)`]) {
      const answer = String(evalRaw(ed, call));
      expect({ call, error: answer.startsWith("ERROR ") }).toEqual({ call, error: true });
      expect({ call, answer }).not.toMatchObject({ call, answer: "ERROR UndefinedSymbol: Undefined symbol: help-definition-source" });
    }
  });

  test("D-1 the page of a function of TypeScript says so, and no text", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "key-bind")`);
    const text = helpText(ed);
    const at = text.split("\n").indexOf(TYPESCRIPT);
    expect(at).toBeGreaterThan(0);
    // the line of Source, an empty line, and the title of the next section: nothing between
    expect(text.split("\n").slice(at, at + 2)).toEqual([TYPESCRIPT, ""]);
    expect(text.split("\n")[at + 2]).toMatch(/^— .*—$/);
    expect(text.split("\n")[at + 2]).not.toBe("— Source —");
  });

  test("D-1 a macro value with a definition location answers its form, like a function; without one, nil", async () => {
    const ed = await started();
    executeTlisp(ed, '(defmacro probe-426-macro (x) (list (quote +) x 1))');
    // since SPEC-428 (#428) a macro keeps its definition location, as a function does (RFC-052, 6.5): this one was
    // evaluated live, so the primitive answers its form and the text that was evaluated
    const live = "(defmacro probe-426-macro (x) (list (quote +) x 1))";
    expect(sourceOf(ed, "probe-426-macro")).toEqual({ origin: "string", text: live, line: 1, column: 1, loaded: live });
    const macro = (ed.getInterpreter().globalEnv.lookup("probe-426-macro") ?? ed.getInterpreter().builtinsEnv.lookup("probe-426-macro")) as { definitionLocation?: unknown };
    expect(macro).toBeDefined(); // the witness: the macro value is found under its name
    const revision: SourceRevision = { identity: { module: "<string>", origin: "string", location: "<string>" }, text: "(defvar probe-426-before 1)\n(defmacro probe-426-macro (x) (list (quote +) x 1))\n" };
    // a macro value that keeps no definition location answers nil
    macro.definitionLocation = undefined;
    expect(sourceOf(ed, "probe-426-macro")).toBeNull();
    macro.definitionLocation = { line: 1, column: revision.text.split("\n")[1]!.indexOf("probe-426-macro"), source: revision }; // the token of the name
    expect(sourceOf(ed, "probe-426-macro")).toEqual({
      origin: "string",
      text: "(defmacro probe-426-macro (x) (list (quote +) x 1))",
      line: 2,
      column: 1,
      loaded: revision.text,
    });
  });
});

describe("SPEC-426 D-2: the definition that runs is the one the page shows (6.2, M3)", () => {
  const LIVE_ONE = '(defun rfc052-live-one (name) "Say hello to NAME." (interactive) (message (concat "Hello " name)))';

  test("D-2 a defun typed in the scratch buffer and evaluated there: its docstring, its whole text, and the line that says no file holds it", async () => {
    const ed = await started();
    const typed = `(defvar probe-426-typed-before 1)\n\n${LIVE_ONE}\n\n(message "typed last")\n`;
    typeInScratch(ed, typed);
    executeTlisp(ed, "(eval-buffer)");
    const answer = sourceOf(ed, "rfc052-live-one") as Answer;
    expect(answer).toEqual({ origin: "string", text: LIVE_ONE, line: 3, column: 1, loaded: typed });
    executeTlisp(ed, `(${D}/describe-function "rfc052-live-one")`);
    const text = helpText(ed);
    const lines = text.split("\n");
    expect(lines[0]).toBe("Function: rfc052-live-one");
    expect(lines).toContain("Say hello to NAME.");
    const at = lines.indexOf(LIVE);
    expect(at).toBeGreaterThan(0);
    expect(lines.slice(at, at + 3)).toEqual([LIVE, "", LIVE_ONE]);
    expect(text).not.toContain("describe.tlisp");
  });

  test("D-2 a function redefined live (apropos): the docstring and the definition are those of the new definition, and the old text is gone", async () => {
    const ed = await started();
    // the page before: the definition of the module
    executeTlisp(ed, `(${D}/describe-function "apropos")`);
    const before = helpText(ed);
    expect(before.split("\n").find((l) => l.startsWith(SOURCE))).toMatch(/^— Source —  commands\/describe\.tlisp:\d+$/);
    expect(before).toContain("(defun apropos ()");
    const typed = `(defun apropos () "A docstring written live." (interactive) (message "l"))\n`;
    typeInScratch(ed, typed);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, `(${D}/describe-function "apropos")`);
    const text = helpText(ed);
    const lines = text.split("\n");
    expect(lines[0]).toBe("Function: apropos");
    expect(lines).toContain("A docstring written live.");
    expect(lines).not.toContain("Prompt for a regex and list matching command/function names in *Help*.");
    const at = lines.indexOf(LIVE);
    expect(at).toBeGreaterThan(0);
    expect(lines.slice(at, at + 3)).toEqual([LIVE, "", "(defun apropos () \"A docstring written live.\" (interactive) (message \"l\"))"]);
    expect(text).not.toContain("apropos--render-empty");
    expect(text).not.toContain("describe.tlisp");
  });

  test("D-2 a redefinition without a docstring: the page says there is no documentation, as it does for a function that has none", async () => {
    const ed = await started();
    typeInScratch(ed, '(defun apropos () (interactive) (message "l"))\n');
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, `(${D}/describe-function "apropos")`);
    const lines = helpText(ed).split("\n");
    // apropos has no entry in the hand-written table: the page says so, as on main for a function without a docstring
    expect(lines).toContain("No documentation available");
    expect(lines).not.toContain("Prompt for a regex");
    expect(lines[lines.indexOf(LIVE) + 2]).toBe('(defun apropos () (interactive) (message "l"))');
  });

  test("D-2 the answer and the page change no buffer, no mode and no cursor", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, "(cursor-move 4 2)");
    const before = [evalRaw(ed, "(buffer-current)"), evalRaw(ed, "(editor-mode)"), evalRaw(ed, "(list (cursor-line) (cursor-column))"), evalRaw(ed, "(buffer-list)"), evalRaw(ed, "(buffer-text)")];
    for (const call of [`(help-definition-source "help-follow")`, `(help-definition-source "key-bind")`, `(${D}/help-function-text "help-follow")`, `(${D}/help-function-text "no-such-name-426")`]) {
      expect(String(evalRaw(ed, call)).startsWith("ERROR")).toBe(false);
      expect([evalRaw(ed, "(buffer-current)"), evalRaw(ed, "(editor-mode)"), evalRaw(ed, "(list (cursor-line) (cursor-column))"), evalRaw(ed, "(buffer-list)"), evalRaw(ed, "(buffer-text)")]).toEqual(before);
    }
  });
});

describe("SPEC-426 D-3 (M2): every function of every module of the tree answers its own definition", () => {
  test("D-3 the walk: every module of the tree loads; every function of every loaded module has one outcome, and each definition lies in a file; every (defun of every file was walked", async () => {
    const ed = await started();
    const interp = ed.getInterpreter() as unknown as { builtinsEnv: { lookup: (name: string) => unknown }; moduleRegistry: { listModules: () => { name: string; state: string; exports: Set<string>; env: { bindings: Map<string, { type: string; definitionLocation?: { source?: SourceRevision } }> } }[] } };
    const walk = (dir: string, out: string[] = []): string[] => {
      for (const entry of readdirSync(dir).sort()) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) walk(path, out);
        else if (path.endsWith(".tlisp")) out.push(path);
      }
      return out;
    };
    const notLoaded: string[] = [];
    const modules = new Set<string>();
    /** The files that declare a module, by the name they declare: the population of the walk is read from them. */
    const declared = new Map<string, string>();
    for (const file of walk(CORE)) {
      const name = readFileSync(file, "utf8").match(/\(\s*defmodule\s+([^\s()]+)/)?.[1];
      if (name === undefined || modules.has(name)) continue;
      modules.add(name);
      declared.set(name, file);
      const result = ed.getInterpreter().execute(`(require-module "${name}")`) as { _tag: string; left?: { message: string } };
      if (result._tag !== "Right") notLoaded.push(`${name}: ${result.left?.message}`);
    }
    const records = interp.moduleRegistry.listModules().filter((record) => record.state === "loaded");
    console.log(`D-3: ${modules.size} modules declared under src/tlisp/core, ${records.length} loaded; not loaded: ${JSON.stringify(notLoaded)}`);
    // every module of the tree loads, and each is one of the loaded records
    expect(notLoaded).toEqual([]);
    expect(records.map((record) => record.name).filter((name) => modules.has(name)).sort()).toEqual([...modules].sort());

    // the population: every function binding of every loaded module, counted before anything is left out
    const population = records.flatMap((record) => [...record.env.bindings].filter(([, value]) => value.type === "function").map(([name]) => ({ record, name })));
    expect(population.length).toBeGreaterThan(2000);
    const outcomes: { checked: string[]; builtinWon: string[]; notDescribed: string[] } = { checked: [], builtinWon: [], notDescribed: [] };
    const files = new Set<string>();
    for (const { record, name } of population) {
      const value = record.env.bindings.get(name)!;
      const what = `${record.name}/${name}`;
      const key = `${record.name}::${name}`;
      // a function of a module keeps the revision it was defined in: one that does not is a failure, not a function left out
      expect({ what, keepsItsSource: value.definitionLocation?.source !== undefined }).toEqual({ what, keepsItsSource: true });
      const isExported = record.exports.has(name);
      const answer = sourceOf(ed, isExported ? `${record.name}/${name}` : name) as Answer | null;
      if (answer?.origin === "typescript") {
        // a name a function of TypeScript shares: the builtin is found first, for a function only its module defines
        expect({ what, builtin: interp.builtinsEnv.lookup(name) !== undefined }).toEqual({ what, builtin: true });
        expect(isExported).toBe(false);
        outcomes.builtinWon.push(key);
        continue;
      }
      if (answer === null) {
        // not described, and rightly: more than one loaded module defines the name and none exports it, or a
        // variable of the global chain holds the name (the resolver answers that value)
        const definers = records.filter((other) => other.env.bindings.get(name)?.type === "function" && !other.exports.has(name)).length;
        const shadow = (ed.getInterpreter().globalEnv.lookup(name) as { type?: string } | undefined)?.type;
        expect({ what, reason: definers > 1 || (shadow !== undefined && shadow !== "function") }).toEqual({ what, reason: true });
        outcomes.notDescribed.push(key);
        continue;
      }
      // the page of every other function of a module of the core comes from a module that was loaded
      expect({ what, origin: answer.origin, path: answer.path !== undefined }).toEqual({ what, origin: "core", path: true });
      // the definition lies in the file of the module, or in the file of another module that defines the same
      // name when that one is found first (a function only its module defines, by its bare name)
      checkModuleAnswer(answer, name, what);
      files.add(answer.path!);
      outcomes.checked.push(key);
    }
    // every function of the population has one outcome: none was left out on the way
    expect(outcomes.checked.length + outcomes.builtinWon.length + outcomes.notDescribed.length).toBe(population.length);
    console.log(`D-3: ${population.length} functions in the loaded modules: ${outcomes.checked.length} answer their definition in a file (${files.size} files), ${outcomes.notDescribed.length} are not described (more than one module defines them), ${outcomes.builtinWon.length} names a builtin wins`);

    // the population read another way, by the scanner of the tests: every form `(defun NAME` at the first column of
    // the file of a loaded module is a function of that module, and was walked under that module's name
    const walkedIn = new Map<string, Set<string>>();
    for (const what of [...outcomes.checked, ...outcomes.notDescribed, ...outcomes.builtinWon]) {
      const [module, name] = what.split("::");
      walkedIn.set(module!, (walkedIn.get(module!) ?? new Set()).add(name!));
    }
    const notWalked: string[] = [];
    let declaredFunctions = 0;
    for (const [name, file] of declared) {
      const content = readFileSync(file, "utf8");
      for (const match of content.matchAll(/^(?:\(defun\s+([^\s()]+))/gm)) {
        declaredFunctions++;
        if (!walkedIn.get(name)?.has(match[1]!)) notWalked.push(`${name}/${match[1]} (${file})`);
      }
    }
    expect(declaredFunctions).toBeGreaterThan(1000);
    // a defun that no loaded module binds is written in the file outside its module, at the global scope: the same check
    const globals: string[] = [];
    let bound = 0;
    for (const [name, file] of declared) {
      for (const match of readFileSync(file, "utf8").matchAll(/^(?:\(defun\s+([^\s()]+))/gm)) {
        if (walkedIn.get(name)?.has(match[1]!)) { bound++; continue; }
        checkModuleAnswer(sourceOf(ed, match[1]!) as Answer, match[1]!, `${name}/${match[1]} (global, ${file})`);
        globals.push(`${name}/${match[1]}`);
      }
    }
    console.log(`D-3: ${declaredFunctions} forms (defun at the first column of the files: ${bound} bound by their module, ${globals.length} defined at the global scope)`);
    expect(bound + globals.length).toBe(declaredFunctions);
    expect(notWalked.map((entry) => entry.replace(/ \(.*$/, ""))).toEqual(globals);
  }, 240_000);
});

describe("SPEC-426 D-4: a function that only its module defines is described (decision 8)", () => {
  const MODULES = [
    ["probe-426/a", ["probe-426-exported"], '(defun probe-426-only-in-a (x) "Only in a." (interactive) (+ x 1)) (defun probe-426-shared () "Shared, private in a.") (defun probe-426-exported () "Exported by a.")'],
    ["probe-426/b", ["probe-426-exported-elsewhere"], '(defun probe-426-shared () "Shared, private in b.") (defun probe-426-exported-elsewhere () "Exported by b.")'],
  ] as const;
  const load = (ed: Editor): void => {
    for (const [name, exports, body] of MODULES) {
      executeTlisp(ed, `(editor-eval-tlisp ${JSON.stringify(`(defmodule ${name} (export ${exports.join(" ")}) ${body})`)})`);
    }
  };

  test("D-4 the help finds it: its page, its docstring, its definition, with the name of its module", async () => {
    const ed = await started();
    load(ed);
    const data = evalRaw(ed, '(describe-function-data "probe-426-only-in-a")') as { name: string; docstring: string; module?: string; signature: string };
    expect(data).toMatchObject({ name: "probe-426-only-in-a", docstring: "Only in a.", module: "probe-426/a" });
    expect(data.signature).toBe("probe-426-only-in-a (x) — from module probe-426/a");
    const answer = sourceOf(ed, "probe-426-only-in-a") as Answer;
    expect(answer.text).toBe('(defun probe-426-only-in-a (x) "Only in a." (interactive) (+ x 1))');
    expect(answer.line).toBe(1);
    executeTlisp(ed, '(describe-function "probe-426-only-in-a")');
    const lines = helpText(ed).split("\n");
    // its name is not in brackets in its signature: help-linkify knows the names of the exports only (the names a
    // page of another function puts in brackets are those of RFC-052, 6.4)
    expect(lines.slice(0, 3)).toEqual(["Function: probe-426-only-in-a", "", "probe-426-only-in-a (x) — from module probe-426/a"]);
    // (RFC-054, M10: the module is said once, in the line of the signature; the line "From module:" is gone from the page of a function)
    expect(lines.filter((line) => line.includes("probe-426/a"))).toEqual(["probe-426-only-in-a (x) — from module probe-426/a"]);
    expect(lines[lines.indexOf(LIVE) + 2]).toBe(answer.text);
  });

  test("D-4 a key and M-x do not reach it: a command that runs the name fails as before, and the list of M-x does not hold it", async () => {
    const ed = await started();
    load(ed);
    const run = ed.executeCommand("(probe-426-only-in-a 1)") as { _tag?: string; left?: { message: string } };
    expect({ tag: run?._tag, message: run?.left?.message }).toEqual({ tag: "Left", message: "Undefined symbol: probe-426-only-in-a" });
    const names = (evalRaw(ed, "(callable-command-details)") as { name: string }[]).map((entry) => entry.name);
    expect(names).not.toContain("probe-426-only-in-a");
    expect(names).toContain("probe-426-exported");
  });

  test("D-4 when two modules define the name and none exports it, it is not described; a function of a module that failed to load is not found", async () => {
    const ed = await started();
    load(ed);
    expect(evalRaw(ed, '(describe-function-data "probe-426-shared")')).toBeNull();
    expect(sourceOf(ed, "probe-426-shared")).toBeNull();
    executeTlisp(ed, '(describe-function "probe-426-shared")');
    expect(helpText(ed)).toBe("Function: probe-426-shared\n\nprobe-426-shared is not defined.");
    // a module that failed to load is not a loaded module: its functions are not found
    executeTlisp(ed, '(editor-eval-tlisp "(defmodule probe-426/failed (export probe-426-of-failed) (defun probe-426-of-failed () 1) (undefined-function-426))")');
    expect(sourceOf(ed, "probe-426-of-failed")).toBeNull();
  });
});

describe("SPEC-426 D-5: a file that the editor read names itself", () => {
  test("D-5 the functions of keymaps.tlisp, which the editor reads as a file: the origin core, its path, its line", async () => {
    const ed = await started();
    const answer = sourceOf(ed, "keymap-register") as Answer;
    const expected = defunIn(readCore("keymaps.tlisp"), "keymap-register");
    expect({ path: answer.path, line: answer.line, column: answer.column, text: answer.text, loaded: answer.loaded === readCore("keymaps.tlisp") }).toEqual({ path: "keymaps.tlisp", line: expected.line, column: expected.column, text: expected.text, loaded: true });
    expect(answer.origin).toBe("core");
    // the revision the editor made for the file it read: its origin, its path, and the name the page writes
    const record = (ed.getInterpreter() as unknown as { moduleRegistry: { listModules: () => { name: string; env: { bindings: Map<string, { definitionLocation: { source: { identity: unknown } } }> } }[] } }).moduleRegistry.listModules().find((r) => r.name === "editor/keymaps");
    expect(record?.env.bindings.get("keymap-register")?.definitionLocation.source.identity).toEqual({ module: "keymaps.tlisp", origin: "core", location: join(CORE, "keymaps.tlisp") });
    executeTlisp(ed, '(describe-function "keymap-register")');
    expect(helpText(ed).split("\n")).toContain(`${SOURCE}  keymaps.tlisp:${expected.line}`);
    // on main this page said nothing of a source: the file was read as a text with no name
    expect(sourceOf(ed, "key-bind")).toEqual({ origin: "typescript" }); // the witness: a builtin is told apart from these
  });

  test("D-5 a function of the init file: the origin user, the path of the file, its line", async () => {
    const home = mkdtempSync(join(tmpdir(), "i426-init-"));
    const init = join(home, "init.tlisp");
    writeFileSync(init, `(defvar probe-426-init-var 1)\n(defun probe-426-from-init () "Defined in the init file." (interactive) (message "from init"))\n`);
    const previous = process.env.HOME;
    process.env.HOME = home;
    let fixture: EditorFixture | undefined;
    try {
      fixture = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt", initFilePath: init, start: false });
      // the mock filesystem of the tests reads no real file: the init file is put into it before the editor starts
      await fixture.filesystem.writeFile(init, readFileSync(init, "utf8"));
      const editor = fixture.editor;
      await editor.start();
      const ed = editor;
      expect(evalRaw(ed, "probe-426-init-var")).toBe(1); // the witness: the init file was evaluated
      const answer = sourceOf(ed, "probe-426-from-init") as Answer;
      expect(answer).toEqual({ origin: "user", path: init, line: 2, column: 1, text: '(defun probe-426-from-init () "Defined in the init file." (interactive) (message "from init"))', loaded: readFileSync(init, "utf8") });
      executeTlisp(ed, '(describe-function "probe-426-from-init")');
      expect(helpText(ed).split("\n")).toContain(`${SOURCE}  ${init}:2`);
    } finally {
      fixture?.dispose();
      if (previous !== undefined) process.env.HOME = previous;
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe("SPEC-426 D-6: the page of a function", () => {
  test("D-6 the page of help-follow: the line of Source with the file and the line, then the whole definition", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    const text = helpText(ed);
    const expected = defunIn(readCore("commands/describe.tlisp"), "help-follow");
    // every line of the page, read by itself: the docstring, the binding, the module, the source, the sections
    expect(text).toBe([
      "Function: help-follow",
      "",
      "[help-follow] () — from module editor/commands/describe",
      "",
      // the docstring of help-follow: four lines since SPEC-445 (#445)
      "Describe the symbol at point in *Help* and push onto history. On the page",
      "of a mode, only a name in brackets is followed: a cell that is no link (the",
      "name of a minor mode, `Prefix', `Unnamed action') says so.",
      // the fourth line since RFC-054 (#447): the page shows the keys of a command, so the docstring no longer says where it is bound
      "In another page, a name in brackets or the word at the cursor is followed.",
      // (RFC-054, M10: no line "From module:"; the signature above says the module)
      "",
      `${SOURCE}  commands/describe.tlisp:${expected.line}`,
      "",
      ...expected.text.split("\n"),
      "",
      "— Key bindings —",
      "Enter",
      "",
      "— References —",
      "editor/commands/describe",
    ].join("\n"));
    // and the same text for a program
    expect(evalRaw(ed, "(help-function-text \"help-follow\")")).toBe(text);
  });

  test("D-6 a long definition is not cut at six lines: the last line of the definition is on the page", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-variable-page-fit")`);
    const expected = defunIn(readCore("commands/describe.tlisp"), "help-variable-page-fit");
    expect(expected.text.split("\n").length).toBeGreaterThan(7); // the witness: the excerpt of main stopped at six lines
    const lines = helpText(ed).split("\n");
    const at = lines.indexOf(`${SOURCE}  commands/describe.tlisp:${expected.line}`);
    expect(lines.slice(at + 2, at + 2 + expected.text.split("\n").length)).toEqual(expected.text.split("\n"));
  });
});

describe("SPEC-426 D-7: the faces of the line of Source", () => {
  const HEADING = { bold: true };
  const PATH = { fg: "#61afef", underline: true };
  const spansOf = (editor: Editor): FaceSpans => {
    const spans = (editor.getState() as { faceSpans?: FaceSpans }).faceSpans;
    if (!spans) throw new Error("the state of the editor has no faceSpans");
    return spans;
  };
  const styleAt = (spans: FaceSpans, line: number, column: number): unknown => spans[line]?.find((s) => s.start <= column && column < s.end)?.style;

  test("D-7 a definition a module holds: the title of the line is bold, the path and the line number blue and underlined, the spaces between and the definition without a face", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    const spans = spansOf(ed);
    const n = count(ed);
    const at = Array.from({ length: n }, (_, i) => i).find((i) => line(ed, i).startsWith(`${SOURCE}  `))!;
    const text = line(ed, at);
    expect(text).toMatch(/^— Source —  commands\/describe\.tlisp:\d+$/);
    expect(text.slice(12)).toMatch(/^commands\/describe\.tlisp:\d+$/);
    expect([0, 9].map((c) => styleAt(spans, at, c))).toEqual([HEADING, HEADING]);
    expect([10, 11].map((c) => styleAt(spans, at, c))).toEqual([undefined, undefined]);
    expect([12, text.length - 1].map((c) => styleAt(spans, at, c))).toEqual([PATH, PATH]);
    // the definition and the lines around it have no face
    for (let i = at + 1; i < n; i++) {
      if (line(ed, i) === "— Key bindings —") break;
      expect({ line: i, spans: spans[i] ?? [] }).toEqual({ line: i, spans: [] });
    }
  });

  test("D-7 a definition made live and a function of TypeScript: the title is bold; the words after it have no face", async () => {
    const ed = await started();
    typeInScratch(ed, "(defun rfc052-live-two () 1)\n");
    executeTlisp(ed, "(eval-buffer)");
    for (const [name, sourceLine] of [["rfc052-live-two", LIVE], ["key-bind", TYPESCRIPT]] as const) {
      executeTlisp(ed, `(${D}/describe-function "${name}")`);
      const spans = spansOf(ed);
      const at = Array.from({ length: count(ed) }, (_, i) => i).find((i) => line(ed, i) === sourceLine)!;
      expect(at).toBeGreaterThan(0);
      expect([0, 9].map((c) => styleAt(spans, at, c))).toEqual([HEADING, HEADING]);
      expect(spans[at]!.filter((s) => s.start >= 10)).toEqual([]);
    }
  });

  test("D-7 a page of a variable keeps its faces: the title of Source on a line of its own, the path under it", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`);
    const spans = spansOf(ed);
    const source = Array.from({ length: count(ed) }, (_, i) => i).find((i) => line(ed, i) === SOURCE)!;
    expect(source).toBeGreaterThan(0);
    expect(styleAt(spans, source, 0)).toEqual(HEADING);
    expect(styleAt(spans, source + 1, 0)).toEqual(PATH);
    // the same page shown again from the history has the faces of the function page
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("l");
    expect(line(ed, 0)).toBe("Function: help-follow");
    const at = Array.from({ length: count(ed) }, (_, i) => i).find((i) => line(ed, i).startsWith(`${SOURCE}  `))!;
    expect([styleAt(spansOf(ed), at, 0), styleAt(spansOf(ed), at, 12)]).toEqual([HEADING, PATH]);
  });
});

describe("SPEC-426 D-8: the key s (decision 1, M10)", () => {
  test("D-8 on the page of help-follow: a read-only buffer with the text that was loaded, the cursor on the definition", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, "(cursor-move 4 3)");
    expect(evalRaw(ed, "(buffer-list)")).not.toContain("*Source: commands/describe.tlisp*");
    const answer = await ed.handleKey("s");
    expect(String(answer)).not.toContain("ERROR");
    const expected = defunIn(readCore("commands/describe.tlisp"), "help-follow");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp*");
    expect(evalRaw(ed, "(buffer-read-only-p)")).toBe(true);
    expect(evalRaw(ed, "(buffer-read-only-p \"*Source: commands/describe.tlisp*\")")).toBe(true);
    expect(evalRaw(ed, "(major-mode-get)")).toBe("help-source");
    expect(evalRaw(ed, "(editor-mode)")).toBe("normal");
    expect([evalRaw(ed, "(cursor-line)"), evalRaw(ed, "(cursor-column)")]).toEqual([expected.line - 1, expected.column - 1]);
    expect(evalRaw(ed, "(viewport-top-get)")).toBe(expected.line - 1); // the definition is the first line of the window
    expect(evalRaw(ed, "(buffer-filename)")).toBeNull(); // the buffer has no file: s never opens the file on disk
    const text = bufferText(ed);
    expect(text).toBe(readCore("commands/describe.tlisp"));
    expect(text.split("\n")[expected.line - 1]).toBe(expected.text.split("\n")[0]);
    // read-only: the keys of editing change nothing, in the normal mode and in the insert mode
    for (const key of ["x", "d", "d", "p", "J", "r", "z", ">", ">"]) await ed.handleKey(key);
    expect({ buffer: evalRaw(ed, "(buffer-current)"), mode: evalRaw(ed, "(editor-mode)") }).toEqual({ buffer: "*Source: commands/describe.tlisp*", mode: "normal" });
    expect(bufferText(ed)).toBe(text);
    await ed.handleKey("i");
    expect(evalRaw(ed, "(editor-mode)")).toBe("insert"); // the witness: the editor is in the insert mode
    for (const ch of "typed into a read-only buffer") await ed.handleKey(ch);
    await ed.handleKey("Escape"); // the insert mode leaves to the normal mode: the buffer is still the source
    expect({ buffer: evalRaw(ed, "(buffer-current)"), text: bufferText(ed) }).toEqual({ buffer: "*Source: commands/describe.tlisp*", text });
  });

  test("D-8 q in the source buffer returns to the page, the cursor where it was", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, "(cursor-move 4 5)");
    expect(evalRaw(ed, "(list (cursor-line) (cursor-column))")).toEqual([4, 5]); // the witness: the cursor is where the test put it
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp*");
    await ed.handleKey("q");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
    expect(evalRaw(ed, "(major-mode-get)")).toBe("help");
    expect([evalRaw(ed, "(cursor-line)"), evalRaw(ed, "(cursor-column)")]).toEqual([4, 5]);
    expect(evalRaw(ed, "(viewport-top-get)")).toBe(0); // the page is shown from its first line, as it was
    expect(line(ed, 0)).toBe("Function: help-follow");
    // Escape does the same
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp*");
    await ed.handleKey("Escape");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
    // a page that was scrolled before s is shown again from the same first line
    executeTlisp(ed, "(viewport-top-set 3)");
    await ed.handleKey("s");
    expect(evalRaw(ed, "(viewport-top-get)")).toBeGreaterThan(3); // the witness: s moved the top to the definition
    await ed.handleKey("q");
    expect({ buffer: evalRaw(ed, "(buffer-current)"), top: evalRaw(ed, "(viewport-top-get)") }).toEqual({ buffer: "*Help*", top: 3 });
    executeTlisp(ed, "(cursor-move 0 0)");
    // and from the page, q leaves the help as before: for the buffer the help was opened from
    await ed.handleKey("q");
    expect(evalRaw(ed, "(buffer-current)")).toBe("a.txt");
  });

  test("D-8 s again on another function of the same module: the same buffer, not a second one, the cursor on that definition", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    await ed.handleKey("s");
    await ed.handleKey("q");
    executeTlisp(ed, `(${D}/describe-function "help-list-section")`);
    await ed.handleKey("s");
    const expected = defunIn(readCore("commands/describe.tlisp"), "help-list-section");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp*");
    expect([evalRaw(ed, "(cursor-line)"), evalRaw(ed, "(cursor-column)")]).toEqual([expected.line - 1, expected.column - 1]);
    expect((evalRaw(ed, "(buffer-list)") as string[]).filter((name) => name.startsWith("*Source:"))).toEqual(["*Source: commands/describe.tlisp*"]);
    expect(bufferText(ed)).toBe(readCore("commands/describe.tlisp"));
  });

  test("D-8 on the page of a definition made live: a buffer with the whole text that was evaluated, the cursor on the definition", async () => {
    const ed = await started();
    const typed = `(defvar probe-426-before 1)\n(defun rfc052-live-three () "Made live." (interactive) (message "three"))\n(message "last")\n`;
    typeInScratch(ed, typed);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(describe-function "rfc052-live-three")');
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live*");
    expect(evalRaw(ed, "(buffer-read-only-p)")).toBe(true);
    expect(evalRaw(ed, "(major-mode-get)")).toBe("help-source");
    expect([evalRaw(ed, "(cursor-line)"), evalRaw(ed, "(cursor-column)")]).toEqual([1, 0]);
    expect(bufferText(ed)).toBe(typed);
    expect(evalRaw(ed, "(buffer-filename)")).toBeNull();
    // another live definition: the same buffer, the other text
    executeTlisp(ed, '(editor-eval-tlisp "(defun rfc052-live-four () \\"Also live.\\")")');
    executeTlisp(ed, '(describe-function "rfc052-live-four")');
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live*");
    expect(bufferText(ed)).toBe('(defun rfc052-live-four () "Also live.")');
    expect([evalRaw(ed, "(cursor-line)"), evalRaw(ed, "(cursor-column)")]).toEqual([0, 0]);
    await ed.handleKey("q");
    expect(line(ed, 0)).toBe("Function: rfc052-live-four");
  });

  test("D-8 where s opens nothing: a function of TypeScript, a name that is not defined, and the pages of the other tools — a message, and the buffer stays", async () => {
    const ed = await started();
    const status = (): string => String(ed.getState().statusMessage ?? "");
    const pages: [string, string, string][] = [
      ["a function of TypeScript", `(${D}/describe-function "key-bind")`, "No text to open for key-bind: it is a function of TypeScript"],
      ["a name that is not defined", `(${D}/describe-function "no-such-name-426")`, "No text to open for no-such-name-426: the editor kept no definition of it"],
      // since SPEC-428 (#428) a special form has its page, as a macro has: it is a page no definition of a function was written from
      ["a special form", `(${D}/describe-function "defun")`, "This page has no definition of a function: s opens the text that was loaded"],
      ["a variable", `(${D}/describe-variable "help-buffer-name")`, "This page has no definition of a function: s opens the text that was loaded"],
      ["a key", `(${D}/describe-key "j")`, "This page has no definition of a function: s opens the text that was loaded"],
      // since SPEC-445 (#445) the page of the mode is the page of the buffer that is current and takes no argument
      ["a mode", `(${D}/describe-mode)`, "This page has no definition of a function: s opens the text that was loaded"],
      ["apropos", `(${D}/apropos-run "window")`, "This page has no definition of a function: s opens the text that was loaded"],
    ];
    for (const [page, show, message] of pages) {
      executeTlisp(ed, show);
      const before = [evalRaw(ed, "(buffer-current)"), evalRaw(ed, "(buffer-list)"), bufferText(ed), evalRaw(ed, "(list (cursor-line) (cursor-column))")];
      await ed.handleKey("s");
      expect({ page, buffer: evalRaw(ed, "(buffer-current)"), status: status() }).toEqual({ page, buffer: before[0], status: message });
      expect([evalRaw(ed, "(buffer-list)"), bufferText(ed), evalRaw(ed, "(list (cursor-line) (cursor-column))")]).toEqual(before.slice(1));
    }
    expect((evalRaw(ed, "(buffer-list)") as string[]).filter((name) => name.startsWith("*Source:"))).toEqual([]);
  });

  test("D-8 a page come back by l and r gives s that page; a page of another tool after a function page gives s nothing", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, `(${D}/describe-function "key-bind")`); // a function of TypeScript: s opens nothing
    executeTlisp(ed, `(${D}/describe-variable "help-buffer-name")`);
    await ed.handleKey("s"); // on the page of the variable
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
    await ed.handleKey("l"); // the page of key-bind
    expect(line(ed, 0)).toBe("Function: key-bind");
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
    await ed.handleKey("l"); // the page of help-follow
    expect(line(ed, 0)).toBe("Function: help-follow");
    const before = evalRaw(ed, "(editor/commands/describe/help-history-length)");
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp*");
    expect(count(ed)).toBe(readCore("commands/describe.tlisp").split("\n").length);
    await ed.handleKey("q");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
    expect(evalRaw(ed, "(editor/commands/describe/help-history-length)")).toBe(before); // s adds no page to the history
    await ed.handleKey("r"); // forward: the page of key-bind again
    expect(line(ed, 0)).toBe("Function: key-bind");
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
  });

  test("D-8 help-source-bury by M-x outside the source buffer buries nothing", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    await ed.handleKey("q"); // leaves the help: a.txt is shown
    expect(evalRaw(ed, "(buffer-current)")).toBe("a.txt");
    const before = [evalRaw(ed, "(buffer-current)"), evalRaw(ed, "(editor-mode)"), [...(evalRaw(ed, "(buffer-list)") as string[])].sort()];
    executeTlisp(ed, "(editor/commands/describe/help-source-bury)");
    expect([evalRaw(ed, "(buffer-current)"), evalRaw(ed, "(editor-mode)"), [...(evalRaw(ed, "(buffer-list)") as string[])].sort()]).toEqual(before);
    expect(String(ed.getState().statusMessage ?? "")).toBe("This is not the source of a definition: q or Escape leaves it from that buffer");
  });

  test("D-8 the two commands of the key are commands of M-x with a docstring; the mode of the source buffer is registered", async () => {
    const ed = await started();
    const names = (evalRaw(ed, "(callable-command-details t)") as { name: string; documentation: string }[]).filter((entry) => entry.name.startsWith("help-view-source") || entry.name.startsWith("help-source-bury"));
    expect(names.map((entry) => [entry.name, entry.documentation.length > 0])).toEqual([["help-source-bury", true], ["help-view-source", true]]);
    expect(evalRaw(ed, '(member "help-source" (major-mode-list))')).not.toBeNull();
    expect(evalRaw(ed, '(major-mode-description "help-source")')).toBe("Read-only text that was loaded, opened by s in the help — q or Escape returns to the page");
  });
});

describe("SPEC-426 D-10: the page of a mode has the entries of the keys this spec binds", () => {
  test("D-10 on the page of a mode: s, q and Escape for the help-source mode, each with the first sentence of the docstring of its command (SPEC-445: one row a key that acts)", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`); // the page of a mode names the major mode of the buffer shown: *Help*
    /** The row of a key on the page of a mode since SPEC-445 (#445): the key, its command in brackets and the first
     *  sentence of the docstring of the command. Before it the entry was `KEY  →  [(COMMAND)]  ; …` and the whole docstring. */
    const firstSentence = (text: string): string => { const joined = text.split("\n").map((line) => line.trim()).join(" "); const at = joined.search(/[.!?]( |$)/); return at < 0 ? joined : joined.slice(0, at + 1); };
    const rowOf = (lines: string[], key: string, command: string): string => {
      const doc = String(evalRaw(ed, `(documentation '${command})`));
      expect(doc).not.toContain("No documentation"); // the witness: the command has a docstring
      const rows = lines.filter((line) => line.startsWith(`  ${key} `) && line.includes(`[${command}]`));
      expect({ key, command, rows: rows.length }).toEqual({ key, command, rows: 1 }); // one row a key
      expect({ key, command, sentence: rows[0]!.slice(rows[0]!.indexOf("]") + 5) }).toEqual({ key, command, sentence: firstSentence(doc) });
      return rows[0]!;
    };
    // in *Help* (the major mode help) the key s opens the source; q and Escape are those of the help buffer
    executeTlisp(ed, `(${D}/describe-mode)`);
    const help = helpText(ed).split("\n");
    for (const [key, command] of [["s", "help-view-source"], ["q", "help-bury"], ["Escape", "help-escape"]] as const) // (RFC-054, O-6: Escape leaves the search of a page first) rowOf(help, key, command);
    // the keys `s` of other modes that do not act in a help buffer are on no row (the decision of the user: only the keys that act)
    expect(help.filter((line) => /\[(man-search|help-source-bury)\]/.test(line))).toEqual([]);
    expect(help.some((line) => line.startsWith("  s ") && line.includes("vim-delete-char"))).toBe(false);
    // in the buffer of the source (the major mode help-source; s opens it from the page of a function): the two
    // keys this spec binds there, q and Escape; the key s there is the substitute of the state, on one row
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("s");
    expect(evalRaw(ed, "(major-mode-get)")).toBe("help-source");
    executeTlisp(ed, `(${D}/describe-mode)`);
    const source = helpText(ed).split("\n");
    expect(source[0]).toBe("Mode: help-source");
    for (const [key, command] of [["q", "help-source-bury"], ["Escape", "help-source-bury"]] as const) rowOf(source, key, command);
    expect(source.filter((line) => line.startsWith("  s "))).toEqual(["  s          Unnamed action    -"]);
  });
});

// ── After the first verdict (GRADE/426/round-1/grade.md): the page and s agree; the definition is code ──

describe("SPEC-426 D-7: the definition is code: no face, and no reference to follow", () => {
  const HEADING = { bold: true };
  const PATH = { fg: "#61afef", underline: true };
  const spansOf = (editor: Editor): FaceSpans => {
    const spans = (editor.getState() as { faceSpans?: FaceSpans }).faceSpans;
    if (!spans) throw new Error("the state of the editor has no faceSpans");
    return spans;
  };
  const styleAt = (spans: FaceSpans, n: number, column: number): unknown => spans[n]?.find((s) => s.start <= column && column < s.end)?.style;
  /** The lines of the definition on the page, found by the scanner of the tests: the LAST block of lines equal to the text of
   *  the definition (the docstring of the page is above it and can hold the same words; it cannot hold the whole definition,
   *  which contains it). The line of Source is the second line before the block. */
  const definitionOnPage = (ed: Editor, text: string): { first: number; last: number; source: number } => {
    const lines = helpText(ed).split("\n");
    const wanted = text.split("\n");
    const blocks = lines.flatMap((_, i) => ((lines.slice(i, i + wanted.length) as string[]).join("\n") === text ? [i] : []));
    expect(blocks.length).toBeGreaterThanOrEqual(1);
    const first = blocks.at(-1)!;
    expect(lines[first - 1]).toBe(""); // the witness: an empty line, then the definition whole, where this reads it
    expect(lines[first - 2]).toMatch(/^— Source —/);
    return { first, last: first + wanted.length - 1, source: first - 2 };
  };

  test("D-7 a definition with a name in brackets in its docstring (help-next-ref): no face on its lines, and Tab does not stop in it", async () => {
    // (the witness was help-detect-references until SPEC-445, #445, wrote its docstring again without a bracket)
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-next-ref")`);
    const text = defunIn(readCore("commands/describe.tlisp"), "help-next-ref").text;
    expect(text).toContain("[name]"); // the witness: the definition has what the rule of the links looks for
    const spans = spansOf(ed);
    const { first, last, source } = definitionOnPage(ed, text);
    expect([styleAt(spans, source, 0), styleAt(spans, source, 12)]).toEqual([HEADING, PATH]); // the line of Source has its faces
    for (let n = first; n <= last; n++) expect({ line: n, text: line(ed, n), spans: spans[n] ?? [] }).toEqual({ line: n, text: line(ed, n), spans: [] });
    // the references of the page: the line of the signature is one; the definition holds none
    expect(line(ed, 2)).toMatch(/^\[help-next-ref\] \(\)/);
    expect(styleAt(spans, 2, 0)).toEqual({ fg: "#61afef" });
    // the docstring of the page holds the same words in brackets: that one is a reference; the next is sought after it
    expect(line(ed, 4)).toContain("[name]");
    expect(styleAt(spans, 4, line(ed, 4).indexOf("[name]"))).toEqual({ fg: "#61afef" });
    executeTlisp(ed, "(cursor-move 2 0)");
    await ed.handleKey("Tab");
    expect(evalRaw(ed, "(cursor-line)")).toBe(4);
    await ed.handleKey("Tab");
    // no reference after that one: Tab says so and stays, where it went into the definition before
    expect({ cursor: evalRaw(ed, "(cursor-line)"), status: ed.getState().statusMessage ?? "" }).toEqual({ cursor: 4, status: "No next reference" });
  });

  test("D-7 a definition whose lines at the first column look like a title, like the line of Source, and like names in brackets: none of it is a face; the titles after it are", async () => {
    const ed = await started();
    const SHAPED = '(defun zz-426-shaped () "line one\n— Source —  zz.tlisp:7\n\nthen [a-name] and\n— not a title —"\n(interactive) (message "s"))';
    // a definition of ONE line, with names in brackets on it: its only line is its first and its last
    const ONE_LINE = '(defun zz-426-one-line () "[a-name] on one line")';
    typeInScratch(ed, `${SHAPED}\n${ONE_LINE}\n`);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(describe-function "zz-426-shaped")');
    const { first, last, source } = definitionOnPage(ed, SHAPED);
    // the witness: the lines are on the page as they were written, each after a line that could take the test elsewhere
    expect([line(ed, first + 1), line(ed, first + 2), line(ed, first + 3), line(ed, first + 4), line(ed, last)]).toEqual([
      "— Source —  zz.tlisp:7", "", "then [a-name] and", '— not a title —"', '(interactive) (message "s"))',
    ]);
    const spans = spansOf(ed);
    for (let n = first; n <= last; n++) expect({ line: n, spans: spans[n] ?? [] }).toEqual({ line: n, spans: [] });
    // the same words are in the docstring of the page, above the definition, followed by an empty line and by a line of
    // brackets: there they are prose and have the faces of the page (the line of Source of the page is found anyway)
    const prose = helpText(ed).split("\n");
    const proseAt = prose.findIndex((l) => l === "— Source —  zz.tlisp:7");
    expect({ proseAt, beforeTheDefinition: proseAt > 0 && proseAt < first, emptyAfter: prose[proseAt + 1], bracketsAfter: prose[proseAt + 2] }).toEqual({ proseAt, beforeTheDefinition: true, emptyAfter: "", bracketsAfter: "then [a-name] and" });
    expect(styleAt(spans, proseAt, 0)).toEqual(HEADING);
    expect(styleAt(spans, proseAt, 12)).toEqual(PATH);
    expect(styleAt(spans, proseAt + 2, 5)).toEqual({ fg: "#61afef" });
    expect(styleAt(spans, proseAt + 3, 0)).toEqual(HEADING);
    // the same page come back by l
    executeTlisp(ed, `(${D}/describe-function "key-bind")`);
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("l");
    expect(line(ed, 0)).toBe("Function: zz-426-shaped");
    const again = spansOf(ed);
    for (let n = first; n <= last; n++) expect({ line: n, spans: again[n] ?? [] }).toEqual({ line: n, spans: [] });
    expect(Array.from({ length: count(ed) }, (_, n) => n).filter((n) => (again[n] ?? []).length > 0 && first <= n && n <= last)).toEqual([]);
    expect([styleAt(again, 0, 0), styleAt(again, source, 0)]).toEqual([HEADING, HEADING]);
    executeTlisp(ed, '(describe-function "zz-426-one-line")');
    const one = definitionOnPage(ed, ONE_LINE);
    expect(one.first).toBe(one.last);
    expect(line(ed, one.first)).toBe(ONE_LINE); // the witness: the brackets are on the page, at the first column
    expect(spansOf(ed)[one.first] ?? []).toEqual([]);
  });

  test("D-7 a page that shows a definition and then titles: the titles after the definition keep their face", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    const spans = spansOf(ed);
    const { first, last } = definitionOnPage(ed, defunIn(readCore("commands/describe.tlisp"), "help-follow").text);
    expect(line(ed, last + 2)).toBe("— Key bindings —");
    expect(styleAt(spans, last + 2, 0)).toEqual(HEADING);
    expect(styleAt(spans, last + 2, line(ed, last + 2).length - 1)).toEqual(HEADING);
    expect(line(ed, first)).toBe("(defun help-follow ()");
  });
});

describe("SPEC-426 D-8: what s opens is what the page was written from, and s writes again only its own buffer", () => {
  const ONE = '(defun zz-426-page-one () "One." (interactive) (message "one"))';
  const TWO = '(defun zz-426-page-one () "Two, written after the page was." (interactive) (message "two"))';

  test("D-8 a function redefined after its page: the page come back by l shows the definition it was written from, and s opens that one", async () => {
    const ed = await started();
    const firstText = `(defvar zz-426-first 1)\n${ONE}\n(message "typed last")\n`;
    typeInScratch(ed, firstText);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(describe-function "zz-426-page-one")');
    expect(helpText(ed)).toContain(ONE);
    executeTlisp(ed, `(${D}/describe-function "key-bind")`);
    const secondText = `(defvar zz-426-second 2)\n\n${TWO}\n`;
    typeInScratch(ed, secondText);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(buffer-switch "*Help*")'); // back on the page of key-bind, as a person is
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("l"); // the page of zz-426-page-one, as it was written
    const page = helpText(ed);
    expect(page).toContain(ONE);
    expect(page).not.toContain("Two, written after");
    await ed.handleKey("s");
    // the buffer and the page agree: the text the page was written from, not the definition that runs now
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live*");
    expect(bufferText(ed)).toBe(firstText);
    expect([evalRaw(ed, "(cursor-line)"), evalRaw(ed, "(cursor-column)")]).toEqual([1, 0]);
    expect(line(ed, 1)).toBe(ONE);
    await ed.handleKey("q");
    // a new page of the name is written from the definition that runs now, and s opens that one
    executeTlisp(ed, '(describe-function "zz-426-page-one")');
    const now = helpText(ed);
    expect(now).toContain(TWO);
    expect(now).not.toContain(ONE);
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live*");
    expect(bufferText(ed)).toBe(secondText);
    expect(line(ed, 2)).toBe(TWO);
  });

  test("D-8 a page written when nothing could open still opens nothing after the name is defined", async () => {
    const ed = await started();
    executeTlisp(ed, `(${D}/describe-function "zz-426-later")`);
    expect(helpText(ed)).toBe("Function: zz-426-later\n\nzz-426-later is not defined.");
    executeTlisp(ed, '(editor-eval-tlisp "(defun zz-426-later () \\"Defined after the page.\\")")');
    const before = [evalRaw(ed, "(buffer-current)"), evalRaw(ed, "(buffer-list)")];
    await ed.handleKey("s");
    expect({ buffer: evalRaw(ed, "(buffer-current)"), status: ed.getState().statusMessage ?? "" }).toEqual({ buffer: before[0], status: "No text to open for zz-426-later: the editor kept no definition of it" });
    expect(evalRaw(ed, "(buffer-list)")).toEqual(before[1]);
    // a new page of the name opens it
    executeTlisp(ed, '(describe-function "zz-426-later")');
    await ed.handleKey("s");
    expect(bufferText(ed)).toBe('(defun zz-426-later () "Defined after the page.")');
  });

  test("D-8 a source buffer that was given a file is never written over: s makes another, and writes again that one", async () => {
    const ed = await started();
    const dir = mkdtempSync(join(tmpdir(), "i426-own-"));
    try {
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      await ed.handleKey("s");
      const saved = join(dir, "saved.tlisp");
      executeTlisp(ed, "(buffer-set-read-only nil)"); // as a person does who wants to keep the text
      executeTlisp(ed, `(write-file ${JSON.stringify(saved)})`); // the real command: it writes the file and gives the buffer its name
      expect(evalRaw(ed, "(buffer-filename)")).toBe(saved);
      expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp*");
      expect(evalRaw(ed, "(major-mode-get)")).not.toBe("help-source"); // the save gave the buffer the mode of its file
      executeTlisp(ed, '(buffer-switch "*Help*")'); // q is not the key of that buffer any more: back on the page by hand
      await ed.handleKey("s");
      // the buffer that has a file is left as it was; the text goes into another
      expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp* <2>");
      expect(bufferText(ed)).toBe(readCore("commands/describe.tlisp"));
      expect(evalRaw(ed, "(buffer-filename)")).toBeNull();
      executeTlisp(ed, '(buffer-switch "*Source: commands/describe.tlisp*")');
      expect({ file: evalRaw(ed, "(buffer-filename)"), text: bufferText(ed) }).toEqual({ file: saved, text: readCore("commands/describe.tlisp") });
      executeTlisp(ed, '(buffer-switch "*Source: commands/describe.tlisp* <2>")');
      await ed.handleKey("q");
      await ed.handleKey("s");
      // the second one is still s's own: it is written again, and no third is made
      expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp* <2>");
      expect((evalRaw(ed, "(buffer-list)") as string[]).filter((name) => name.startsWith("*Source:")).sort()).toEqual(["*Source: commands/describe.tlisp*", "*Source: commands/describe.tlisp* <2>"]);
      // a file given to a source buffer that stays read-only: it is not s's to write again either
      executeTlisp(ed, `(set-buffer-filename ${JSON.stringify(join(dir, "given.tlisp"))})`);
      expect([evalRaw(ed, "(buffer-read-only-p)"), evalRaw(ed, "(buffer-filename)")]).toEqual([true, join(dir, "given.tlisp")]); // the witness: read-only, with a file
      executeTlisp(ed, '(buffer-switch "*Help*")');
      await ed.handleKey("s");
      expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp* <3>");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("D-8 a source buffer made writable and changed is left as it is; a buffer of the name of s that s did not make too", async () => {
    const ed = await started();
    // a buffer of the name s gives the text evaluated live, made by hand
    executeTlisp(ed, '(buffer-create "*Source: evaluated live*")');
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live*")');
    executeTlisp(ed, '(buffer-insert-at-position 0 0 "not from s")');
    executeTlisp(ed, '(buffer-set-read-only t "*Source: evaluated live*")');
    typeInScratch(ed, `${ONE}\n`);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(describe-function "zz-426-page-one")');
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live* <2>");
    expect(bufferText(ed)).toBe(`${ONE}\n`);
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live*")');
    expect(bufferText(ed)).toBe("not from s");
    // the buffer s made, made writable and changed: s leaves it and makes another
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live* <2>")');
    executeTlisp(ed, "(buffer-set-read-only nil)");
    executeTlisp(ed, '(buffer-insert-at-position 0 0 "changed by hand\\n")');
    // made read-only again: its flags are those s left it with, its text is not
    executeTlisp(ed, "(buffer-set-read-only t)");
    expect([evalRaw(ed, "(buffer-read-only-p)"), evalRaw(ed, "(buffer-filename)")]).toEqual([true, null]); // the witness: the flags alone would say it is s's
    executeTlisp(ed, '(switch-to-buffer "*Help*")');
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live* <3>");
    expect(bufferText(ed)).toBe(`${ONE}\n`);
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live* <2>")');
    expect(bufferText(ed)).toBe(`changed by hand\n${ONE}\n`);
    // the next one, made writable, changed and left writable: left as it is too
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live* <3>")');
    executeTlisp(ed, "(buffer-set-read-only nil)");
    executeTlisp(ed, '(buffer-insert-at-position 0 0 "changed again\\n")');
    executeTlisp(ed, '(switch-to-buffer "*Help*")');
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live* <4>");
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live* <3>")');
    expect(bufferText(ed)).toBe(`changed again\n${ONE}\n`);
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live* <4>")');
    // leaving answers the name of the buffer buried
    const buried = evalRaw(ed, "(editor/commands/describe/help-source-bury)") as unknown;
    expect({ buried, buffer: evalRaw(ed, "(buffer-current)") }).toEqual({ buried: "*Source: evaluated live* <4>", buffer: "*Help*" });
  });
});

// ── After the second verdict (GRADE/426/round-2/grade.md): each text goes to the buffer of its own name; the lines of the
// definition are counted when the page is composed, never looked for in its text ──

describe("SPEC-426 D-7 and D-8, after the second verdict", () => {
  const HEADING = { bold: true };
  const LINK = { fg: "#61afef" };
  const PATH = { fg: "#61afef", underline: true };
  const spansOf = (editor: Editor): FaceSpans => {
    const spans = (editor.getState() as { faceSpans?: FaceSpans }).faceSpans;
    if (!spans) throw new Error("the state of the editor has no faceSpans");
    return spans;
  };
  const styleAt = (spans: FaceSpans, n: number, column: number): unknown => spans[n]?.find((s) => s.start <= column && column < s.end)?.style;
  const sourceBuffers = (ed: Editor): string[] => (evalRaw(ed, "(buffer-list)") as string[]).filter((name) => name.startsWith("*Source:")).sort();
  const LIVE_PAGE = '(defun zz-426-between () "Made live." (interactive) (message "live"))';

  test("D-7 a docstring that quotes the line of Source, an empty line and the first line of its own definition: the definition is still the one without a face", async () => {
    const ed = await started();
    const QUOTING = '(defun zz-426-quoting () "Example:\n— Source —  evaluated live; no file holds it\n\n(defun zz-426-quoting ()\n[a-name]\nend."\n  1)';
    typeInScratch(ed, `${QUOTING}\n`);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(describe-function "zz-426-quoting")');
    const lines = helpText(ed).split("\n");
    const text = QUOTING.split("\n");
    // the definition is the LAST block of its lines on the page: the docstring of the page is above it and holds the same words
    const blocks = lines.flatMap((_, i) => ((lines.slice(i, i + text.length) as string[]).join("\n") === QUOTING ? [i] : []));
    expect(blocks.length).toBeGreaterThanOrEqual(1);
    const first = blocks.at(-1)!;
    const last = first + text.length - 1;
    expect(lines.slice(first, last + 1)).toEqual(text);
    // the docstring of the page, above, holds the words of the line of Source, an empty line and the first line of the definition
    const quoted = lines.slice(0, first - 2);
    const quotedRow = quoted.indexOf("— Source —  evaluated live; no file holds it");
    expect({ quotedRow, next: quoted[quotedRow + 1], next2: quoted[quotedRow + 2], before: quotedRow < first - 2 }).toEqual({ quotedRow, next: "", next2: "(defun [zz-426-quoting] ()", before: true }); // the name in the docstring is a link
    // the real line of Source is the one before the definition
    expect(lines[first - 2]).toBe("— Source —  evaluated live; no file holds it");
    expect(lines[first - 1]).toBe("");
    const spans = spansOf(ed);
    for (let n = first; n <= last; n++) expect({ line: n, text: lines[n], spans: spans[n] ?? [] }).toEqual({ line: n, text: lines[n], spans: [] });
    // in the docstring of the page the same words are prose, with the faces of the page
    expect(styleAt(spans, quotedRow, 0)).toEqual(HEADING);
    expect(styleAt(spans, quotedRow + 3, 0)).toEqual(LINK); // [a-name] in the docstring
    expect(styleAt(spans, first + 2, 0)).toBeUndefined(); // [a-name] in the definition
    expect(styleAt(spans, first - 2, 0)).toEqual(HEADING);
    // and Tab does not stop inside the definition
    executeTlisp(ed, `(cursor-move ${quotedRow + 3} 0)`);
    await ed.handleKey("Tab");
    const next = evalRaw(ed, "(cursor-line)") as number;
    expect({ next, inTheDefinition: first <= next && next <= last }).toEqual({ next, inTheDefinition: false });
  });

  test("D-8 between sources: each text goes to the buffer of its own name, and each is written again there", async () => {
    const ed = await started();
    const typed = `(defvar zz-426-first 1)\n${LIVE_PAGE}\n`;
    const open = async (name: string): Promise<string> => {
      await ed.handleKey("s");
      const current = String(evalRaw(ed, "(buffer-current)"));
      const text = bufferText(ed);
      await ed.handleKey("q");
      return `${current}\n${text}`;
    };
    executeTlisp(ed, `(${D}/describe-function "help-follow")`);
    const moduleText = readCore("commands/describe.tlisp");
    expect(await open("help-follow")).toBe(`*Source: commands/describe.tlisp*\n${moduleText}`);
    typeInScratch(ed, typed);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(describe-function "zz-426-between")');
    // the live text does not go into the buffer of the module, which keeps its own name and its text
    expect(await open("zz-426-between")).toBe(`*Source: evaluated live*\n${typed}`);
    // back on the page of the module: its buffer again, not a numbered one
    executeTlisp(ed, "(cursor-move 0 0)");
    await ed.handleKey("l");
    expect(line(ed, 0)).toBe("Function: help-follow");
    expect(await open("help-follow")).toBe(`*Source: commands/describe.tlisp*\n${moduleText}`);
    // a second module, then the live text again: each under its own name
    executeTlisp(ed, `(${D}/describe-function "keymap-register")`);
    expect(await open("keymap-register")).toBe(`*Source: keymaps.tlisp*\n${readCore("keymaps.tlisp")}`);
    executeTlisp(ed, '(describe-function "zz-426-between")');
    expect(await open("zz-426-between")).toBe(`*Source: evaluated live*\n${typed}`);
    expect(sourceBuffers(ed)).toEqual(["*Source: commands/describe.tlisp*", "*Source: evaluated live*", "*Source: keymaps.tlisp*"]);
  });

  test("D-2 a definition a macro writes: its page shows the call of the macro as the definition, and s opens the text that holds it", async () => {
    const ed = await started();
    const typed = '(defmacro probe-426-define (name)\n  (list (quote defun) name (list) (list (quote message) "made by a macro")))\n\n(probe-426-define probe-426-made)\n';
    typeInScratch(ed, typed);
    executeTlisp(ed, "(eval-buffer)");
    expect(evalRaw(ed, "(probe-426-made)")).toBe("made by a macro"); // the witness: the macro defined a function that runs
    const answer = sourceOf(ed, "probe-426-made") as Answer;
    expect({ origin: answer.origin, text: answer.text, line: answer.line, column: answer.column }).toEqual({ origin: "string", text: "(probe-426-define probe-426-made)", line: 4, column: 1 });
    expect(answer.loaded).toBe(typed);
    executeTlisp(ed, '(describe-function "probe-426-made")');
    const lines = helpText(ed).split("\n");
    expect(lines[lines.indexOf(LIVE) + 2]).toBe("(probe-426-define probe-426-made)");
    await ed.handleKey("s");
    expect({ buffer: evalRaw(ed, "(buffer-current)"), text: bufferText(ed), cursor: evalRaw(ed, "(cursor-line)") }).toEqual({ buffer: "*Source: evaluated live*", text: typed, cursor: 3 });
  });
});

describe("SPEC-426 D-2 and D-8, after the third verdict", () => {
  const MADE_LIVE = '(defun zz-426-writable () "Made live." (interactive) (message "w"))';

  test("D-8 undo and redo change nothing in the source buffer: they refuse as on any read-only buffer, where the same keys in a writable one run", async () => {
    const MODULE = readCore("commands/describe.tlisp");
    /** An edit of the file, kept in the history of undo. UNDO FIRST: the key u in the file, which leaves the edit for redo to do again. */
    const editTheFile = async (ed: Editor, undoFirst: boolean): Promise<void> => {
      executeTlisp(ed, '(buffer-switch "a.txt")');
      executeTlisp(ed, '(buffer-insert-at-position 0 0 "edited\\n")');
      executeTlisp(ed, '(undo-commit "edit")');
      if (undoFirst) await ed.handleKey("u");
    };
    /** The page of help-follow and the key s: the source buffer is shown. */
    const openSource = async (ed: Editor): Promise<void> => {
      executeTlisp(ed, `(${D}/describe-function "help-follow")`);
      await ed.handleKey("s");
      expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: commands/describe.tlisp*");
      expect(bufferText(ed)).toBe(MODULE);
    };
    for (const [key, undoFirst] of [["u", false], ["C-r", true]] as const) {
      // the witness: in a buffer made writable, the same key at the same moment runs the undo or the
      // redo (the answer of the history is on the status line; only the read-only buffer refuses)
      const control = await started();
      await editTheFile(control, undoFirst);
      await openSource(control);
      executeTlisp(control, '(editor-set-status "before the key")');
      executeTlisp(control, "(buffer-set-read-only nil)");
      await control.handleKey(key);
      expect({ key, answer: evalRaw(control, key === "u" ? "(undo)" : "(redo)"), status: control.getState().statusMessage ?? "" }).toEqual({ key, answer: key === "u" ? "Already at oldest change" : "Already at newest change", status: key === "u" ? "Already at oldest change" : "Already at newest change" });

      const ed = await started();
      await editTheFile(ed, undoFirst);
      await openSource(ed);
      const before = [evalRaw(ed, "(buffer-current)"), bufferText(ed), evalRaw(ed, "(list (cursor-line) (cursor-column))"), evalRaw(ed, "(viewport-top-get)")] as unknown[];
      await ed.handleKey(key);
      expect({ key, state: [evalRaw(ed, "(buffer-current)"), bufferText(ed), evalRaw(ed, "(list (cursor-line) (cursor-column))"), evalRaw(ed, "(viewport-top-get)")], status: ed.getState().statusMessage ?? "" }).toEqual({ key, state: before, status: "Buffer is read-only" });
      // the primitives answer the same, with no error
      const call = key === "u" ? "(undo)" : "(redo)";
      expect({ call, answer: evalRaw(ed, call), buffer: evalRaw(ed, "(buffer-current)"), text: bufferText(ed) === MODULE }).toEqual({ call, answer: "Buffer is read-only", buffer: "*Source: commands/describe.tlisp*", text: true });
    }
  });

  test("D-8 a source buffer only made writable, its text untouched, is not written again either: s makes another and leaves it as it is", async () => {
    const ed = await started();
    typeInScratch(ed, `${MADE_LIVE}\n`);
    executeTlisp(ed, "(eval-buffer)");
    executeTlisp(ed, '(describe-function "zz-426-writable")');
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live*");
    executeTlisp(ed, "(buffer-set-read-only nil)");
    expect([evalRaw(ed, "(buffer-read-only-p)"), evalRaw(ed, "(buffer-filename)"), bufferText(ed)]).toEqual([false, null, `${MADE_LIVE}\n`]); // the witness: no file, the text of s, writable
    executeTlisp(ed, '(switch-to-buffer "*Help*")');
    await ed.handleKey("s");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Source: evaluated live* <2>");
    executeTlisp(ed, '(buffer-switch "*Source: evaluated live*")');
    expect([evalRaw(ed, "(buffer-read-only-p)"), bufferText(ed)]).toEqual([false, `${MADE_LIVE}\n`]);
  });

  test("D-2 a macro that takes the name quoted: the definition is the call of the macro, not the quote", async () => {
    const ed = await started();
    const typed = '(defmacro probe-426-define-q (name)\n  (list (quote defun) (nth 1 name) (list) (list (quote message) "made through a quote")))\n\n(probe-426-define-q (quote probe-426-made-q))\n';
    typeInScratch(ed, typed);
    executeTlisp(ed, "(eval-buffer)");
    expect(evalRaw(ed, "(probe-426-made-q)")).toBe("made through a quote"); // the witness: the macro defined a function that runs
    const answer = sourceOf(ed, "probe-426-made-q") as Answer;
    expect({ origin: answer.origin, text: answer.text, line: answer.line, column: answer.column }).toEqual({ origin: "string", text: "(probe-426-define-q (quote probe-426-made-q))", line: 4, column: 1 });
    executeTlisp(ed, '(describe-function "probe-426-made-q")');
    const lines = helpText(ed).split("\n");
    expect(lines[lines.indexOf(LIVE) + 2]).toBe("(probe-426-define-q (quote probe-426-made-q))");
  });
});
