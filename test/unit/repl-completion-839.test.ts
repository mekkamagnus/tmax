import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, expectLeft, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";
// #839 p3 item 3: the REPL keeps its history in a file under HOME (each input at the prompt is a line of it, and a
// new editor reads it when it starts): the rows of this file type at the prompt, so each row has a HOME of its own.
import { privateHomePerRow } from "../helpers/private-home.ts";

/**
 * #839, piece 3 — completion at the prompt of the REPL, in an editor of the process: the mode of the REPL in the
 * list of the trigger (C-1), the fact of TypeScript `session-defined-names` (C-2), the table of the completion in
 * one order with the names of the session and its cache (C-3), and `Tab` in the REPL and in a buffer of `lisp`
 * (C-5). The rows through the REAL client are in `repl-completion-client-839.test.ts`.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const ev = (editor: Editor, code: string): unknown => plain(executeTlisp(editor, code));
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
/** A form evaluated the way the prompt of the REPL evaluates one: through `editor-eval-tlisp`. */
const atThePrompt = (editor: Editor, form: string): unknown => ev(editor, `(editor-eval-tlisp ${JSON.stringify(form)})`);
/** The names of the candidates a WORD brings, as the popup lists them. */
const hits = (editor: Editor, word: string): string[] => ev(editor, `(completion-at-point-hits ${JSON.stringify(word)})`) as string[];
/** How many candidates of the table carry NAME as their value. */
const offeredTimes = (editor: Editor, name: string): number =>
  ev(editor, `(length (filter (lambda (c) (string= (hashmap-get c "value") ${JSON.stringify(name)})) (completion-at-point-table)))`) as number;
/** The first line of the documentation the popup shows for NAME, read from the table. */
const docShown = (editor: Editor, name: string): unknown =>
  ev(editor, `(let ((hit (car (filter (lambda (c) (string= (hashmap-get c "value") ${JSON.stringify(name)})) (completion-at-point-table))))) (if hit (hashmap-get (hashmap-get hit "metadata") "documentation") 'absent))`);

describe("#839 piece 3 — completion at the prompt of the REPL", () => {
  const home = privateHomePerRow("rc839p-home-");
  let fixture: EditorFixture;
  let editor: Editor;
  beforeEach(async () => {
    home.enter();
    fixture = await createEditorFixture({ initialContent: ';; the row buffer\n(buffer-lin 0)\nalpha beta\n' });
    editor = fixture.editor;
    executeTlisp(editor, "(require-module editor/completion/at-point)");
    executeTlisp(editor, "(completion-at-point-trigger-set nil)"); // every row arms what it measures
  });
  afterEach(async () => { await fixture?.dispose(); home.leave(); });

  /** The buffer of the REPL, the cursor at the end of its prompt, in the insert state. */
  const inRepl = (): void => {
    executeTlisp(editor, "(progn (require-module editor/commands/tlisp-repl) (tlisp-repl))");
  };
  /** The text typed at the prompt of the REPL, character by character, as a key would. */
  const typeInRepl = async (text: string): Promise<void> => {
    for (const ch of text) await editor.handleKey(ch);
  };
  const popup = (): unknown => editor.getState().atPointPopup;
  const status = (): string => String(editor.getState().statusMessage ?? "");

  // ── C-1: the list ────────────────────────────────────────────────────────────────────────────────────────

  test("C-1 the list answers lisp, lisp-interaction and tlisp-repl-mode as built (the decision of 2026-12-23: Popup in the REPL)", () => {
    expect(ev(editor, "(completion-at-point-modes)")).toEqual(["lisp", "lisp-interaction", "tlisp-repl-mode"]);
  });

  test("C-1 the trigger arms in the buffer of the REPL: after the pause the popup stands on the symbol typed at the prompt", async () => {
    inRepl();
    expect(ev(editor, "(major-mode-get)")).toBe("tlisp-repl-mode"); // the row proves its own setup
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    executeTlisp(editor, "(completion-at-point-trigger-set t)");
    await typeInRepl("buf");
    expect(popup()).toBeFalsy(); // the pause did not end yet
    await sleep(350);
    expect(popup()).toBeTruthy();
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([7, "buf", 10]); // the symbol begins after the prompt
  });

  test("C-1 the list is still the user's: set to lisp alone it arms nothing in the REPL, and the list answers lisp alone", async () => {
    inRepl();
    expect(ev(editor, '(completion-at-point-modes-set (list "lisp"))')).toBeFalsy();
    expect(ev(editor, "(completion-at-point-modes)")).toEqual(["lisp"]);
    executeTlisp(editor, "(completion-at-point-delay-set 40)");
    executeTlisp(editor, "(completion-at-point-trigger-set t)");
    executeTlisp(editor, "(completion-at-point-maybe-trigger)");
    await sleep(350);
    expect(popup()).toBeFalsy();
  });

  test("C-1 the key C-/ is not scoped by the list: with a list of one other mode its byte opens the popup in the REPL", async () => {
    inRepl();
    executeTlisp(editor, '(completion-at-point-modes-set (list "markdown"))');
    await typeInRepl("buf");
    await editor.handleKey("\x1f");
    expect(popup()).toBeTruthy();
  });

  // ── C-2: the fact ────────────────────────────────────────────────────────────────────────────────────────

  test("C-2 session-defined-names answers the names bound at the top level of the global environment: the list of a fresh editor is the environment's own bindings, in order, each with the four keys", () => {
    const names = ev(editor, "(mapcar (lambda (d) (hashmap-get d \"name\")) (session-defined-names))") as string[];
    // the environment read by its OTHER reader: the bindings the interpreter's global environment owns
    const own = [...editor.getInterpreter().globalEnv.bindings.keys()].sort();
    expect(own.length).toBeGreaterThan(0); // the witness: the row compares two readers of something
    expect(names).toEqual(own);
    const entries = executeTlisp(editor, "(session-defined-names)");
    expect(entries.type).toBe("list");
    for (const entry of entries.value as { type: string; value: Map<string, unknown> }[]) {
      expect(entry.type).toBe("hashmap");
      // three keys as built by #839 piece 3; `interactive` since #872 (the key of the cache of M-x)
      expect([...entry.value.keys()].sort()).toEqual(["callable", "documentation", "interactive", "name"]);
    }
    expectLeft(editor.getInterpreter().execute('(session-defined-names "x")'), "an argument is refused");
  });

  test("C-2 a function, a variable and a macro defined at the top level are three names; a setq on a name that is not bound defines nothing", () => {
    const before = ev(editor, "(length (session-defined-names))");
    expect(atThePrompt(editor, "(defun zz-fact-fn () 1)")).toEqual(expect.objectContaining({ ok: true }));
    expect(atThePrompt(editor, "(defvar zz-fact-var 2)")).toEqual(expect.objectContaining({ ok: true }));
    expect(atThePrompt(editor, "(defmacro zz-fact-mac () 1)")).toEqual(expect.objectContaining({ ok: true }));
    const setq = atThePrompt(editor, "(setq zz-fact-set 3)") as { ok: boolean };
    expect(setq.ok).toBe(false); // a setq defines nothing: an error, as at the prompt
    const names = ev(editor, "(mapcar (lambda (d) (hashmap-get d \"name\")) (session-defined-names))") as string[];
    expect(names).toEqual(expect.arrayContaining(["zz-fact-fn", "zz-fact-var", "zz-fact-mac"]));
    expect(names).not.toContain("zz-fact-set");
    expect(names.length).toBe((before as number) + 3);
    expect(names).toEqual([...names].sort()); // alphabetical
  });

  test("C-2 callable is t for a function of the session and for a name a module exports; nil for a variable and for a macro", () => {
    const callablesOf = (): string[] => ev(editor, '(mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details))') as string[];
    // the row proves its own setup: the name is one a LOADED module exports (it is among the callables before anything is bound on it)
    const exported = "completion-at-point";
    const namesOf = (): string[] => ev(editor, '(mapcar (lambda (d) (hashmap-get d "name")) (session-defined-names))') as string[];
    expect(callablesOf()).toContain(exported);
    expect(namesOf()).not.toContain(exported); // … and not one of the names of the session before the variable is bound on it
    atThePrompt(editor, "(defun zz-call-fn () 1)");
    atThePrompt(editor, "(defvar zz-call-var 2)");
    atThePrompt(editor, "(defmacro zz-call-mac () 1)");
    atThePrompt(editor, `(defvar ${exported} 5)`); // the name of a function a module exports, bound here as a variable
    const flag = (name: string): unknown => ev(editor, `(hashmap-get (car (filter (lambda (d) (string= (hashmap-get d "name") ${JSON.stringify(name)})) (session-defined-names))) "callable")`);
    expect(flag("zz-call-fn")).toBe(true);
    expect(flag(exported)).toBe(true); // the callables hold that name: the export of the module
    expect(flag("zz-call-var")).toBe(false); // the no of this primitive reads false
    expect(flag("zz-call-mac")).toBe(false);
    // the other reader agrees: the export is among the callables, the variable is not
    const callables = callablesOf();
    expect(callables).toContain(exported);
    expect(callables).toContain("zz-call-fn");
    expect(callables).not.toContain("zz-call-var");
    expect(callables).not.toContain("zz-call-mac");
  });

  test("C-2 the documentation is the first line of the docstring of a variable and of a macro, and an empty string when there is none", () => {
    atThePrompt(editor, '(defvar zz-doc-var 1 "Line one.\\nLine two.")');
    atThePrompt(editor, '(defmacro zz-doc-mac () "The doc of the macro." 1)');
    atThePrompt(editor, "(defvar zz-doc-none 3)");
    const doc = (name: string): string => String(ev(editor, `(hashmap-get (car (filter (lambda (d) (string= (hashmap-get d "name") ${JSON.stringify(name)})) (session-defined-names))) "documentation")`));
    expect(doc("zz-doc-var")).toBe("Line one.");
    expect(doc("zz-doc-mac")).toBe("The doc of the macro.");
    expect(doc("zz-doc-none")).toBe("");
  });

  test("C-2 a name private to a module is absent, and a builtin is absent", () => {
    executeTlisp(editor, "(require-module editor/completion/at-point)");
    const names = ev(editor, "(mapcar (lambda (d) (hashmap-get d \"name\")) (session-defined-names))") as string[];
    expect(names).not.toContain("cap-table"); // a defvar of the module, not exported
    expect(names).not.toContain("car"); // a builtin: bound in the environment of the builtins
    expect(names).not.toContain("completion-at-point"); // an export of a module
  });

  // ── C-3: the table, in one order ──────────────────────────────────────────────────────────────────────────

  test("C-3 a function, a variable and a macro defined AFTER the table was read warm are offered at the next ask, with no reset", () => {
    const warm = ev(editor, "(length (completion-at-point-table))");
    expect(warm as number).toBeGreaterThan(1000); // the witness: the table was read (the callables)
    atThePrompt(editor, "(defun zz-tab-fn () 1)");
    atThePrompt(editor, "(defvar zz-tab-var 2)");
    atThePrompt(editor, "(defmacro zz-tab-mac () 1)");
    expect(hits(editor, "zz-tab")).toEqual(["zz-tab-fn", "zz-tab-mac", "zz-tab-var"]);
    expect(ev(editor, "(length (completion-at-point-table))")).toBe((warm as number) + 3);
  });

  test("C-3 each name is offered once: the three of the session, and a variable on the name of a function of a module", () => {
    atThePrompt(editor, "(defvar buffer-bury 5)");
    atThePrompt(editor, "(defvar zz-once 1)");
    expect(offeredTimes(editor, "buffer-bury")).toBe(1);
    expect(offeredTimes(editor, "zz-once")).toBe(1);
    expect(hits(editor, "buffer-bur").filter((name) => name === "buffer-bury")).toEqual(["buffer-bury"]);
  });

  test("C-3 one alphabetical order: a name of the session stands between two callables, in the first group and in the second", () => {
    expect(hits(editor, "buffer-appen")).toContain("buffer-append");
    expect(hits(editor, "buffer-appen")).toContain("buffer-append-to");
    atThePrompt(editor, "(defvar buffer-append-mid 1)"); // it sorts after buffer-append and before buffer-append-to
    const first = hits(editor, "buffer-appen"); // the group of the names that begin with the word
    const three = first.filter((name) => ["buffer-append", "buffer-append-mid", "buffer-append-to"].includes(name));
    expect(three).toEqual(["buffer-append", "buffer-append-mid", "buffer-append-to"]);
    expect(first).toEqual([...first].sort()); // the whole first group is alphabetical
    const second = hits(editor, "pend-mi"); // in the second group too: a word INSIDE the name, which begins with the word of nobody
    expect(second).toEqual(["buffer-append-mid"]);
  });

  test("C-3 a name defined again with another docstring shows the new line", () => {
    atThePrompt(editor, '(defvar zz-again 1 "The old line.")');
    expect(docShown(editor, "zz-again")).toBe("The old line.");
    atThePrompt(editor, '(defvar zz-again 2 "The new line.")');
    expect(docShown(editor, "zz-again")).toBe("The new line.");
    expect(offeredTimes(editor, "zz-again")).toBe(1);
  });

  test("C-3 the table is built again when a name joins the session (a new table), and read warm at the ask after it: the same candidates are answered", () => {
    const firstOf = (): unknown => (executeTlisp(editor, "(completion-at-point-table)") as { value: { value: unknown }[] }).value[0]!.value;
    const warm = firstOf();
    expect(firstOf()).toBe(warm); // read warm: built once
    atThePrompt(editor, "(defvar zz-joins 1)");
    const rebuilt = firstOf();
    expect(rebuilt).not.toBe(warm); // the name joined: the table is built again
    expect(firstOf()).toBe(rebuilt); // … and read warm from then
    atThePrompt(editor, "(defun zz-joins-too () 1)"); // a FUNCTION joins: the names of the session moved with it, so the table is built again
    const rebuiltAgain = firstOf();
    expect(rebuiltAgain).not.toBe(rebuilt);
    expect(hits(editor, "zz-joins")).toEqual(["zz-joins", "zz-joins-too"]);
  });

  test("C-3 the reset forgets the table: the next ask builds it again, with the same names", () => {
    atThePrompt(editor, "(defvar zz-reset 1)");
    const names = ev(editor, '(mapcar (lambda (c) (hashmap-get c "value")) (completion-at-point-table))');
    expect(ev(editor, "(completion-at-point-table-reset)")).toBeFalsy();
    expect(ev(editor, '(mapcar (lambda (c) (hashmap-get c "value")) (completion-at-point-table))')).toEqual(names);
    expect(hits(editor, "zz-rese")).toEqual(["zz-reset"]);
  });

  // ── C-5: Tab, in the process ──────────────────────────────────────────────────────────────────────────────

  test("C-5 in the REPL with no popup open Tab runs the completion on the symbol typed; with no symbol it says so and writes nothing", async () => {
    inRepl();
    executeTlisp(editor, '(editor-set-status "")');
    await typeInRepl("buf");
    await editor.handleKey("Tab");
    expect(popup()).toBeTruthy();
    expect(popup()).toEqual(expect.objectContaining({ line: 0, column: 7 }));
    expect(String((editor.getState().atPointPopup?.rows ?? [])[0]?.text)).toBe("buffer-append");
    // a prompt with no symbol: the row of the popup is closed by the key, and nothing is written
    await editor.handleKey("Tab"); // the popup is open: Tab accepts its first row
    expect(popup()).toBeFalsy();
    const line = String(ev(editor, "(buffer-line (- (buffer-line-count) 1))"));
    expect(line).toBe("TLISP> buffer-append");
    executeTlisp(editor, '(progn (editor-set-mode "normal") (tlisp-repl-quit) (tlisp-repl) (editor-set-status ""))');
    // a fresh prompt... the draft holds the accepted row: go to its start, right after the prompt
    executeTlisp(editor, "(cursor-move 0 7)");
    await editor.handleKey("Tab");
    expect(popup()).toBeFalsy();
    expect(status()).toBe("Completion at point: no symbol before the cursor");
    expect(String(ev(editor, "(buffer-line (- (buffer-line-count) 1))"))).toBe("TLISP> buffer-append"); // no tab character
  });

  test("C-5 in a buffer of lisp Tab is as before: a tab character is inserted and no popup opens", async () => {
    executeTlisp(editor, '(progn (editor-set-mode "normal") (major-mode-set "lisp") (cursor-move 1 11) (editor-set-status "") (editor-set-mode "insert"))');
    await editor.handleKey("Tab");
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("(buffer-lin\t 0)");
  });

  // ── C-7: the manual ────────────────────────────────────────────────────────────────────────────────────────

  test("C-7 the built reference has the entry of the primitive and the default of the list as the code answers it; the built manual has the item of Tab in the section of the REPL", () => {
    const reference = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8");
    expect(reference.includes("@deffn Function session-defined-names\n")).toBe(true); // the source has the entry
    const info = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf8");
    expect(info.includes(" -- Function: session-defined-names\n")).toBe(true); // … and it is built, by its entry line
    const modes = ev(editor, "(completion-at-point-modes)") as string[];
    const listOf = (names: string[]): string => `(${names.map((name) => `"${name}"`).join(" ")})`;
    expect(info.includes(listOf(modes))).toBe(true); // the example of the reference answers what the code answers
    expect(reference.includes(`(completion-at-point-modes)           ; => ${listOf(modes)}`)).toBe(true);
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    expect(manual.includes("@item TAB\nComplete the name before the cursor (@code{completion-at-point})")).toBe(true); // the source has the item, in the table of the keys of the insert state of the REPL
    const manualInfo = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.info"), "utf8");
    expect(manualInfo.includes("Complete the name before the cursor")).toBe(true); // … and it is built
    expect(manualInfo.includes("TLISP>")).toBe(true); // in the manual that tells the REPL
    // the example of the entry of the primitive answers what the code answers: the first name of a fresh editor is a function
    const names = ev(editor, '(mapcar (lambda (d) (hashmap-get d "name")) (session-defined-names))') as string[];
    expect(names.length).toBeGreaterThan(0);
    expect(ev(editor, '(hashmap-get (car (session-defined-names)) "callable")')).toBe(true);
  });
});
