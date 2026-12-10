/**
 * @file tlisp-library-434.test.ts
 * @description SPEC-434 S-16: the LIBRARY file, a text of T-Lisp without `defmodule` that each
 * profile evaluates in the environment of the builtins when its interpreter is made. It is empty at
 * this row (a comment, no form). So the two loads are seen in two halves: a spy on the loader says
 * that the editor and the standalone call it with their interpreter (it is taken off after each
 * row: every file of a run shares one process); and `loadEmbeddedTlisp`, given a text that defines
 * a function and a macro, says where the names go and who calls them.
 */
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import * as library from "../../src/tlisp/library.ts";
import * as standaloneFormat from "../../src/tlisp/profiles/standalone-format.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createList, createNumber } from "../../src/tlisp/values.ts";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";

/** A text as rows 3 to 6 will put in the library: one function and one macro. */
const TEXT = `(defun zz-434-library-probe () "The probe of the library." 43)
(defmacro zz-434-library-macro () 44)
`;
/** Calls both from the top level and from inside a module. */
const CALLS = `(list (zz-434-library-probe) (zz-434-library-macro)
       (progn (defmodule zz-434-m (export call) (defun call () (list (zz-434-library-probe) (zz-434-library-macro))))
              (zz-434-m/call)))`;
const ANSWER: TLispValue = createList([createNumber(43), createNumber(44), createList([createNumber(43), createNumber(44)])]);

/** The names of the environment of the builtins and of the global one. */
function names(interpreter: TLispInterpreterImpl): { builtins: string[]; global: string[] } {
  const sorted = (map: Map<string, unknown>): string[] => Array.from(map.keys()).sort();
  return { builtins: sorted(interpreter.builtinsEnv.bindings), global: sorted(interpreter.globalEnv.bindings) };
}

let fixture: EditorFixture | undefined;
let spy: ReturnType<typeof spyOn<typeof library, "loadTlispLibrary">> | undefined;

afterEach(() => {
  spy?.mockRestore();
  spy = undefined;
  fixture?.dispose();
  fixture = undefined;
});

describe("SPEC-434 S-16: the library and its loading", () => {
  test("S-16a the library holds no form: loaded into an interpreter, it binds no name in the environment of the builtins and none in the global one", () => {
    const interpreter = new TLispInterpreterImpl();
    const before = names(interpreter);
    expect(before.builtins.length).toBeGreaterThan(50);
    library.loadTlispLibrary(interpreter);
    expect(names(interpreter)).toEqual(before);
  });

  test("S-16b its text is a comment: every line that is not blank begins with two semicolons, and the word defmodule is not in it", () => {
    const lines = library.TLISP_LIBRARY_SOURCE.split("\n").filter((line) => line.trim() !== "");
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.startsWith(";;")).toBe(true);
    expect(library.TLISP_LIBRARY_SOURCE).not.toContain("defmodule");
  });

  test("S-16c the editor loads it: an Editor made calls the loader once, with its own interpreter", async () => {
    spy = spyOn(library, "loadTlispLibrary");
    fixture = await createEditorFixture({ start: false, loadRealCoreBindings: false });
    const interpreter = fixture.editor.getInterpreter();
    expect(spy.mock.calls.length).toBe(1);
    expect(spy.mock.calls[0]![0]).toBe(interpreter);
  });

  test("S-16d the standalone loads it: createStandaloneInterpreter calls the loader once, with its interpreter, after format is defined", () => {
    // both loads are calls into another module, which a spy sees; what a spy does not see is the call of
    // `loadEmbeddedTlisp` inside `library.ts`
    spy = spyOn(library, "loadTlispLibrary");
    const formatSpy = spyOn(standaloneFormat, "registerStandaloneFormat");
    try {
      const interpreter = createStandaloneInterpreter({ allowShell: false });
      expect(spy.mock.calls.length).toBe(1);
      expect(spy.mock.calls[0]![0]).toBe(interpreter);
      expect(formatSpy.mock.calls.length).toBe(1);
      expect(formatSpy.mock.invocationCallOrder[0]!).toBeLessThan(spy.mock.invocationCallOrder[0]!);
    } finally { formatSpy.mockRestore(); }
  });

  test("S-16e a text that does not evaluate throws an error that names the text and the message", () => {
    expect(() => library.loadEmbeddedTlisp(new TLispInterpreterImpl(), "zz-434-broken", "(zz-434-no-such-name)"))
      .toThrow(/zz-434-broken.*zz-434-no-such-name/);
  });

  test("S-16f a text that evaluates defines in the environment of the builtins: its function and its macro are called from the top level and from a module", () => {
    const interpreter = new TLispInterpreterImpl();
    library.loadEmbeddedTlisp(interpreter, "zz-434-text", TEXT);
    expect(interpreter.builtinsEnv.bindings.has("zz-434-library-probe")).toBe(true);
    expect(interpreter.globalEnv.bindings.has("zz-434-library-probe")).toBe(false);
    expect(interpreter.execute(CALLS)).toEqual({ _tag: "Right", right: ANSWER });
    // a function of the text has its definition in a source of its own, named after the text
    const probe = interpreter.builtinsEnv.bindings.get("zz-434-library-probe") as { definitionLocation?: { source?: { identity?: unknown } } };
    expect(probe.definitionLocation?.source?.identity).toEqual({ module: "zz-434-text", origin: "embedded", location: "<embedded:zz-434-text>" });
  });
});
