/**
 * @file tlisp-library-434.test.ts
 * @description SPEC-434 S-16: the LIBRARY file, a text of T-Lisp without `defmodule` that each
 * profile evaluates in the environment of the builtins when its interpreter is made. At #434 it was
 * empty (a comment, no form); #435 put its first two functions in it (`macroexpand-1` and
 * `macroexpand`), and S-16a and S-16b were written again for that; #436 put `gensym` in it, a
 * name bound to a lambda by a `defvar`; #437 put `reduce` and its eleven macros in it; #438 put its six functions
 * of the list library in it. So the two loads are seen in
 * two halves: a spy on the loader says that the editor and the standalone call it with their
 * interpreter (it is taken off after each row: every file of a run shares one process); and
 * `loadEmbeddedTlisp`, given a text that defines a function and a macro, says where the names go
 * and who calls them.
 */
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { Either } from "../../src/utils/task-either.ts";
import * as library from "../../src/tlisp/library.ts";
import * as standaloneFormat from "../../src/tlisp/profiles/standalone-format.ts";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import { TLispParser } from "../../src/tlisp/parser.ts";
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
  test("S-16a the library binds what its text defines and nothing else: loaded into a bare interpreter, the names it adds in the environment of the builtins are those of its forms, and it adds none in the global one", () => {
    const interpreter = new TLispInterpreterImpl();
    const before = names(interpreter);
    expect(before.builtins.length).toBeGreaterThan(50);
    library.loadTlispLibrary(interpreter);
    const after = names(interpreter);
    expect(after.global).toEqual(before.global);
    const added = after.builtins.filter((name) => !before.builtins.includes(name));
    // the names the text defines: the second element of each top-level form of the text
    // SPEC-436: the third is a defvar, whose value is a lambda (`gensym`); its second element is the name too
    const parsed = new TLispParser().parseProgram(library.TLISP_LIBRARY_SOURCE);
    if (Either.isLeft(parsed)) throw new Error("the text of the library does not parse");
    const forms = parsed.right.map((form) => form.value as { type: string; value: { type: string; value: unknown }[] });
    const defined = forms.map((form) => form.value[1]!).filter((element) => element.type === "symbol").map((element) => element.value as string);
    // SPEC-437: one defun (`reduce`) and eleven defmacro, after the three of #435 and #436;
    // SPEC-438: six defun (the list library) after them
    expect(defined).toEqual(["macroexpand-1", "macroexpand", "gensym", "reduce", "push", "pop", "incf", "decf", "case", "ecase", "dotimes", "labels", "flet", "prog1", "prog2", "assoc", "memq", "remove", "position", "count", "copy-list"]); // the order of the text
    expect(forms.slice(3).map((form) => form.value[0]!.value)).toEqual(["defun", ...Array<string>(11).fill("defmacro"), ...Array<string>(6).fill("defun")]);
    expect(added).toEqual([...defined].sort()); // the names are read sorted
  });

  test("S-16b its text is not a module: its first line begins with two semicolons, and the word defmodule is not in it", () => {
    const [first] = library.TLISP_LIBRARY_SOURCE.split("\n");
    expect(first!.startsWith(";;")).toBe(true);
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
