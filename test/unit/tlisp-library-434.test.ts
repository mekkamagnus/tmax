/**
 * @file tlisp-library-434.test.ts
 * @description SPEC-434 S-16a, S-16b and S-16e: the LIBRARY file, a text of T-Lisp without
 * `defmodule` that each profile evaluates in the environment of the builtins when its interpreter
 * is made. It is empty at this row (a comment, no form). The two loads are seen through a probe in
 * tlisp-library-load-434.test.ts: that file replaces the module of the library, which would reach
 * the rows here too if both were in one file.
 */
import { describe, expect, test } from "bun:test";
import { TLispInterpreterImpl } from "../../src/tlisp/interpreter.ts";
import { TLISP_LIBRARY_SOURCE, loadEmbeddedTlisp, loadTlispLibrary } from "../../src/tlisp/library.ts";

/** The names of the environment of the builtins and of the global one. */
function names(interpreter: TLispInterpreterImpl): { builtins: string[]; global: string[] } {
  const sorted = (map: Map<string, unknown>): string[] => Array.from(map.keys()).sort();
  return { builtins: sorted(interpreter.builtinsEnv.bindings), global: sorted(interpreter.globalEnv.bindings) };
}

describe("SPEC-434 S-16: the library file as it is on disk", () => {
  test("S-16a it holds no form: loaded into an interpreter, it binds no name in the environment of the builtins and none in the global one", () => {
    const interpreter = new TLispInterpreterImpl();
    const before = names(interpreter);
    expect(before.builtins.length).toBeGreaterThan(50);
    loadTlispLibrary(interpreter);
    expect(names(interpreter)).toEqual(before);
  });

  test("S-16b its text is a comment: every line begins with two semicolons, and it names no module form", () => {
    const lines = TLISP_LIBRARY_SOURCE.split("\n").filter((line) => line.trim() !== "");
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.startsWith(";;")).toBe(true);
    expect(TLISP_LIBRARY_SOURCE).not.toContain("defmodule");
  });

  test("S-16e a text that does not evaluate throws an error that names its file", () => {
    expect(() => loadEmbeddedTlisp(new TLispInterpreterImpl(), "zz-434-broken", "(zz-434-no-such-name)"))
      .toThrow(/zz-434-broken.*zz-434-no-such-name/);
  });

  test("S-16f a text that evaluates defines in the environment of the builtins, not in the global one", () => {
    const interpreter = new TLispInterpreterImpl();
    loadEmbeddedTlisp(interpreter, "zz-434-text", "(defun zz-434-text-probe () 1)");
    expect(interpreter.builtinsEnv.bindings.has("zz-434-text-probe")).toBe(true);
    expect(interpreter.globalEnv.bindings.has("zz-434-text-probe")).toBe(false);
    expect(interpreter.execute("(zz-434-text-probe)")).toEqual({ _tag: "Right", right: { type: "number", value: 1 } });
  });
});
