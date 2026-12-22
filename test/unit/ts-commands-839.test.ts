/**
 * @file ts-commands-839.test.ts
 * @description #839 (piece 1, SPEC-839): a command of TypeScript declares `(interactive)` where it is
 *   written — `interactiveCommand` (`src/tlisp/command.ts`) marks the builtin, and `registeredBuiltin`, the one
 *   function that makes the value a builtin is registered under (called by the two methods of the interpreter,
 *   by the definer of the stdlib in the evaluator, and through the hand-over of the doors that wrap), puts the
 *   flag `interactive` on that value. `callable-command-details` reads the flag alone, for a builtin as for a
 *   defun; the list written by hand (`TS_COMMAND_NAMES`) is gone.
 *
 * Four levels, each with its own proof:
 * 1. THE TABLE (C-3, C-4, C-5): the commands of the M-x table of a started editor — which names, and that a
 *    builtin is one by the flag only. These rows import nothing of the piece: they are red on main by what
 *    the table holds (`delete-other-windows` is not a command there).
 * 2. THE CLASS (C-6): every primitive of TypeScript that a key calls by its bare name is a command, except the
 *    internal plumbing that #249 named.
 * 3. THE DECLARATION AND THE DOORS (C-1, C-2): the mark on the builtin; the value a builtin is registered
 *    under; each door through which a builtin can be declared — the interpreter, the definer of the stdlib,
 *    a raw primitive, the primitives of the keymaps (the last two wrap the builtin, and hand the declaration
 *    over) — run by a row through its own code.
 * 4. THE REAL PATH (C-7): M-x `delete-other-windows` typed in the terminal client, in a pseudo-terminal, on a
 *    daemon of this process (`test/helpers/tui-client-pty.ts`). The second window is made BY A KEY (`C-w s`):
 *    a split made in the daemon before the client connects draws two panes without the text of the buffer
 *    (measured on main, `GRADE/839/logs/probe-real-6.log`; a thing of main outside this piece).
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TextBuffer } from "../../src/core/contracts/buffer.ts";
import type { TLispEnvironment, TLispFunction, TLispFunctionImpl, TLispValue } from "../../src/tlisp/types.ts";
import { createNil } from "../../src/tlisp/values.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createEditorFixture, createStartedEditor, executeTlisp, expectRight } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

/** A T-Lisp form evaluated as a program evaluates it (the global scope); its answer, or `ERROR …`. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plain(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return plain(x.value);
    return v;
  };
  return plain(r.right);
};
/** The text of the buffer NAME, read where the buffer is: nothing is switched. */
const textOf = (ed: Editor, name: string): string => {
  const buffer = (ed.getState().buffers as Map<string, TextBuffer>).get(name);
  return buffer ? expectRight(buffer.getContent()) : `<no buffer ${name}>`;
};
/** The names of the M-x table (`callable-command-details t`), sorted. */
const commandNames = (ed: Editor): string[] => (ev(ed, '(mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details t))') as string[]).sort();
/** The function a name resolves to in the scope a command is called in (the scope the table collects). */
const globalFunction = (ed: Editor, name: string): TLispFunction | undefined => {
  const found = ed.getInterpreter().globalEnv.lookup(name);
  return found?.type === "function" ? (found as TLispFunction) : undefined;
};
/** True of a function written in TypeScript: it has no body of T-Lisp to evaluate. */
const isTsBuiltin = (fn: TLispFunction | undefined): boolean => fn !== undefined && fn.bodyEval === undefined;
/** Every name bound in the scope a command is called in (the globals and their parents), with its value. */
const visibleGlobals = (ed: Editor): Map<string, TLispValue> => {
  const out = new Map<string, TLispValue>();
  let env: TLispEnvironment | undefined = ed.getInterpreter().globalEnv;
  while (env) {
    for (const [name, value] of env.bindings) if (!out.has(name)) out.set(name, value);
    env = env.parent;
  }
  return out;
};
/** The names a key binding calls by its bare name: a binding whose whole command is `(name)`. */
const boundByBareName = (ed: Editor): Map<string, string[]> => {
  const out = new Map<string, string[]>();
  const mappings = (ed as unknown as { keyMappings: Map<string, { command: string }[]> }).keyMappings;
  for (const [key, list] of mappings) {
    for (const mapping of list) {
      const match = /^\(([^\s()]+)\)$/.exec(mapping.command);
      if (!match?.[1]) continue;
      out.set(match[1], [...(out.get(match[1]) ?? []), key]);
    }
  }
  return out;
};

/** The commands of TypeScript on main `10db9d80` (the fourteen of its list) and the one the list lost. */
const TS_COMMANDS = [
  "delete-other-windows",
  "editor-quit",
  "line-first-non-blank",
  "line-last-column",
  "redo",
  "search-next",
  "search-previous",
  "split-window-below",
  "split-window-right",
  "tab-next",
  "tab-prev",
  "undo",
  "word-under-cursor-next",
  "word-under-cursor-previous",
  "yank-pop",
];

/**
 * The primitives of TypeScript that a key calls by its bare name and that are NOT commands: the internal
 * plumbing of #249 (each is named by `INTERNAL_PLUMBING` of `mx-interactive-only.test.ts`). A command is never
 * added here: it declares itself.
 */
const PLUMBING_OF_TYPESCRIPT = [
  "editor-enter-command-mode",
  "editor-execute-command-line",
  "editor-exit-command-mode",
  "editor-handle-space",
  "visual-enter-block-mode",
  "visual-enter-char-mode",
  "visual-enter-line-mode",
  "visual-exit",
];

describe("#839 C-3, C-4: the M-x table of a started editor", () => {
  test("C-4 the commands of TypeScript in the table are these fifteen names, each once", async () => {
    const ed = await createStartedEditor("");
    const globals = visibleGlobals(ed);
    const names = commandNames(ed);
    const tsCommands = names.filter((name) => isTsBuiltin(globals.get(name) as TLispFunction | undefined));
    expect(tsCommands).toEqual([...TS_COMMANDS].sort());
    for (const name of TS_COMMANDS) expect(names.filter((n) => n === name)).toHaveLength(1);
  });

  test("C-3 a defun is a command by its (interactive) and is not without it, as a builtin is a command by its flag", async () => {
    const ed = await createStartedEditor("");
    ev(ed, '(defun ts839-declared () "doc" (interactive) nil)');
    ev(ed, '(defun ts839-plain () "doc" nil)');
    const names = commandNames(ed);
    expect(names).toContain("ts839-declared");
    expect(names).not.toContain("ts839-plain");
    expect(globalFunction(ed, "ts839-declared")?.interactive).toBe(true);
    expect(globalFunction(ed, "ts839-plain")?.interactive).toBeUndefined();
  });

  test("C-3 a defun defined under the name of a command of TypeScript is a command by its own (interactive), and is not without it: the name alone makes no command", async () => {
    const ed = await createStartedEditor("");
    expect(commandNames(ed)).toContain("undo");
    ev(ed, '(defun undo () "the words of the user" nil)');
    expect(commandNames(ed)).not.toContain("undo");
    ev(ed, '(defun undo () "the words of the user" (interactive) nil)');
    expect(commandNames(ed)).toContain("undo");
    expect(globalFunction(ed, "undo")?.interactive).toBe(true);
  });

  test("C-3 no primitive of TypeScript is in the table whose function does not carry interactive true, and none that carries it is left out", async () => {
    const ed = await createStartedEditor("");
    const globals = visibleGlobals(ed);
    const names = new Set(commandNames(ed));
    const builtins = [...globals].filter(([, value]) => isTsBuiltin(value as TLispFunction));
    expect(builtins.length).toBeGreaterThan(100); // the scope holds the primitives of the editor
    for (const [name, value] of builtins) {
      expect({ name, inTable: names.has(name) }).toEqual({ name, inTable: (value as TLispFunction).interactive === true });
    }
  });

  test("C-3 the column interactive of the table says true of every command and false of every other callable: the full table answers it for each name as the guard of M-x reads it", async () => {
    const ed = await createStartedEditor("");
    ev(ed, '(defun ts839-declared () "doc" (interactive) nil)');
    ev(ed, '(defun ts839-plain () "doc" nil)');
    const full = ev(ed, '(mapcar (lambda (d) (list (hashmap-get d "name") (hashmap-get d "interactive"))) (callable-command-details))') as [string, boolean | null][];
    expect(full.length).toBeGreaterThan(1000); // the whole table was read
    const commands = new Set(commandNames(ed));
    const seenOnce = new Set<string>();
    for (const [name, flag] of full) {
      expect(seenOnce.has(name), `${name} once in the full table`).toBe(false);
      seenOnce.add(name);
      expect({ name, flag }).toEqual({ name, flag: commands.has(name) });
    }
    expect([...seenOnce].sort()).toEqual([...commands].concat([...seenOnce].filter((name) => !commands.has(name))).sort());
    for (const name of ["undo", "delete-other-windows", "ts839-declared"]) expect(full.find(([n]) => n === name)?.[1]).toBe(true);
    for (const name of ["cursor-line", "editor-handle-space", "ts839-plain"]) expect(full.find(([n]) => n === name)?.[1]).toBe(false);
    // the guard of M-x (T-Lisp) reads that column: by the column alone it says no (nil) to a plumbing name
    // offered as a command, and yes to a command whose column is true
    expect(ev(ed, '(command-detail-interactive-p (hashmap "name" "editor-handle-space" "interactive" nil))')).toBe(null);
    expect(Boolean(ev(ed, '(command-detail-interactive-p (hashmap "name" "editor-handle-space" "interactive" t))'))).toBe(true);
  });

  test("C-5 delete-other-windows is offered by M-x: it is in the table and among the candidates of T-Lisp", async () => {
    const ed = await createStartedEditor("");
    expect(commandNames(ed)).toContain("delete-other-windows");
    ev(ed, "(command-completion-refresh)");
    const offered = ev(ed, '(mapcar (lambda (c) (hashmap-get c "value")) (command-completion-table "" ""))') as string[];
    expect(offered).toContain("delete-other-windows");
  });

  test("C-5 by keys in the editor: SPC ; delete-other-windows Enter closes the other window and leaves the normal state", async () => {
    const fixture = await createEditorFixture({ initialContent: "a\nb\n" });
    const { editor } = fixture;
    try {
      executeTlisp(editor, '(progn (split-window "horizontal") nil)');
      expect(ev(editor, "(window-count)")).toBe(2);
      await editor.handleKey(" ");
      await editor.handleKey(";");
      expect(editor.getEditorState().mode).toBe("mx");
      for (const key of "delete-other-windows") await editor.handleKey(key);
      expect(editor.getEditorState().minibufferView?.input).toBe("delete-other-windows");
      await editor.handleKey("Enter");
      expect(ev(editor, "(window-count)")).toBe(1);
      expect(editor.getEditorState().mode).toBe("normal");
    } finally {
      fixture.dispose();
    }
  });
});

describe("#839 C-6: the class stays closed", () => {
  test("C-6 every primitive of TypeScript that a key binding calls by its bare name is an M-x command, except the internal plumbing; each name of the plumbing is bound by its bare name and is not a command", async () => {
    const ed = await createStartedEditor("");
    const globals = visibleGlobals(ed);
    const commands = new Set(commandNames(ed));
    const bound = boundByBareName(ed);
    expect(bound.size).toBeGreaterThan(100); // the bindings of the core are loaded
    const tsBound = [...bound].filter(([name]) => isTsBuiltin(globals.get(name) as TLispFunction | undefined));
    expect(tsBound.length).toBeGreaterThanOrEqual(TS_COMMANDS.length);
    const notCommands = tsBound.filter(([name]) => !commands.has(name)).map(([name]) => name).sort();
    expect(notCommands).toEqual([...PLUMBING_OF_TYPESCRIPT].sort());
    for (const name of PLUMBING_OF_TYPESCRIPT) {
      // the list cannot grow stale in silence: a name stays here only while a key calls it and it is not a command
      expect(isTsBuiltin(globalFunction(ed, name))).toBe(true);
      expect(bound.get(name)?.length ?? 0).toBeGreaterThan(0);
      expect(commands.has(name)).toBe(false);
    }
  });
});

describe("#839 C-1, C-2: the declaration is on the function", () => {
  /** The module of the piece is imported inside its rows: the rows of the table and of the class run without it. */
  const helpers = (): Promise<typeof import("../../src/tlisp/command.ts")> => import("../../src/tlisp/command.ts");

  test("C-2 interactiveCommand marks the function it is given, and declaresInteractive reads the mark of that one and of nothing else", async () => {
    const { declaresInteractive, interactiveCommand } = await helpers();
    const marked = interactiveCommand((): number => 1);
    const plain = (): number => 1;
    expect(declaresInteractive(marked)).toBe(true);
    expect(declaresInteractive(plain)).toBe(false);
    expect(declaresInteractive(undefined)).toBe(false);
    expect(declaresInteractive({ interactive: true })).toBe(false); // the mark is read of a function only
    expect(marked()).toBe(1); // the same function, not a wrapper
  });

  /** A builtin: nil without an argument, an error with one (the builtin still reads its arguments after it is declared). */
  const makeImpl = (): TLispFunctionImpl => (args) =>
    args.length === 0 ? Either.right(createNil()) : Either.left({ type: "EvalError", variant: "RuntimeError", message: "ts839-declared takes no argument" });

  test("C-1 THE DOOR OF THE INTERPRETER: a builtin defined with the declaration is an M-x command with interactive true; the same builtin without the declaration is neither", async () => {
    const { interactiveCommand } = await helpers();
    const ed = await createStartedEditor("");
    ed.getInterpreter().defineBuiltin("ts839-declared", interactiveCommand(makeImpl()));
    ed.getInterpreter().defineBuiltin("ts839-undeclared", makeImpl());
    expect(commandNames(ed)).toContain("ts839-declared");
    expect(commandNames(ed)).not.toContain("ts839-undeclared");
    expect(globalFunction(ed, "ts839-declared")?.interactive).toBe(true);
    expect(globalFunction(ed, "ts839-undeclared")?.interactive).toBeUndefined();
    // the builtin is still what it was: it runs, and its arguments are read
    expect(ev(ed, "(ts839-declared)")).toBe(null);
    expect(String(ev(ed, "(ts839-declared 1)")).startsWith("ERROR")).toBe(true);
  });

  test("C-1 THE DOOR WITH THE AWAITED HALF: a builtin defined with an awaited half and the declaration is registered with interactive true", async () => {
    const { interactiveCommand } = await helpers();
    const ed = await createStartedEditor("");
    const defineAsync = ed.getInterpreter().defineAsyncBuiltin;
    expect(defineAsync).toBeDefined(); // the interpreter of the editor has the door
    defineAsync!.call(
      ed.getInterpreter(),
      "ts839-async-declared",
      interactiveCommand(() => Either.right(createNil())),
      () => Promise.resolve(Either.right(createNil())),
    );
    expect(globalFunction(ed, "ts839-async-declared")?.interactive).toBe(true);
    expect(commandNames(ed)).toContain("ts839-async-declared");
  });

  test("C-1 THE FUNCTION VALUE A BUILTIN IS REGISTERED UNDER: declared, it carries interactive true — with an awaited half too; not declared, it carries no flag", async () => {
    const { declaresInteractive, interactiveCommand, registeredBuiltin } = await helpers();
    const make = (): TLispFunctionImpl => () => Either.right(createNil());
    const declared = interactiveCommand(make()); // the builtin is marked, not the function that makes it
    const plain = make();
    expect(declaresInteractive(make)).toBe(false);
    expect(registeredBuiltin("ts839-value", declared).interactive).toBe(true);
    expect(registeredBuiltin("ts839-value", plain).interactive).toBeUndefined();
    const withHalf = registeredBuiltin("ts839-value", declared, () => Promise.resolve(Either.right(createNil())));
    expect({ flag: withHalf.interactive, half: typeof withHalf.asyncValue, name: withHalf.name, type: withHalf.type })
      .toEqual({ flag: true, half: "function", name: "ts839-value", type: "function" });
  });

  /** The environment of the builtins of a started editor: where the definer of the stdlib defines. */
  const builtinsEnvOf = (ed: Editor): TLispEnvironment => (ed.getInterpreter() as unknown as { builtinsEnv: TLispEnvironment }).builtinsEnv;

  test("C-1 THE DOOR OF THE STDLIB: a builtin defined through the definer of an environment with the declaration is an M-x command with interactive true, its awaited half kept; the same without the declaration is not", async () => {
    const { definerInto, interactiveCommand } = await helpers();
    const ed = await createStartedEditor("");
    const definer = definerInto(builtinsEnvOf(ed));
    definer.defineBuiltin("ts839-stdlib-declared", interactiveCommand(makeImpl()));
    definer.defineBuiltin("ts839-stdlib-undeclared", makeImpl());
    definer.defineAsyncBuiltin("ts839-stdlib-async-declared", interactiveCommand(makeImpl()), () => Promise.resolve(Either.right(createNil())));
    expect(commandNames(ed)).toContain("ts839-stdlib-declared");
    expect(commandNames(ed)).toContain("ts839-stdlib-async-declared");
    expect(commandNames(ed)).not.toContain("ts839-stdlib-undeclared");
    expect(globalFunction(ed, "ts839-stdlib-declared")?.interactive).toBe(true);
    expect(globalFunction(ed, "ts839-stdlib-undeclared")?.interactive).toBeUndefined();
    expect(typeof globalFunction(ed, "ts839-stdlib-async-declared")?.asyncValue).toBe("function");
  });

  test("C-1 THE DOOR OF A RAW PRIMITIVE: a raw primitive declared a command is an M-x command with interactive true; not declared it is not; a failure it throws is an error of evaluation", async () => {
    const { interactiveCommand } = await helpers();
    const { defineRawPrimitive } = await import("../../src/editor/api/raw-primitive.ts");
    const ed = await createStartedEditor("");
    // ONE FUNCTION OBJECT BY NAME: the mark is ON the function (interactiveCommand mutates it), so a declared
    // and an undeclared name never share one object
    defineRawPrimitive(ed.getInterpreter(), "ts839-raw-declared", interactiveCommand(() => createNil()));
    defineRawPrimitive(ed.getInterpreter(), "ts839-raw-undeclared", () => createNil());
    defineRawPrimitive(ed.getInterpreter(), "ts839-raw-throws", () => {
      throw new Error("the raw primitive failed");
    });
    expect(commandNames(ed)).toContain("ts839-raw-declared");
    expect(commandNames(ed)).not.toContain("ts839-raw-undeclared");
    expect(commandNames(ed)).not.toContain("ts839-raw-throws");
    expect(globalFunction(ed, "ts839-raw-declared")?.interactive).toBe(true);
    expect(globalFunction(ed, "ts839-raw-undeclared")?.interactive).toBeUndefined();
    expect(ev(ed, "(ts839-raw-declared)")).toBe(null);
    expect(String(ev(ed, "(ts839-raw-throws)"))).toMatch(/^ERROR .*the raw primitive failed/);
  });

  test("C-1 THE DOOR OF THE KEYMAP OPS: a primitive of the keymaps declared a command is an M-x command with interactive true; not declared it is not; a failure that is a message is an error of evaluation", async () => {
    const { interactiveCommand } = await helpers();
    const { defineKeymapOps } = await import("../../src/editor/api/keymap-ops.ts");
    const ed = await createStartedEditor("");
    defineKeymapOps(ed.getInterpreter(), new Map([
      ["ts839-keymap-declared", interactiveCommand((): Either<string, TLispValue> => Either.right(createNil()))],
      ["ts839-keymap-undeclared", (): Either<string, TLispValue> => Either.right(createNil())],
      ["ts839-keymap-fails", (): Either<string, TLispValue> => Either.left("the keymap op failed")],
    ]));
    expect(commandNames(ed)).toContain("ts839-keymap-declared");
    expect(commandNames(ed)).not.toContain("ts839-keymap-undeclared");
    expect(commandNames(ed)).not.toContain("ts839-keymap-fails");
    expect(globalFunction(ed, "ts839-keymap-declared")?.interactive).toBe(true);
    expect(globalFunction(ed, "ts839-keymap-undeclared")?.interactive).toBeUndefined();
    expect(ev(ed, "(ts839-keymap-declared)")).toBe(null);
    expect(String(ev(ed, "(ts839-keymap-fails)"))).toMatch(/^ERROR .*the keymap op failed/);
  });

  test("C-2 A DOOR THAT WRAPS: carryDeclaration gives the wrapper the declaration of the implementation it wraps, and nothing when that one declares nothing", async () => {
    const { carryDeclaration, declaresInteractive, interactiveCommand } = await helpers();
    const declared = interactiveCommand((): number => 1);
    const plain = (): number => 1;
    const wrapperOfDeclared = carryDeclaration(declared, (): number => 2);
    const wrapperOfPlain = carryDeclaration(plain, (): number => 2);
    expect(declaresInteractive(wrapperOfDeclared)).toBe(true);
    expect(wrapperOfDeclared()).toBe(2); // the wrapper is the function that runs
    expect(wrapperOfDeclared).not.toBe(declared);
    expect(declaresInteractive(wrapperOfPlain)).toBe(false);
    // a function value of the interpreter made from nothing that declares keeps no flag
    const value = carryDeclaration(plain, { interactive: undefined });
    expect(value.interactive).toBeUndefined();
    const declaredValue = carryDeclaration(declared, { interactive: undefined as boolean | undefined });
    expect(declaredValue.interactive).toBe(true);
  });

  test("C-1, C-2 in a started editor every primitive of the API that declares itself a command is registered with interactive true, and no other builtin of the API is", async () => {
    const { declaresInteractive } = await helpers();
    const { createEditorAPI } = await import("../../src/editor/tlisp-api.ts");
    const ed = await createStartedEditor("");
    const api = createEditorAPI((ed as unknown as { apiContext: Parameters<typeof createEditorAPI>[0] }).apiContext);
    const declared = [...api].filter(([, fn]) => declaresInteractive(fn)).map(([name]) => name).sort();
    // the commands are declared in TWO places: the contributions of the API (ten) and the maps the editor
    // builds itself with its own accessors (windows and tabs: five; `createWindowOps`, `createTabOps`)
    const IN_THE_MAPS_OF_THE_EDITOR = ["delete-other-windows", "split-window-below", "split-window-right", "tab-next", "tab-prev"];
    expect(IN_THE_MAPS_OF_THE_EDITOR.every((name) => TS_COMMANDS.includes(name))).toBe(true);
    expect(declared).toEqual(TS_COMMANDS.filter((name) => !IN_THE_MAPS_OF_THE_EDITOR.includes(name)).sort());
    for (const name of declared) {
      expect(globalFunction(ed, name)?.interactive, name).toBe(true);
    }
    for (const name of api.keys()) {
      if (declared.includes(name)) continue;
      const fn = globalFunction(ed, name);
      // a defun of the top level that took the name of a primitive is a command by ITS declaration, not by this row
      if (!isTsBuiltin(fn)) continue;
      expect(fn?.interactive, name).toBeUndefined();
    }
  });

  test("C-2 the list written by hand is gone from the editor: no set of names decides that a builtin is a command", async () => {
    const source = await Bun.file("src/editor/editor.ts").text();
    expect(source).not.toContain("TS_COMMAND_NAMES");
  });
});

/** The real path (the order: a measure names the key that arrived). */
describe("#839 C-7 — the real path: M-x delete-other-windows typed in the terminal client, a pseudo-terminal of 80 by 24", () => {
  const CW = "\x17"; // the byte of C-w, as a terminal delivers it
  /** The rows of a frame without the gutter of a line number. */
  const lines = (f: ScreenFrame): string[] => f.text.split("\n").map((l) => l.replace(/^ *\d+ *│/, "").trimEnd());
  const dividers = (f: ScreenFrame): number => lines(f).filter((l) => /^─+$/.test(l)).length;
  const modeLine = (f: ScreenFrame): string => lines(f).at(-1) ?? "";
  /** The row of the prompt: the line that begins with M-x (what the minibuffer shows, with its count or its verdict). */
  const promptRow = (f: ScreenFrame): string => lines(f).find((l) => l.startsWith("M-x ")) ?? "";
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let files: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i839-home-"));
    files = mkdtempSync(join(tmpdir(), "i839-files-"));
    writeFileSync(join(files, "a.txt"), "a1\na2\na3\na4\na5\na6\n");
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("ts-commands-839-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });

  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
    rmSync(files, { recursive: true, force: true });
  });

  /** The file open in the editor of the daemon, the cursor on line 1, column 1, ONE window; a client that took a key. */
  const start = async (): Promise<{ ed: Editor; press: (keys: string, what: string, accepts: (f: ScreenFrame) => boolean) => Promise<ScreenFrame> }> => {
    const ed = (server as unknown as { editor: Editor }).editor;
    executeTlisp(ed, `(progn (find-file "${join(files, "a.txt")}") (switch-to-buffer "${join(files, "a.txt")}") (cursor-move 0 0) (message "") nil)`);
    client = startTuiInPty(sockPath, isoHome, 80, 24);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys(); // no key of the test is written before the client takes one
    const c = client;
    return {
      ed,
      press: async (keys, what, accepts) => { const mark = c.mark(); c.write(keys); return c.waitForFrame(accepts, what, mark, 20_000); },
    };
  };

  test("C-7 THE REAL PATH: after C-w s drew two windows, SPC ; then delete-other-windows and Enter leave one window; the prompt never says No match and the editor is back in the normal state", async () => {
    const { ed, press } = await start();
    expect(ev(ed, "(window-count)")).toBe(1);
    await press(`${CW}s`, "two windows drawn", (f) => dividers(f) === 1);
    expect(ev(ed, "(window-count)")).toBe(2);
    const leader = await press(" ", "the leader indicator", (f) => lines(f).includes("SPC-"));
    expect(dividers(leader)).toBe(1);
    await press(";", "the prompt of M-x", (f) => promptRow(f).startsWith("M-x"));
    expect(ev(ed, "(editor-mode)")).toBe("mx");
    // EVERY frame drawn while the name was typed is read: one key by one key, the row of the prompt after each
    const promptsWhileTyped: string[] = [];
    let typedSoFar = "";
    for (const key of "delete-other-windows") {
      typedSoFar += key;
      const frame = await press(key, `the prompt after ${JSON.stringify(typedSoFar)}`, (f) => promptRow(f).includes(typedSoFar));
      promptsWhileTyped.push(promptRow(frame));
    }
    expect(promptsWhileTyped).toHaveLength("delete-other-windows".length);
    expect(promptsWhileTyped.filter((row) => /No match/.test(row))).toEqual([]);
    expect(ev(ed, "(window-count)")).toBe(2); // nothing ran while the name was typed
    const done = await press("\r", "the second window closed", (f) => dividers(f) === 0);
    expect(ev(ed, "(window-count)")).toBe(1);
    expect(ev(ed, "(editor-mode)")).toBe("normal");
    expect(modeLine(done).startsWith("--NORMAL--")).toBe(true);
    expect(textOf(ed, join(files, "a.txt"))).toBe("a1\na2\na3\na4\na5\na6\n");
  }, 120_000);
});
