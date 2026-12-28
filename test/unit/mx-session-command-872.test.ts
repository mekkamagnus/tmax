import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";

/**
 * #872 — `M-x` sees a command defined in the session. The cache of the candidates of `M-x` was keyed on the generation
 * of the registry alone: a command defined by an evaluation (typed at the prompt of the REPL, run by `eval-buffer`,
 * by the init file, sent by a client) was among the interactive callables and not among the candidates, until a
 * module loaded. The cache is keyed on the generation AND on the names of the session (`session-defined-names`: the
 * key of the completion at point since #839 piece 3), whose entries say of a name whether it is a command.
 * The rows through the REAL client are in `mx-session-command-client-872.test.ts`.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};

describe("#872: M-x sees a command defined in the session", () => {
  const home = privateHomePerRow("mx872-home-");
  let fixture: EditorFixture;
  let editor: Editor;
  beforeEach(async () => {
    home.enter();
    fixture = await createEditorFixture({ initialContent: "a\n" });
    editor = fixture.editor;
  });
  afterEach(async () => { fixture?.dispose(); home.leave(); });

  const ev = (code: string): unknown => plain(executeTlisp(editor, code));
  /** A form evaluated the way the prompt of the REPL evaluates one. */
  const atThePrompt = (form: string): unknown => ev(`(editor-eval-tlisp ${JSON.stringify(form)})`);
  const gen = (): number => ev("(module-registry-generation)") as number;
  const refresh = (): void => { ev("(command-completion-refresh)"); };
  /** The names of the candidates of M-x. */
  const offered = (): string[] => ev('(mapcar (lambda (c) (hashmap-get c "value")) (command-completion-table "" ""))') as string[];
  /** The list of the candidates itself: the same object while the cache is read warm, another when it is built again. */
  const offeredObject = (): unknown => executeTlisp(editor, '(command-completion-table "" "")');
  /** The names of the interactive table, as M-x keeps them: the names of the test infrastructure left out. */
  const table = (): string[] => ev('(filter (lambda (n) (not (or (string-prefix-p "trt-" n) (string-prefix-p "should-" n)))) (mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details t)))') as string[];
  const only = (names: string[], prefix: string): string[] => names.filter((name) => name.startsWith(prefix));
  /** A module a fresh editor has not loaded: requiring it moves the generation of the registry. */
  const loadAModule = (): void => { ev('(require-module "editor/commands/messages")'); };

  // ── C-1: the defect ─────────────────────────────────────────────────────────────────────────────────────────

  test("C-1 a command defined by an evaluation AFTER the cache was built is offered by the next refresh: the generation did not move, and the candidates grew by its name", () => {
    refresh();
    const before = offered();
    expect(before.length).toBeGreaterThan(100); // the row proves its own setup: the cache was built
    const generation = gen();
    atThePrompt('(defun zz-c1-cmd () (interactive) (editor-set-status "C1"))');
    expect(gen()).toBe(generation); // … and no module loaded after it
    expect(table()).toContain("zz-c1-cmd"); // the command is among the interactive callables
    expect(offered()).toEqual(before); // the cache was not built again
    refresh();
    expect(offered()).toEqual(before.concat(["zz-c1-cmd"]).sort()); // alphabetical, as the table
    expect(only(offered(), "zz-c1-")).toEqual(["zz-c1-cmd"]);
  });

  test("C-1 by keys: SPC ;, the name of a command defined after the cache was built, Enter runs it", async () => {
    await editor.handleKey(" ");
    await editor.handleKey(";");
    expect(editor.getEditorState().mode).toBe("mx");
    await editor.handleKey("Escape"); // the first M-x of the session built the cache
    expect(offered().length).toBeGreaterThan(100); // the row proves its own setup
    const generation = gen();
    atThePrompt('(defun zz-c1-key () (interactive) (editor-set-status "ZZ-KEY-RAN"))');
    expect(gen()).toBe(generation); // no module loaded between the two M-x
    await editor.handleKey(" ");
    await editor.handleKey(";");
    for (const key of "zz-c1-key") await editor.handleKey(key);
    expect(editor.getEditorState().minibufferView?.input).toBe("zz-c1-key");
    expect(editor.getEditorState().minibufferView?.message).toMatch(/^1\/\d+$/); // the list offers that one command
    await editor.handleKey("Enter");
    expect(editor.getEditorState().mode).toBe("normal");
    expect(ev("(editor-status)")).toBe("ZZ-KEY-RAN");
  });

  // ── C-2: the key of the cache ──────────────────────────────────────────────────────────────────────────────

  test("C-2 read warm — the generation and the names of the session as they were — the refresh answers the SAME list: nothing is built, not for a setq on a variable of the session", () => {
    refresh();
    const warm = offeredObject();
    refresh();
    expect(offeredObject()).toBe(warm);
    atThePrompt("(defvar zz-c2-var 1)");
    refresh(); // a name joined: built again
    const afterName = offeredObject();
    expect(afterName).not.toBe(warm);
    atThePrompt("(setq zz-c2-var 2)"); // the value of a variable moves: the names did not
    refresh();
    expect(offeredObject()).toBe(afterName);
  });

  test("C-2 a module load builds the cache again (the generation of the registry, as before), and it is read warm from then", () => {
    refresh();
    const warm = offeredObject();
    const generation = gen();
    loadAModule();
    expect(gen()).toBe(generation + 1); // the row proves its own setup: the module was not loaded
    expect(ev("(fboundp 'view-messages)")).toBe(true);
    refresh();
    const built = offeredObject();
    expect(built).not.toBe(warm);
    refresh();
    expect(offeredObject()).toBe(built);
  });

  test("C-2 a command defined by an evaluation builds the cache again, and it is read warm from then", () => {
    refresh();
    const warm = offeredObject();
    atThePrompt("(defun zz-c2-joins () (interactive) 1)");
    refresh();
    const built = offeredObject();
    expect(built).not.toBe(warm);
    expect(offered()).toContain("zz-c2-joins");
    refresh();
    expect(offeredObject()).toBe(built);
  });

  test("C-2 a function that BECOMES a command under its name and its docstring builds the cache again: the names of the session changed", () => {
    atThePrompt('(defun zz-c2-flip () "The doc." 1)');
    refresh();
    expect(offered()).not.toContain("zz-c2-flip");
    const warm = offeredObject();
    atThePrompt('(defun zz-c2-flip () "The doc." (interactive) 1)'); // the same name, the same docstring: a command now
    refresh();
    const built = offeredObject();
    expect(built).not.toBe(warm);
    expect(offered()).toContain("zz-c2-flip");
    refresh();
    expect(offeredObject()).toBe(built); // … and it is read warm from then
  });

  test("C-2 a command that is one no longer builds the cache again", () => {
    atThePrompt("(defun zz-c2-stops () (interactive) 1)");
    refresh();
    expect(offered()).toContain("zz-c2-stops"); // the row proves its own setup: it was a candidate
    const warm = offeredObject();
    atThePrompt("(defun zz-c2-stops () 1)");
    refresh();
    const built = offeredObject();
    expect(built).not.toBe(warm);
    expect(offered()).not.toContain("zz-c2-stops");
    refresh();
    expect(offeredObject()).toBe(built); // … and it is read warm from then
  });

  // ── C-3: the candidates are those of the table, whatever an evaluation bound ─────────────────────────────────

  test("C-3 a new command is a candidate: a bare declaration, a spec, and a function object under a defvar", () => {
    refresh();
    atThePrompt("(defun zz-c3-bare () (interactive) 1)");
    atThePrompt('(defun zz-c3-spec () (interactive "sThe word: ") 1)');
    atThePrompt("(defvar zz-c3-object (symbol-function 'quick-save))"); // the function object of a command under a name of the session
    refresh();
    expect(only(offered(), "zz-c3-").sort()).toEqual(["zz-c3-bare", "zz-c3-object", "zz-c3-spec"]);
  });

  test("C-3 a function that becomes a command under its name is a candidate; defined again without the declaration, it is one no longer", () => {
    atThePrompt('(defun zz-c3-turns () "The doc." 1)');
    refresh();
    expect(offered()).not.toContain("zz-c3-turns");
    atThePrompt('(defun zz-c3-turns () "The doc." (interactive) 1)');
    refresh();
    expect(offered()).toContain("zz-c3-turns");
    atThePrompt('(defun zz-c3-turns () "The doc." 1)');
    refresh();
    expect(offered()).not.toContain("zz-c3-turns");
  });

  test("C-3 a function of the session on the name of a command of a module: the name is a candidate as the session's function declares itself a command or not", () => {
    refresh();
    expect(offered()).toContain("quick-save"); // the row proves its own setup: the command of the module is a candidate
    atThePrompt('(defun quick-save () "The words of the session." 1)'); // no declaration: the session's function hides the command of the module
    expect(table()).not.toContain("quick-save");
    refresh();
    expect(offered()).not.toContain("quick-save");
    atThePrompt('(defun quick-save () "The words of the session." (interactive) 1)');
    refresh();
    expect(offered()).toContain("quick-save");
  });

  test("C-3 a macro, a variable and a function without the declaration are no candidates, before and after a refresh", () => {
    refresh();
    atThePrompt("(defmacro zz-c3-mac () 1)");
    atThePrompt("(defvar zz-c3-var 2)");
    atThePrompt("(defun zz-c3-plain () 3)");
    atThePrompt("(defvar zz-c3-lambda (lambda () (interactive) 4))"); // a lambda written in a value carries no declaration for the table
    refresh();
    expect(only(offered(), "zz-c3-")).toEqual([]);
  });

  test("C-3 after each evaluation the candidates are the names of the interactive table, in its order", () => {
    refresh();
    expect(offered()).toEqual(table()); // before anything is defined: the row proves what it compares
    const steps = [
      "(defun zz-c3-a () (interactive) 1)",
      '(defun zz-c3-b () "Doc." 2)',
      "(defvar zz-c3-c 3)",
      "(defmacro zz-c3-d () 4)",
      '(defun zz-c3-b () "Doc." (interactive) 2)',
      "(defun quick-save () 5)",
      '(defun quick-save () (interactive) 5)',
      "(defun zz-c3-a () 1)",
      "(defvar zz-c3-e (symbol-function 'undo))",
    ];
    for (const step of steps) {
      atThePrompt(step);
      refresh();
      expect(offered()).toEqual(table());
    }
    expect(offered()).toContain("zz-c3-b");
    expect(offered()).not.toContain("zz-c3-a");
    expect(offered()).toContain("zz-c3-e");
  });

  // ── C-4: the fourth key of an entry of the names of the session ─────────────────────────────────────────────

  const entry = (name: string): unknown => ev(`(car (filter (lambda (d) (string= (hashmap-get d "name") ${JSON.stringify(name)})) (session-defined-names)))`);
  const flag = (name: string): unknown => ev(`(hashmap-get (car (filter (lambda (d) (string= (hashmap-get d "name") ${JSON.stringify(name)})) (session-defined-names))) "interactive")`);

  test("C-4 each entry of session-defined-names has four keys: name, documentation, callable and interactive", () => {
    atThePrompt("(defun zz-c4-cmd () (interactive) 1)");
    const entries = executeTlisp(editor, "(session-defined-names)");
    expect(entries.type).toBe("list");
    const list = entries.value as { type: string; value: Map<string, unknown> }[];
    expect(list.length).toBeGreaterThan(0); // the witness: rows were read
    for (const entryValue of list) {
      expect(entryValue.type).toBe("hashmap");
      expect([...entryValue.value.keys()].sort()).toEqual(["callable", "documentation", "interactive", "name"]);
    }
  });

  test("C-4 interactive is true for a command of the session — a bare declaration, a spec, a function object under a defvar — and false for a function without the declaration, a variable, a macro and a lambda written in a value", () => {
    atThePrompt("(defun zz-c4-bare () (interactive) 1)");
    atThePrompt('(defun zz-c4-spec () (interactive "sThe word: ") 1)');
    atThePrompt("(defvar zz-c4-object (symbol-function 'quick-save))");
    atThePrompt("(defun zz-c4-plain () 1)");
    atThePrompt("(defvar zz-c4-var 2)");
    atThePrompt("(defmacro zz-c4-mac () 1)");
    atThePrompt("(defvar zz-c4-lambda (lambda () (interactive) 4))");
    expect(flag("zz-c4-bare")).toBe(true);
    expect(flag("zz-c4-spec")).toBe(true);
    expect(flag("zz-c4-object")).toBe(true);
    expect(flag("zz-c4-plain")).toBe(false); // the no of this primitive reads false, as that of `callable`
    expect(flag("zz-c4-var")).toBe(false);
    expect(flag("zz-c4-mac")).toBe(false);
    expect(flag("zz-c4-lambda")).toBe(false);
    // the other reader agrees: the three first are commands of the table, the four others are not
    for (const name of ["zz-c4-bare", "zz-c4-spec", "zz-c4-object"]) expect(table()).toContain(name);
    for (const name of ["zz-c4-plain", "zz-c4-var", "zz-c4-mac", "zz-c4-lambda"]) expect(table()).not.toContain(name);
  });

  test("C-4 interactive follows the function when it is defined again, and says of a name of the session on the name of a command of a module what the session binds there", () => {
    atThePrompt("(defun zz-c4-turns () 1)");
    expect(flag("zz-c4-turns")).toBe(false);
    atThePrompt("(defun zz-c4-turns () (interactive) 1)");
    expect(flag("zz-c4-turns")).toBe(true);
    atThePrompt("(defun zz-c4-turns () 1)");
    expect(flag("zz-c4-turns")).toBe(false);
    expect(entry("undo")).toBe(null); // the row proves its own setup: a command of a module is no name of the session
    atThePrompt("(defun undo () 1)");
    expect(flag("undo")).toBe(false); // the session binds a function that is no command under that name
    atThePrompt("(defun undo () (interactive) 1)");
    expect(flag("undo")).toBe(true);
  });

  // ── C-6: nothing else moves ──────────────────────────────────────────────────────────────────────────────────

  test("C-6 the candidates of a fresh editor are the names of the interactive table in its order, alphabetical, as before", () => {
    refresh();
    const names = offered();
    expect(names.length).toBeGreaterThan(100);
    expect(names).toEqual(table());
    expect(names).toEqual([...names].sort());
    for (const name of ["find-file", "quick-save", "undo", "execute-extended-command", "delete-other-windows"]) expect(names).toContain(name);
  });

  test("C-6 a command of the test infrastructure defined at the prompt is no candidate, as before", () => {
    refresh();
    const before = offered();
    atThePrompt("(defun trt-zz-c6 () (interactive) 1)");
    atThePrompt("(defun should-zz-c6 () (interactive) 1)");
    refresh();
    // they are among the interactive callables (the table read unfiltered): the guard of M-x keeps them out
    expect(ev('(mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details t))')).toEqual(expect.arrayContaining(["trt-zz-c6", "should-zz-c6"]));
    expect(offered()).toEqual(before);
  });

  // ── C-7: the manual and the reference ────────────────────────────────────────────────────────────────────────

  test("C-7 the manual says where it tells M-x that a command defined in the session is offered as soon as it is defined; the reference says the fourth key of an entry of session-defined-names; both are built", () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    const sentence = "A command defined in the session is offered as soon as it is defined";
    expect(manual.includes(sentence)).toBe(true); // in the section "M-x Mode"
    expect(manual.indexOf(sentence)).toBeGreaterThan(manual.indexOf("@node M-x Mode"));
    expect(manual.indexOf(sentence)).toBeLessThan(manual.indexOf("@node The View of a Terminal"));
    const manualInfo = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.info"), "utf8");
    expect(manualInfo.includes(sentence)).toBe(true); // … and it is built
    const reference = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8");
    expect(reference.includes("@deffn Function session-defined-names\n")).toBe(true);
    const entryAt = reference.indexOf("@deffn Function session-defined-names\n");
    const entryEnd = reference.indexOf("@end deffn", entryAt);
    const entryText = reference.slice(entryAt, entryEnd);
    expect(entryText).toContain("four keys");
    expect(entryText).toContain("@code{interactive}"); // the fourth key, by its name
    const info = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf8");
    expect(info.includes(" -- Function: session-defined-names\n")).toBe(true);
    // the example of the entry answers what the code answers
    atThePrompt("(defun zz-c7-doc () \"The doc.\" (interactive) 1)");
    expect(ev('(hashmap-get (car (filter (lambda (d) (string= (hashmap-get d "name") "zz-c7-doc")) (session-defined-names))) "interactive")')).toBe(true);
    expect(reference.includes('(hashmap-get (car (filter (lambda (d) (string= (hashmap-get d "name") "my-command")) (session-defined-names))) "interactive")   ; => t')).toBe(true);
    expect(info.includes('"interactive")   ; => t, when my-command is a command of the session')).toBe(true); // the example is built as it stands
  });

  // ── C-8: the record of the decision ──────────────────────────────────────────────────────────────────────────

  test("C-8 an ADR says what the key of the cache of M-x is, and its row is in the index of the ADRs", () => {
    const adr = readFileSync(join(import.meta.dir, "../../docs/adrs/ADR-0339-mx-cache-keyed-on-the-session.md"), "utf8");
    expect(adr).toContain("session-defined-names"); // the second fact of the key
    expect(adr).toContain("module-registry-generation"); // the first, as before
    expect(adr).toContain("interactive"); // the fourth key of an entry, and why
    const index = readFileSync(join(import.meta.dir, "../../docs/adrs/index.md"), "utf8");
    expect(index.includes("ADR-0339-mx-cache-keyed-on-the-session.md")).toBe(true);
  });
});
