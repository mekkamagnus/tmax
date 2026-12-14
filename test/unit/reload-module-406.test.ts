/**
 * @file reload-module-406.test.ts
 * @description #406 / SPEC-406: a changed module loaded again into the running editor.
 *
 * The rows of the criteria R-1 to R-11. The module of the rows (`mod406`) lives in a private folder that the
 * loader of the editor searches (`TLISP_PATH`), and is loaded the first time by `require-module`, as any
 * module is. R-13 (the full unit suite and the sweep once) is judged at the chain of the end, and R-12 is
 * the red of this file on the code before and its mutations (GRADE/406).
 */

import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture } from "../helpers/editor-fixture.ts";
import { FileSystemImpl } from "../../src/core/filesystem.ts";
import { tokenizeTerminalInput } from "../../src/frontend/render/input.ts";
import { Either } from "../../src/utils/task-either.ts";
import { createList, createNil } from "../../src/tlisp/values.ts";

/** A T-Lisp value as a plain value: a list becomes an array, a hashmap an object, nil becomes null. */
const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (v === null || typeof v !== "object") return v;
  if (v.type === "nil") return null;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (Array.isArray(v)) return v.map(plain);
  if (v instanceof Map) return Object.fromEntries([...v].map(([key, x]) => [plain(key), plain(x)]));
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [plain(k), plain(x)]));
  return "value" in v ? plain(v.value) : v;
};

const MOD = "mod406";

/**
 * The module of the rows. CMD is what its command inserts, SIBLING what its sibling answers, GONE tells
 * whether it defines and exports `gone406` (`caller406` calls it from inside the module, in every
 * text), and TAIL holds forms before its last two lines.
 */
const moduleText = (cmd: string, sibling: string, gone: boolean, tail = "") => `(defmodule mod406
  (export cmd406 tick406 loads406 held406 reader406 bump406 sibling406 caller406${gone ? " gone406" : ""})
  (defvar mod406-count 0)
  (defvar mod406-shared 0)
  (defvar mod406-loads 0)
  (defun mod406-count-up () (progn (setq mod406-loads (+ mod406-loads 1)) mod406-loads))
  (defvar mod406-computed (mod406-count-up))
  (defvar mod406-computed-2 (mod406-count-up))
  (defun loads406 () mod406-loads)
  (defun tick406 () (progn (setq mod406-count (+ mod406-count 1)) mod406-count))
  (defun held406 () (progn (setq mod406-shared (+ mod406-shared 1)) (sibling406)))
  (defun reader406 () mod406-shared)
  (defun bump406 () (progn (setq mod406-shared (+ mod406-shared 1)) mod406-shared))
  (defun sibling406 () :${sibling})
  ${gone ? "(defun gone406 () :gone)" : "(defvar mod406-no-gone nil)"}
  (defun caller406 () (gone406))
  (defun cmd406 () (buffer-insert "${cmd}"))
  (major-mode-register "reload406-mode" '() nil)
  (key-bind "Q" "(cmd406)" "normal" "reload406-mode")
${tail})
`;

const V1 = moduleText("one", "one", true);
const V2 = moduleText("two", "two", false);
const V3 = moduleText("three", "three", false);
/** V2, then a key bound by the body, a write into the module and a defvar whose value fails. */
const BROKEN = moduleText("three", "three", false,
  `  (key-bind "Y" "(cmd406)" "normal" "reload406-mode")\n  (setq mod406-count 99)\n  (defvar mod406-boom (mod406-nothing))\n`);
/** The line (from 1) and the column (from 1) of the name that fails in BROKEN. */
const BOOM_LINE = BROKEN.slice(0, BROKEN.indexOf("(defvar mod406-boom")).split("\n").length;
const BOOM_COLUMN = BROKEN.split("\n")[BOOM_LINE - 1]!.indexOf("mod406-nothing") + 1;

const USER = `(defmodule user406
  (export use406 bare406)
  (require-module mod406)
  (defun use406 () (mod406/cmd406))
  (defun bare406 () (cmd406))
)
`;

/** One editor that reads the disk, whose loader searches a private folder, with `mod406` loaded from it (V1). */
async function setup() {
  const dir = mkdtempSync(join(tmpdir(), "reload406-"));
  const file = join(dir, "mod406.tlisp");
  writeFileSync(file, V1);
  // The loader and the reload of the editor read TLISP_PATH when the editor is made
  const savedPath = process.env.TLISP_PATH;
  process.env.TLISP_PATH = dir;
  const fixture = await createEditorFixture({ initialContent: "", filesystem: new FileSystemImpl() });
  const interp = fixture.editor.getInterpreter();
  const ev = (expr: string) => fixture.executeTlisp(expr).value;
  /** The answer of a form, or `ERROR …` with the message of its failure. */
  const tryEv = (expr: string): unknown => {
    const result = interp.execute(expr);
    return Either.isLeft(result) ? `ERROR ${result.left.message}` : plain(result.right);
  };
  const keys = async (input: string) => {
    for (const key of tokenizeTerminalInput(input).keys) await fixture.editor.handleKey(key);
  };
  ev(`(require-module "${MOD}")`);
  const record = () => interp.moduleRegistry.resolve(MOD)!;
  /** What the body of a module hands to the editor through `keep406`, a builtin (as a hook takes a function value): a
   *  module cannot write a variable of the global environment (its chain does not reach it). */
  const kept: unknown[] = [];
  interp.defineBuiltin("keep406", (args) => { kept.push(args[0]); return Either.right(createNil()); });
  const callKept = (): unknown => {
    const answer = interp.eval(createList([kept[0] as never]));
    return Either.isLeft(answer) ? `ERROR ${answer.left.message}` : plain(answer.right);
  };
  /** Open the file of the module as the user does: the buffer that is current is its file, with the text of the file. */
  const open = () => fixture.editor.openFile(file);
  /** The lines of a buffer that is not the current one, read and left. */
  const linesOf = (name: string): string[] => {
    const shown = ev("(buffer-current)") as string;
    ev(`(buffer-switch "${name}")`);
    const lines = ev("(buffer-lines)") as unknown[];
    ev(`(buffer-switch "${shown}")`);
    return plain(lines) as string[];
  };
  const done = () => {
    fixture.dispose();
    if (savedPath === undefined) delete process.env.TLISP_PATH;
    else process.env.TLISP_PATH = savedPath;
  };
  return { dir, file, ev, tryEv, keys, interp, record, linesOf, open, kept, callKept, dispose: done, write: (text: string) => writeFileSync(file, text) };
}

const STAMP = /^\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\] \[(info|error)\] /;

test("R-1, R-2, R-3, R-6: SPC l r in the buffer of a T-Lisp file loads the file again: one line in *Messages* under the time of the editor, with the module and the path, and the same text on the status line; the buffer keeps its text and its mode is lisp; the command bound to Q before the reload inserts the new text; a key bound by the user before runs; the defvars keep their values (the counting one stays 2, the changed one goes on from 1); the second buffer and its major mode are there; the record names the file and its new text", async () => {
  const s = await setup();
  try {
    // A second buffer, of the major mode the module registers, where its key Q runs
    s.ev('(buffer-create "play406")');
    s.ev('(buffer-switch "play406")');
    s.ev('(major-mode-set "reload406-mode")');
    // a key bound by the user before the reload, and a variable changed by a function of the module
    s.ev('(key-bind "R" "(tick406)" "normal" "reload406-mode")');
    await s.keys("Q");
    expect(s.ev("(buffer-text)")).toBe("one");
    expect(s.ev("(mod406/tick406)")).toBe(1);
    // the buffer of the file, as the user has it: opened from the file, its text the text of the file
    await s.open();
    expect([s.ev("(buffer-filename)"), s.ev("(buffer-text)")]).toEqual([s.file, V1]);
    const before = s.linesOf("*Messages*").length;

    s.write(V2);
    await s.keys(" lr");

    const line = `Reloaded module mod406 from ${s.file}`;
    // *Messages*: one new line; under the time of the editor it holds the module and the path; the status line: the same text
    const messages = s.linesOf("*Messages*");
    expect(messages.length - before).toBe(1);
    expect([STAMP.test(messages.at(-1)!), messages.at(-1)!.replace(STAMP, "")]).toEqual([true, line]);
    expect(s.ev("(undo-get-status)")).toBe(line);
    // the buffer of the file keeps its own text (the file was changed by another program): what is loaded is the file; the mode is lisp, the editor is in the normal mode
    expect([s.ev("(buffer-text)"), s.ev("(major-mode-get)"), s.ev("(editor-mode)")]).toEqual([V1, "lisp", "normal"]);
    // the new definition, by the key the module bound before the reload
    s.ev('(buffer-switch "play406")');
    await s.keys("Q");
    // the switch put the cursor at the start of the buffer: the new text comes first
    expect(s.ev("(buffer-text)")).toBe("twoone");
    // the key bound by the user before the reload runs; the variable it changes kept its value (1, then 2)
    await s.keys("R");
    expect([s.ev("(mod406/tick406)"), s.ev("(mod406/loads406)")]).toEqual([3, 2]);
    expect([s.ev("(major-mode-get)"), plain(s.ev('(member "play406" (buffer-list))'))]).toEqual(["reload406-mode", ["play406", s.file]]);
    expect([s.record().sourcePath, s.record().revision?.text, s.record().state]).toEqual([s.file, V2, "loaded"]);
  } finally { s.dispose(); }
});

test("R-1: by the call the eval request of the daemon makes, and typed at the prompt of the REPL: reload-module answers t and the sibling answers the new text", async () => {
  const s = await setup();
  try {
    s.write(V2);
    // src/server/rpc/handlers/editing.ts evaluates the text of the request by interpreter.execute
    expect(s.ev('(reload-module "mod406")')).toBe(true);
    expect(s.ev("(mod406/sibling406)")).toBe(":two");
    s.write(V3);
    s.ev("(tlisp-repl)");
    await s.keys('(reload-module "mod406")\r');
    expect(s.ev("(buffer-text)")).toEndWith('TLISP> (reload-module "mod406")\n=> t\nTLISP> ');
    expect(s.ev("(mod406/sibling406)")).toBe(":three");
  } finally { s.dispose(); }
});

test("R-4: a form of the body that fails: the answer holds the error and its file, line and column; the definitions of before are in effect and a write of the body before the failing form is not; the record is the same object with the state, the path, the text and the exports of before, and the generation did not move; reload-module signals the error with its place; a file that does not read is an answer and changes nothing", async () => {
  const s = await setup();
  try {
    s.write(V2);
    s.ev('(reload-module "mod406")');
    const before = s.record();
    const generation = s.interp.moduleRegistry.getGeneration();
    const exports = s.ev('(module-exports "mod406")');

    s.write(BROKEN);
    expect(plain(s.ev('(module-reload "mod406")'))).toEqual({
      ok: false, name: "mod406", path: null, error: "Undefined symbol: mod406-nothing",
      diagnostic: { code: "TL1001", message: "Undefined symbol: mod406-nothing", file: s.file, line: BOOM_LINE, column: BOOM_COLUMN },
    });
    // the definition of before (two, not three); the write of the body before the failing form (99) is not in the module
    s.ev('(buffer-switch "test")');
    s.ev("(mod406/cmd406)");
    expect([s.ev("(buffer-text)"), s.ev("(mod406/tick406)"), s.ev("(mod406/sibling406)")]).toEqual(["two", 1, ":two"]);
    const after = s.record();
    expect([
      after.state, after.sourcePath, after.revision?.text, after === before,
      s.ev('(module-exports "mod406")'), s.interp.moduleRegistry.getGeneration(), s.interp.moduleReload,
    ]).toEqual(["loaded", s.file, V2, true, exports, generation, null]);
    // the command signals the error, with its place
    expect(s.tryEv('(reload-module "mod406")')).toBe(`ERROR Reload of module mod406 failed: Undefined symbol: mod406-nothing at ${s.file}:${BOOM_LINE}:${BOOM_COLUMN}`);
    // a file that does not read: an answer, and the module as it was
    expect(plain(s.ev('(module-reload "mod406" "/no/such/file-406.tlisp")'))).toEqual({
      ok: false, name: "mod406", path: null, error: "Cannot read '/no/such/file-406.tlisp'", diagnostic: null,
    });
    expect([s.ev("(mod406/sibling406)"), s.record().revision?.text]).toEqual([":two", V2]);
  } finally { s.dispose(); }
});

test("R-4: the limit of a reload that fails: a key the body bound before the failing form stays bound, and runs the definition of before", async () => {
  const s = await setup();
  try {
    s.ev('(buffer-create "play406")');
    s.ev('(buffer-switch "play406")');
    s.ev('(major-mode-set "reload406-mode")');
    s.write(BROKEN);
    expect(plain(s.ev('(hashmap-get (module-reload "mod406") "ok")'))).toBe(false);
    await s.keys("Y");
    expect(s.ev("(buffer-text)")).toBe("one");
  } finally { s.dispose(); }
});

test("R-4: the limit of a reload that fails, for a function value of the body that went into the editor before the failing form: after the failure it reads and writes the table of the module and calls the definition of before", async () => {
  const s = await setup();
  try {
    // the body hands a function of its own to the editor (as a hook takes one), then fails
    s.write(moduleText("three", "three", false,
      `  (keep406 (lambda () (progn (setq mod406-shared (+ mod406-shared 1)) (sibling406))))\n  (defvar mod406-boom (mod406-nothing))\n`));
    expect(plain(s.ev('(hashmap-get (module-reload "mod406") "ok")'))).toBe(false);
    expect(s.kept.length).toBe(1);
    // the value holds the staging that was dropped: emptied, it falls through to the module (shared 0, then 1) and to the sibling of before
    expect([s.ev("(mod406/reader406)"), s.callKept(), s.ev("(mod406/reader406)")]).toEqual([0, ":one", 1]);
  } finally { s.dispose(); }
});

test("R-4: a file that does not parse: an answer with the message of the reader and the place of the list it did not close (its first character), and the module as it was", async () => {
  const s = await setup();
  try {
    const file = join(s.dir, "unbalanced406.tlisp");
    writeFileSync(file, "(defmodule mod406\n  (export cmd406)\n  (defun cmd406 () (buffer-insert \"x\")\n)\n");
    expect(plain(s.ev(`(module-reload "mod406" ${JSON.stringify(file)})`))).toEqual({
      ok: false, name: "mod406", path: null, error: "Expected ')' to close list",
      diagnostic: { code: "TL0001", message: "Expected ')' to close list", file, line: 1, column: 1 },
    });
    expect([s.ev("(mod406/sibling406)"), s.record().sourcePath]).toEqual([":one", s.file]);
  } finally { s.dispose(); }
});

test("R-4: a module whose first load failed: a second require-module leaves it failed; reload-module loads it again, and it is loaded", async () => {
  const s = await setup();
  try {
    const file = join(s.dir, "bad406.tlisp");
    writeFileSync(file, "(defmodule bad406\n  (export bad-fn406)\n  (defun bad-fn406 () (buffer-insert \"good\"))\n  (defvar bad-x406 (no-such-406))\n)\n");
    expect(s.tryEv('(require-module "bad406")')).toBe("ERROR Undefined symbol: no-such-406");
    expect(s.interp.moduleRegistry.resolve("bad406")!.state).toBe("failed");
    // a second require-module loads nothing: the module stays failed
    writeFileSync(file, "(defmodule bad406\n  (export bad-fn406)\n  (defun bad-fn406 () (buffer-insert \"good\"))\n)\n");
    expect(s.tryEv('(require-module "bad406")')).toBe("ERROR Module 'bad406' did not finish loading");
    expect(s.ev('(reload-module "bad406")')).toBe(true);
    s.ev("(bad406/bad-fn406)");
    expect([s.ev("(buffer-text)"), s.interp.moduleRegistry.resolve("bad406")!.state, plain(s.ev('(module-exports "bad406")'))]).toEqual(["good", "loaded", ["bad-fn406"]]);
  } finally { s.dispose(); }
});

test("R-5: the text is found by one rule: the path given; then the path of the record; and when the record names an embedded module, the search finds the file of TLISP_PATH", async () => {
  const s = await setup();
  try {
    // the path given: another file that declares the module
    const elsewhere = join(s.dir, "elsewhere406.tlisp");
    writeFileSync(elsewhere, moduleText("elsewhere", "elsewhere", false));
    expect(plain(s.ev(`(module-reload "mod406" ${JSON.stringify(elsewhere)})`))).toEqual({ ok: true, name: "mod406", path: elsewhere });
    expect(s.ev("(mod406/sibling406)")).toBe(":elsewhere");
    // the path of the record: that file is the one read next
    writeFileSync(elsewhere, moduleText("again", "again", false));
    expect(plain(s.ev('(module-reload "mod406")'))).toEqual({ ok: true, name: "mod406", path: elsewhere });
    expect(s.ev("(mod406/sibling406)")).toBe(":again");
    // the record names an embedded module: the search finds the file of TLISP_PATH
    s.write(moduleText("searched", "searched", false));
    s.record().sourcePath = `<embedded:${MOD}>`;
    expect(plain(s.ev('(module-reload "mod406")'))).toEqual({ ok: true, name: "mod406", path: s.file });
    expect([s.ev("(mod406/sibling406)"), s.record().sourcePath]).toEqual([":searched", s.file]);
  } finally { s.dispose(); }
});

test("R-5: a module with no file on the disk, loaded from an embedded asset or from the core root of a binary: refused, and the message names where it was loaded from and the four paths that were looked at; with a path given it is loaded again from that file, and that file is then the path of the record", async () => {
  const s = await setup();
  try {
    // a module with no file anywhere: declared by a text evaluated directly, as an embedded asset is
    s.interp.execute("(defmodule none406 (export none-fn406) (defun none-fn406 () :none))");
    const record = s.interp.moduleRegistry.resolve("none406")!;
    const cwd = process.cwd();
    const lookedFor = [`${cwd}/none406.tlisp`, `${cwd}/none406/plugin.tlisp`, `${s.dir}/none406.tlisp`, `${s.dir}/none406/plugin.tlisp`];
    for (const loadedFrom of ["<embedded:none406>", "/$bunfs/root/core/none406.tlisp"]) {
      record.sourcePath = loadedFrom;
      const answer = plain(s.ev('(module-reload "none406")')) as { ok: boolean; error: string };
      expect([answer.ok, answer.error]).toEqual([false, `No file of module 'none406' is on the disk: it was loaded from ${loadedFrom}. Looked in: ${lookedFor.join(", ")}`]);
    }
    // nothing changed: the record of none406 is the object of before, under the path of before; the module of the rows is as it was
    expect([s.interp.moduleRegistry.resolve("none406") === record, record.sourcePath, s.ev("(mod406/sibling406)")]).toEqual([true, "/$bunfs/root/core/none406.tlisp", ":one"]);
    // with a path given, the file is read: the module of the binary is loaded again from it. The file is in a
    // folder the search never looks in, so only a record that names it can find it again
    mkdirSync(join(s.dir, "sub"));
    const file = join(s.dir, "sub", "none406.tlisp");
    writeFileSync(file, "(defmodule none406\n  (export none-fn406)\n  (defun none-fn406 () :from-disk)\n)\n");
    expect(plain(s.ev(`(module-reload "none406" ${JSON.stringify(file)})`))).toEqual({ ok: true, name: "none406", path: file });
    const reloaded = s.interp.moduleRegistry.resolve("none406")!;
    expect([s.ev("(none406/none-fn406)"), reloaded === record, reloaded.sourcePath]).toEqual([":from-disk", false, file]);
    // and from then on the file is the path of the record: a reload without a path reads it, not the search
    writeFileSync(file, "(defmodule none406\n  (export none-fn406)\n  (defun none-fn406 () :read-again)\n)\n");
    expect([plain(s.ev('(module-reload "none406")')), s.ev("(none406/none-fn406)")]).toEqual([{ ok: true, name: "none406", path: file }, ":read-again"]);
  } finally { s.dispose(); }
});

test("R-5, R-9: a file that declares another module, or no module, or (without a name) a module that is not loaded: refused, and the module of the rows keeps its definition and its path", async () => {
  const s = await setup();
  try {
    const other = join(s.dir, "other406.tlisp");
    writeFileSync(other, moduleText("other", "other", false).replace("(defmodule mod406", "(defmodule other406"));
    expect(plain(s.ev(`(module-reload "mod406" ${JSON.stringify(other)})`))).toEqual({
      ok: false, name: "mod406", path: null, error: `The file '${other}' declares the module 'other406', not 'mod406': nothing was loaded`, diagnostic: null,
    });
    // without a name, the module is the one the file declares; it must be in the registry
    expect(plain(s.ev(`(module-reload nil ${JSON.stringify(other)})`))).toEqual({
      ok: false, name: "other406", path: null, error: "Module 'other406' is not loaded: require-module loads a module the first time", diagnostic: null,
    });
    const loose = join(s.dir, "loose406.tlisp");
    writeFileSync(loose, "(defvar loose406-x 1)\n");
    expect(plain(s.ev(`(module-reload "mod406" ${JSON.stringify(loose)})`))).toEqual({
      ok: false, name: "mod406", path: null, error: `The file '${loose}' declares no module`, diagnostic: null,
    });
    expect([s.ev("(mod406/sibling406)"), s.record().sourcePath]).toEqual([":one", s.file]);
  } finally { s.dispose(); }
});

test("R-7: a name the new file no longer defines is bound in the module (a function of the module calls it still) and is not exported (a qualified call fails)", async () => {
  const s = await setup();
  try {
    expect([s.ev("(mod406/gone406)"), s.ev("(mod406/caller406)"), plain(s.ev('(member "gone406" (module-exports "mod406"))'))]).toEqual([":gone", ":gone", ["gone406"]]);
    s.write(V2);
    s.ev('(reload-module "mod406")');
    expect([s.record().env.bindings.has("gone406"), plain(s.ev('(member "gone406" (module-exports "mod406"))'))]).toEqual([true, null]);
    expect(s.tryEv("(mod406/gone406)")).toBe("ERROR Symbol 'gone406' not exported from module 'mod406'");
    expect(s.ev("(mod406/caller406)")).toBe(":gone");
  } finally { s.dispose(); }
});

test("R-8: the generation of the registry moves by one; another module that imported this one calls the new definition by the qualified name and by the bare name; a function value held from before the reload sees the write of a new function, writes the same variable and calls the new definition of its sibling", async () => {
  const s = await setup();
  try {
    writeFileSync(join(s.dir, "user406.tlisp"), USER);
    s.ev('(require-module "user406")');
    s.ev('(buffer-switch "test")');
    s.ev("(user406/use406)");
    s.ev("(user406/bare406)");
    expect(s.ev("(buffer-text)")).toBe("oneone");
    // a function value of the module, held before the reload (as a hook holds one)
    s.ev('(defvar held406-value (module-lookup "mod406" "held406"))');
    const generation = s.interp.moduleRegistry.getGeneration();

    s.write(V2);
    s.ev('(reload-module "mod406")');

    expect(s.interp.moduleRegistry.getGeneration()).toBe(generation + 1);
    s.ev('(buffer-switch "test")');
    s.ev("(user406/use406)");
    s.ev("(user406/bare406)");
    // buffer-insert writes at the cursor (the start of the buffer): the new text comes first
    expect(s.ev("(buffer-text)")).toBe("twotwooneone");
    // the held value sees the write of a new function (bump: shared 1), writes the same variable (2) and calls the new sibling
    expect(s.ev("(mod406/bump406)")).toBe(1);
    expect([s.ev("(funcall held406-value)"), s.ev("(mod406/reader406)")]).toEqual([":two", 2]);
  } finally { s.dispose(); }
});

test("R-8: a function value held from the reload before calls the definition of the reload after it and writes its variable", async () => {
  const s = await setup();
  try {
    s.write(V2);
    s.ev('(reload-module "mod406")');
    s.ev('(defvar held406-value (module-lookup "mod406" "held406"))');
    s.write(V3);
    s.ev('(reload-module "mod406")');
    expect(s.ev("(funcall held406-value)")).toBe(":three");
    expect(s.ev("(mod406/reader406)")).toBe(1);
  } finally { s.dispose(); }
});

test("R-9: require-module does not change: a second call loads nothing although the file changed; a module never loaded is refused; a reload asked by a module while it is being loaded is refused and that first load ends loaded; asked again while it is being loaded again, it is refused too and that reload ends well", async () => {
  const s = await setup();
  try {
    s.write(V2);
    expect(s.ev('(require-module "mod406")')).toBeNull();
    expect(s.ev("(mod406/sibling406)")).toBe(":one");
    // a module never loaded: refused
    expect(plain(s.ev('(module-reload "never406")'))).toEqual({
      ok: false, name: "never406", path: null, error: "Module 'never406' is not loaded: require-module loads a module the first time", diagnostic: null,
    });
    // a module that asks for its own reload each time its body runs, and hands the answer to the editor (keep406):
    // in a defvar of the module the answer would be kept from the first load
    writeFileSync(join(s.dir, "self406.tlisp"), "(defmodule self406\n  (export self-fn406)\n  (keep406 (module-reload \"self406\"))\n  (defun self-fn406 () :loaded)\n)\n");
    // while it is being loaded: refused, and its first load ends well
    expect(s.ev('(require-module "self406")')).toBeNull();
    expect([(plain(s.kept[0]) as { ok: boolean; error: string }).ok, (plain(s.kept[0]) as { error: string }).error, s.ev("(self406/self-fn406)"), s.interp.moduleRegistry.resolve("self406")!.state]).toEqual([false, "Module 'self406' is being loaded", ":loaded", "loaded"]);
    // while it is being loaded AGAIN (its body asks during the staging): refused too, and that reload ends well
    expect([s.ev('(reload-module "self406")'), s.kept.length, (plain(s.kept[1]) as { error: string }).error, s.interp.moduleReload]).toEqual([true, 2, "Module 'self406' is being loaded again", null]);
  } finally { s.dispose(); }
});

test("R-10: the key in a buffer of another major mode, in the REPL, in a buffer without a file and in a buffer with changes that are not saved: nothing is loaded and the status line says why; M-x reload-module without a name in the buffer of the file loads its module, with a change left in another buffer; a failure of the file is on the status line and as the last line of *Messages*, with its place", async () => {
  const s = await setup();
  try {
    s.write(V2);
    const status = () => s.ev("(undo-get-status)") as string;
    /** In the buffer of the file, opened again (its text is the text of the file), in the normal mode. */
    const inFile = async (mode: string, input: string) => {
      await s.open();
      if (mode) s.ev(`(major-mode-set "${mode}")`);
      s.ev('(editor-set-mode "normal")');
      await s.keys(input);
      return [status(), s.ev("(mod406/sibling406)")] as const;
    };
    const notLisp = "SPC l r loads the module of a T-Lisp file again into the running editor: the major mode of this buffer is not lisp";
    expect(await inFile("text", " lr")).toEqual([notLisp, ":one"]);
    // the REPL: tlisp-repl opens its buffer; its major mode is not lisp. q leaves it
    s.ev("(tlisp-repl)");
    s.ev('(editor-set-mode "normal")');
    await s.keys(" lr");
    expect([status(), s.ev("(mod406/sibling406)")]).toEqual([notLisp, ":one"]);
    await s.keys("q");
    // a buffer without a file
    s.ev('(buffer-switch "test")');
    s.ev('(major-mode-set "lisp")');
    s.ev('(editor-set-mode "normal")');
    await s.keys(" lr");
    expect([status(), s.ev("(mod406/sibling406)")]).toEqual(["This buffer has no file: there is nothing to load again", ":one"]);
    // a change typed in the buffer of the file and not saved: refused
    await s.open();
    await s.keys("ix\x1b");
    s.ev('(editor-set-mode "normal")');
    await s.keys(" lr");
    expect([status(), s.ev("(mod406/sibling406)")]).toEqual(["This buffer has changes that are not saved: save it first, then load its module again", ":one"]);
    // a change left in another buffer does not refuse the buffer of the file, which is as its file: M-x reload-module without a name loads the module of the file
    s.ev('(buffer-switch "test")');
    s.ev('(buffer-insert "unsaved elsewhere")');
    await s.open();
    s.ev('(editor-set-mode "normal")');
    await s.keys(" ;reload-module\r");
    expect(s.ev("(mod406/sibling406)")).toBe(":two");
    // a failure of the file: the status line, and the last line of *Messages*, with the place
    s.write(BROKEN);
    const failed = `Reload of module mod406 failed: Undefined symbol: mod406-nothing at ${s.file}:${BOOM_LINE}:${BOOM_COLUMN}`;
    expect(await inFile("", " lr")).toEqual([failed, ":two"]);
    const last = s.linesOf("*Messages*").at(-1)!;
    expect([STAMP.test(last), last.replace(STAMP, "")]).toEqual([true, failed]);
  } finally { s.dispose(); }
});

test("R-11: each of the two commands and the primitive has a row in the callables, the commands marked interactive, and a docstring with its words", async () => {
  const s = await setup();
  try {
    const entries = plain(s.ev("(callable-command-details)")) as { name: string; documentation: string; interactive: boolean }[];
    const mine = entries.filter(({ name }) => ["reload-module", "reload-module-of-file", "module-reload"].includes(name));
    expect(mine.map(({ name, interactive }) => [name, interactive])).toEqual([["module-reload", false], ["reload-module", true], ["reload-module-of-file", true]]);
    expect(mine.find(({ name }) => name === "module-reload")!.documentation).toContain("A defvar keeps its value");
    expect(mine.find(({ name }) => name === "reload-module")!.documentation).toContain("Without PATH, from the file the module was loaded from");
    // RFC-054 (#447, R3): the description no longer says where the command is bound; the page of the command shows the key
    expect(mine.find(({ name }) => name === "reload-module-of-file")!.documentation).toContain("in a buffer whose major mode is lisp");
    expect(mine.find(({ name }) => name === "reload-module-of-file")!.documentation).not.toMatch(/Bound to/);
  } finally { s.dispose(); }
});
