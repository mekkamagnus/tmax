/**
 * @file tlisp-library-load-434.test.ts
 * @description SPEC-434 S-16c and S-16d: each profile loads the LIBRARY file in the environment of
 * the builtins when its interpreter is made. The file is empty at this row (a comment, no form), so
 * its module is replaced here by a PROBE (a function and a macro); the editor and the standalone
 * are imported after the replacement, as modules that were not loaded yet.
 */
import { describe, expect, mock, test } from "bun:test";
import * as real from "../../src/tlisp/library.ts";
import { createList, createNumber } from "../../src/tlisp/values.ts";

mock.module("../../src/tlisp/library.ts", () => ({
  ...real,
  TLISP_LIBRARY_SOURCE: `(defun zz-434-library-probe () "The probe of the library." 43)
(defmacro zz-434-library-macro () 44)
`,
}));

/** Calls both from the top level and from inside a module. */
const CALLS = `(list (zz-434-library-probe) (zz-434-library-macro)
       (progn (defmodule zz-434-m (export call) (defun call () (list (zz-434-library-probe) (zz-434-library-macro))))
              (zz-434-m/call)))`;
const ANSWER = createList([createNumber(43), createNumber(44), createList([createNumber(43), createNumber(44)])]);

describe("SPEC-434 S-16c and S-16d: each profile loads the library file in the environment of the builtins", () => {
  test("S-16c the editor: a name of the file is called from the global scope and from a module", async () => {
    const { createEditorFixture } = await import("../helpers/editor-fixture.ts");
    const fixture = await createEditorFixture({ start: false, loadRealCoreBindings: false });
    try {
      const interpreter = fixture.editor.getInterpreter();
      expect(interpreter.execute(CALLS)).toEqual({ _tag: "Right", right: ANSWER });
      expect(interpreter.builtinsEnv.bindings.has("zz-434-library-probe")).toBe(true);
      expect(interpreter.globalEnv.bindings.has("zz-434-library-probe")).toBe(false);
    } finally { fixture.dispose(); }
  });

  test("S-16d the standalone: the same two calls", async () => {
    const { createStandaloneInterpreter } = await import("../../src/tlisp/profiles/standalone.ts");
    const interpreter = createStandaloneInterpreter({ allowShell: false });
    expect(interpreter.execute(CALLS)).toEqual({ _tag: "Right", right: ANSWER });
    expect(interpreter.builtinsEnv.bindings.has("zz-434-library-probe")).toBe(true);
    expect(interpreter.globalEnv.bindings.has("zz-434-library-probe")).toBe(false);
  });
});
