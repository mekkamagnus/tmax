import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, minibufferRowText, type EditorFixture } from "../helpers/editor-fixture.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";
import { FileSystemImpl } from "../../src/core/filesystem.ts";
import { Either } from "../../src/utils/task-either.ts";
import { valueToString } from "../../src/tlisp/values.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #839, piece 3, item 7 — evaluate a region (`eval-region`, on `Z` in the visual state), and load a file that is not open
 * (`load-file`, on `SPC l f`), in an editor of the process: what the region is and its text (C-1), the evaluation and the
 * place of an error in the buffer (C-2), the value and the notes (C-3), the errors (C-4), the keys (C-5, C-10), the prompt of
 * the file (C-7), what the loading does (C-8), a buffer of the file with changes not saved (C-9), and the primitive `load`
 * (C-12). The keys in a real terminal are read by `eval-region-client-839.test.ts`. Every row has a HOME of its own.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof value !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const NL = String.fromCharCode(10);
const CV = "\x16";
const MESSAGES = "*Messages*";
/** A file a person is writing: its lines at known columns. */
const FILE = [
  "; the header",
  "(defvar zz-region-var-839 1)",
  "(+ 40 2) (* 2 5)",
  "(+ 1 1)",
  "(defun zz-region-fn-839 () 7)",
  "(setq zz-region-var-839 5)",
  "zz-region-var-839",
  "  (+ 1 1) ; and a comment",
  "  (undefined-name-839)",
  "(setq zz-region-var-839 99)",
  "; a comment",
  "   ",
  "(concat \"ab\" \"cd\")",
  "",
].join(NL);
const GOOD = ["(defvar zz-loaded-839 1)", "(defun zz-from-load-839 () (+ 40 2))", ""].join(NL);
const BAD = ["(defvar zz-bad-839 1)", "(undefined-name-839)", ""].join(NL);
const UNSAVED = (path: string): string => `load-file: the buffer of ${path} has changes that are not saved: save it first, then load its file`;

interface Session {
  ed: Editor;
  /** The answer of a form as plain values; a form that fails THROWS (the helper of the fixture): a row that asks a failure calls `answer`. */
  ev: (code: string) => unknown;
  /** The answer of a form, or `ERROR ` and its message. */
  answer: (code: string) => unknown;
  /** Types KEYS one after the other; a string of digits and one letter (`"3j"`) is typed character by character. */
  keys: (keys: string[]) => Promise<void>;
}
const n = (times: number, key: string): string[] => Array.from({ length: times }, () => key);
/** The editor, the buffer, the cursor and the selection, read by a form that switches no buffer. */
const state = (s: Session): unknown => plain(executeTlisp(s.ed, "(list (editor-mode) (buffer-current) (cursor-line) (cursor-column) (visual-get-selection))"));
const status = (s: Session): unknown => plain(executeTlisp(s.ed, "(editor-status)"));
/** The flag of modification of the buffer that is current, read from the list of the buffers. */
const modified = (s: Session): unknown => plain(executeTlisp(s.ed, '(hashmap-get (nth 0 (filter (lambda (b) (hashmap-get b "current")) (buffer-list-details))) "modified")'));
/** The lines of *Messages* without the time of the editor: `[level] text`. Read LAST in a row: it switches the buffer that is current and puts it back. */
const messages = (s: Session): string[] => {
  const here = String(plain(executeTlisp(s.ed, "(buffer-current)")));
  executeTlisp(s.ed, `(switch-to-buffer "${MESSAGES}")`);
  const text = String(plain(executeTlisp(s.ed, "(buffer-text)")));
  executeTlisp(s.ed, `(switch-to-buffer ${JSON.stringify(here)})`);
  return text.split(NL).filter((line) => line.length > 0).map((line) => line.replace(/^\[[^\]]+\] /, ""));
};
/** The state (read first), the status line and the last line of *Messages* (read last). */
const said = (s: Session): { state: unknown; status: unknown; last: string } => {
  const before = state(s);
  const line = status(s);
  const all = messages(s);
  return { state: before, status: line, last: all[all.length - 1]! };
};

describe("#839 piece 3, item 7 — evaluate a region", () => {
  const home = privateHomePerRow("er839-home-");
  let fixtures: EditorFixture[];
  beforeEach(() => { home.enter(); fixtures = []; });
  afterEach(async () => { for (const fixture of fixtures) await fixture.dispose(); home.leave(); });

  /** A new editor on the file PATH, written with CONTENT before it is opened: the major mode lisp, the cursor at (0, 0). The row proves its own setup. */
  const onFile = async (path: string, content: string, mode = "lisp"): Promise<Session> => {
    writeFileSync(path, content);
    const fixture = await createEditorFixture({ initialContent: "", bufferName: "start.txt", filesystem: new FileSystemImpl() });
    fixtures.push(fixture);
    const ed = fixture.editor;
    const ev = (code: string): unknown => plain(executeTlisp(ed, code));
    const answer = (code: string): unknown => { const r = ed.getInterpreter().execute(code); return Either.isLeft(r) ? `ERROR ${r.left.message}` : plain(r.right); };
    const s: Session = { ed, ev, answer, keys: async (keys) => { for (const k of keys) { for (const one of /^\d*[a-zA-Z]$/.test(k) && k.length > 1 ? k.split("") : [k]) await ed.handleKey(one); } } };
    ev('(require-module "editor/commands/eval")');
    ev(`(find-file-open "${path}")`);
    expect([ev("(buffer-filename)"), ev("(major-mode-get)"), ev("(cursor-line)"), ev("(cursor-column)")]).toEqual([path, mode, 0, 0]);
    return s;
  };
  const file = (name = "a.tlisp"): string => join(home.path(), name);

  test("C-1 a character-wise selection is read to its last character, inclusive: (+ 1 1) from its first to its last character gives 2", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["3j", "v", ...n(6, "l")]);
    expect(state(s)).toEqual(["visual", file(), 3, 6, [3, 0, 3, 6, "char"]]); // the row proves its own setup
    await s.keys(["Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 3, 6, [3, 0, 3, 6, "char"]], status: "=> 2", last: "[info] => 2" });
  });

  test("C-1 the anchor below the cursor: the same text is read (the cursor put at the end of the form, then six columns left)", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["3j", "$", "v", ...n(6, "h")]);
    expect(state(s)).toEqual(["visual", file(), 3, 0, [3, 6, 3, 0, "char"]]); // the row proves its own setup
    await s.keys(["Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 3, 0, [3, 6, 3, 0, "char"]], status: "=> 2", last: "[info] => 2" });
  });

  test("C-1 a selection of two lines: the first from its column to the end of the line, the last to the end of that line (the form before the selection on the first line is not read)", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["2j", ...n(9, "l"), "v", "j"]);
    // in the visual state the cursor stands one column past the last character of a line: the text is read to the end of that line
    expect(state(s)).toEqual(["visual", file(), 3, 7, [2, 9, 3, 7, "char"]]); // the row proves its own setup
    await s.keys(["Z"]);
    // (* 2 5) then (+ 1 1): the value of the last; the (+ 40 2) before the selection is not read
    expect(said(s)).toEqual({ state: ["visual", file(), 3, 7, [2, 9, 3, 7, "char"]], status: "=> 2", last: "[info] => 2" });
  });

  test("C-1 a selection of two lines with the anchor BELOW the cursor: the line above from the column of the end that stands on it, the line below to the column of the anchor", async () => {
    const s = await onFile(file(), ["(+ 9 9) (* 2 5)", "(+ 1 1) 77", ""].join(NL));
    await s.keys(["j", ...n(6, "l"), "v", "k", ...n(9, "l")]);
    expect(state(s)).toEqual(["visual", file(), 0, 15, [1, 6, 0, 15, "char"]]); // the row proves its own setup: the anchor on the line below, at the column 6
    await s.keys(["Z"]);
    // (* 2 5) on the line above (the (+ 9 9) before it is not read), then (+ 1 1) on the line below (the 77 after it is not read)
    expect(said(s)).toEqual({ state: ["visual", file(), 0, 15, [1, 6, 0, 15, "char"]], status: "=> 2", last: "[info] => 2" });
  });

  test("C-1 a block-wise selection made from its lower right corner: the anchor below and on the right of the cursor reads the same text", async () => {
    const s = await onFile(file(), ["11 22 33", "44 55 66", "77 88 99", ""].join(NL));
    await s.keys(["2j", ...n(5, "l"), CV, "k", "k", "h", "h"]);
    expect(state(s)).toEqual(["visual", file(), 0, 3, [2, 5, 0, 3, "block"]]); // the row proves its own setup: the anchor at the lower right corner
    await s.keys(["Z"]);
    // the columns 3 to 5 of the three lines: 22, then 55, then 88
    expect(said(s)).toEqual({ state: ["visual", file(), 0, 3, [2, 5, 0, 3, "block"]], status: "=> 88", last: "[info] => 88" });
  });

  test("C-1 a line-wise selection reads whole lines", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["2j", "V", "j"]);
    expect(state(s)).toEqual(["visual", file(), 3, 0, [2, 0, 3, 0, "line"]]); // the row proves its own setup
    await s.keys(["Z"]);
    // the lines 3 and 4: (+ 40 2) (* 2 5), then (+ 1 1): the value of the last
    expect(said(s)).toEqual({ state: ["visual", file(), 3, 0, [2, 0, 3, 0, "line"]], status: "=> 2", last: "[info] => 2" });
  });

  test("C-1 a line-wise selection with the anchor below the cursor reads the same whole lines", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["4j", "V", "k", "k"]);
    expect(state(s)).toEqual(["visual", file(), 2, 0, [4, 0, 2, 0, "line"]]); // the row proves its own setup: the anchor on the line below
    await s.keys(["Z"]);
    // the lines 3 to 5: (+ 40 2) (* 2 5), (+ 1 1) and the defun; the value of the last is the name the defun defines
    expect(said(s)).toEqual({ state: ["visual", file(), 2, 0, [4, 0, 2, 0, "line"]], status: "=> zz-region-fn-839", last: "[info] => zz-region-fn-839" });
  });

  test("C-1 a block-wise selection reads each line from the left edge to the right edge; a column past the end of a line is the end of that line", async () => {
    const s = await onFile(file(), ["11 22 33", "4444", "55 66 77", ""].join(NL));
    await s.keys([...n(3, "l"), CV, "j", "j", ...n(2, "l")]);
    expect(state(s)).toEqual(["visual", file(), 2, 5, [0, 3, 2, 5, "block"]]); // the row proves its own setup
    await s.keys(["Z"]);
    // 22 , then 4 (the line has four characters: columns 4 and 5 are past its end), then 66
    expect(said(s)).toEqual({ state: ["visual", file(), 2, 5, [0, 3, 2, 5, "block"]], status: "=> 66", last: "[info] => 66" });
  });

  test("C-1 a line of a block that ends before its left edge gives an empty line: a closing parenthesis on that line is not read", async () => {
    const s = await onFile(file(), ["11 22 33", ")", "55 66 77", ""].join(NL));
    await s.keys([...n(3, "l"), CV, "j", "j", ...n(2, "l")]);
    expect(state(s)).toEqual(["visual", file(), 2, 3, [0, 3, 2, 3, "block"]]); // the row proves its own setup: the cursor of the block stops after the shortest line
    await s.keys(["Z"]);
    // the column 3 of the lines 1 and 3 (2, then 6); the line 2 ends before that column: nothing of it is in the block
    expect(said(s)).toEqual({ state: ["visual", file(), 2, 3, [0, 3, 2, 3, "block"]], status: "=> 6", last: "[info] => 6" });
  });

  test("C-1 the text is read, never written: the buffer keeps its text, its flag of modification and the list of the buffers", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["2j", "V", "j"]);
    const before = [s.ev("(buffer-text)"), modified(s), s.ev("(buffer-list)")];
    await s.keys(["Z"]);
    expect(status(s)).toBe("=> 2"); // the command ran
    expect([s.ev("(buffer-text)"), modified(s), s.ev("(buffer-list)")]).toEqual(before);
    expect(before[1]).toBe(false); // the row proves its own setup: the buffer was not changed
  });

  test("C-2 a defun of the region is live after; the selection, the state and the cursor are as before", async () => {
    const s = await onFile(file(), FILE);
    expect(s.answer("(zz-region-fn-839)")).toBe("ERROR Undefined symbol: zz-region-fn-839"); // the row proves its own setup
    await s.keys(["4j", "V"]);
    const before = state(s);
    await s.keys(["Z"]);
    expect([s.answer("(zz-region-fn-839)"), state(s)]).toEqual([7, before]);
    expect(before).toEqual(["visual", file(), 4, 0, [4, 0, 4, 0, "line"]]);
  });

  test("C-2 the forms run in order in the live interpreter: the value the first sets is the one the second reads", async () => {
    const s = await onFile(file(), FILE);
    expect(s.answer("zz-region-var-839")).toBe("ERROR Undefined symbol: zz-region-var-839"); // the row proves its own setup: nothing of the buffer ran
    await s.keys(["1j", "V", "Z"]); // the defvar of the buffer: the variable is 1
    expect(s.answer("zz-region-var-839")).toBe(1);
    await s.keys(["Escape", "4j", "V", "j", "Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 6, 0, [5, 0, 6, 0, "line"]], status: "=> 5", last: "[info] => 5" });
    expect(s.answer("zz-region-var-839")).toBe(5);
  });

  test("C-2 the place of an error is the place in the buffer, not in the text of the region: a line-wise selection on the lines 8 and 9 says line 9, column 4", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["7j", "V", "j"]);
    await s.keys(["Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 8, 0, [7, 0, 8, 0, "line"]], status: `eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4`, last: `[error] eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4` });
  });

  test("C-2 … a character-wise selection: the column is that of the buffer (two blanks stand before the parenthesis on the line)", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["7j", "v", "j", ...n(21, "l")]);
    expect(state(s)).toEqual(["visual", file(), 8, 21, [7, 0, 8, 21, "char"]]); // the row proves its own setup
    await s.keys(["Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 8, 21, [7, 0, 8, 21, "char"]], status: `eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4`, last: `[error] eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4` });
  });

  test("C-2 … a block-wise selection: each line keeps its column (the line is read from the left edge, and blanks stand before it)", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["7j", ...n(2, "l"), CV, "j", ...n(19, "l")]);
    expect(state(s)).toEqual(["visual", file(), 8, 21, [7, 2, 8, 21, "block"]]); // the row proves its own setup
    await s.keys(["Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 8, 21, [7, 2, 8, 21, "block"]], status: `eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4`, last: `[error] eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4` });
  });

  test("C-3 the value of the LAST of three forms is said, on the status line and in *Messages*", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["2j", "V", "j", "j", "Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 4, 0, [2, 0, 4, 0, "line"]], status: "=> zz-region-fn-839", last: "[info] => zz-region-fn-839" });
  });

  test("C-3 a region of one form", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["3j", "v", ...n(6, "l"), "Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 3, 6, [3, 0, 3, 6, "char"]], status: "=> 2", last: "[info] => 2" });
  });

  test("C-3 a region of a comment and of blanks holds no form: one line, at the level warn, and nothing is evaluated", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["10j", "V", "j", "Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 11, 0, [10, 0, 11, 0, "line"]], status: "eval-region: no form in the region", last: "[warn] eval-region: no form in the region" });
  });

  test("C-3 from the normal state there is no selection: one line, and the buffer, the mode and the cursor do not move", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["3j"]);
    const before = state(s);
    expect(before).toEqual(["normal", file(), 3, 0, null]); // the row proves its own setup
    s.ev("(eval-region)");
    expect(said(s)).toEqual({ state: before, status: "eval-region: no selection", last: "[warn] eval-region: no selection" });
  });

  test("C-3 from the insert state the same", async () => {
    const s = await onFile(file(), FILE);
    s.ev('(editor-set-mode "insert")');
    const before = state(s);
    expect(before).toEqual(["insert", file(), 0, 0, null]); // the row proves its own setup
    s.ev("(eval-region)");
    expect(said(s)).toEqual({ state: before, status: "eval-region: no selection", last: "[warn] eval-region: no selection" });
  });

  test("C-4 a form that fails: the forms before it ran, those after it did not, and the error says its place in the buffer", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["1j", "V", "Z", "Escape"]); // the defvar of the buffer: the variable is defined
    // the lines 6 to 10: the value set to 5, read, (+ 1 1), the name that is not defined, the value set to 99
    await s.keys(["4j", "V", "j", "j", "j", "j", "Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 9, 0, [5, 0, 9, 0, "line"]], status: `eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4`, last: `[error] eval-region: Undefined symbol: undefined-name-839 at ${file()}:9:4` });
    expect(s.answer("zz-region-var-839")).toBe(5);
  });

  test("C-4 a region that begins inside a form: the message of the reader, and the line of the buffer in it and after it", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["2j", ...n(2, "l"), "v", ...n(6, "l")]);
    await s.keys(["Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 2, 8, [2, 2, 2, 8, "char"]], status: `eval-region: Unexpected closing parenthesis at line 3 at ${file()}:3:8`, last: `[error] eval-region: Unexpected closing parenthesis at line 3 at ${file()}:3:8` });
  });

  test("C-4 a region that ends before the closing parenthesis of its form", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["3j", "v", ...n(5, "l"), "Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 3, 5, [3, 0, 3, 5, "char"]], status: `eval-region: Expected ')' to close list at ${file()}:4:1`, last: `[error] eval-region: Expected ')' to close list at ${file()}:4:1` });
  });

  test("C-4 a region that ends inside a string: the line and the column are those of the buffer", async () => {
    const s = await onFile(file(), FILE);
    await s.keys(["12j", ...n(8, "l"), "v", "l", "l", "Z"]);
    expect(said(s)).toEqual({ state: ["visual", file(), 12, 10, [12, 8, 12, 10, "char"]], status: `eval-region: Unterminated string literal starting at line 13, column 9 at ${file()}:13:9`, last: `[error] eval-region: Unterminated string literal starting at line 13, column 9 at ${file()}:13:9` });
  });

  test("C-4 in a buffer that has no file the error is said without its place, as eval-defun says it", async () => {
    const fixture = await createEditorFixture({ initialContent: ["(+ 40 2)", "(undefined-name-839)", ""].join(NL), bufferName: "no-file-839.tlisp" });
    fixtures.push(fixture);
    const ed = fixture.editor;
    const ev = (code: string): unknown => plain(executeTlisp(ed, code));
    expect([ev("(buffer-filename)"), ev("(editor-mode)")]).toEqual([null, "normal"]); // the row proves its own setup: a buffer without a file
    const s: Session = { ed, ev, answer: (): unknown => undefined, keys: async (keys) => { for (const k of keys) await ed.handleKey(k); } };
    await s.keys(["j", "V", "Z"]);
    expect(said(s)).toEqual({ state: ["visual", "no-file-839.tlisp", 1, 0, [1, 0, 1, 0, "line"]], status: "eval-region: Undefined symbol: undefined-name-839", last: "[error] eval-region: Undefined symbol: undefined-name-839" });
  });

  test("C-4 one line that names eval-region in *Messages* for one error, and the buffer keeps its text", async () => {
    const s = await onFile(file(), FILE);
    expect(messages(s).filter((line) => line.includes("eval-region"))).toEqual([]); // the row proves its own setup
    await s.keys(["8j", "V", "Z"]);
    const all = messages(s).filter((line) => line.includes("eval-region"));
    expect(all).toHaveLength(1);
    expect(s.ev("(buffer-text)")).toBe(FILE);
  });

  test("C-5 Z is bound to eval-region in the visual state, and to nothing in the normal state and in the insert state; C-e scrolls in the normal state as before", async () => {
    const s = await onFile(file(), FILE);
    expect(s.ev('(key-binding "Z" "visual")')).toEqual(["(eval-region)", "source", "visual"]);
    expect([s.ev('(key-binding "Z" "normal")'), s.ev('(key-binding "Z" "insert")')]).toEqual([null, null]);
    expect(s.ev("(key-binding \"Z\")")).toEqual(["(eval-region)", "source", "visual"]); // Z is bound in one state alone
    expect(s.ev('(key-binding "C-e" "normal")')).toEqual(["(vim-scroll-line-down (vim-count-consume 1))", "source", "normal"]);
    expect(s.ev('(key-binding "C-e" "visual")')).toBe(null);
  });

  test("C-5 SPC e r is bound to nothing in every state; eval-region is bound in no major mode of its own", async () => {
    const s = await onFile(file(), FILE);
    expect([s.ev('(key-binding "SPC e r" "normal")'), s.ev('(key-binding "SPC e r" "visual")'), s.ev('(key-binding "SPC e r" "insert")'), s.ev('(key-binding "SPC e r")')]).toEqual([null, null, null, null]);
    const bindings = (s.ev("(key-bindings)") as unknown[]).filter((one) => JSON.stringify(one).includes("eval-region"));
    expect(bindings).toEqual([["Z", "(eval-region)", "visual"]]);
    const markdown = await onFile(join(home.path(), "notes.md"), "# Title\n\n(+ 40 2)\n", "markdown");
    expect((markdown.ev("(key-bindings)") as unknown[]).filter((one) => JSON.stringify(one).includes("eval-region"))).toEqual([["Z", "(eval-region)", "visual"]]);
  });

  test("C-1 C-7 eval-region and load-file are commands M-x lists", async () => {
    const s = await onFile(file(), FILE);
    const details = (s.ev("(callable-command-details)") as { name: string }[]).filter((one) => ["eval-region", "load-file"].includes(one.name));
    expect(details.map((one) => one.name).sort()).toEqual(["eval-region", "load-file"]);
  });

  describe("load a file that is not open", () => {
    /** The folder of the files the rows load, under the HOME of the row. */
    const folder = (): string => { const dir = join(home.path(), "files"); mkdirSync(dir, { recursive: true }); return dir; };
    const put = (name: string, content: string): string => { const path = join(folder(), name); writeFileSync(path, content); return path; };
    /** An editor whose current buffer is the file PATH, in the folder of the files; PATH is written with CONTENT. */
    const inFolder = async (name: string, content: string): Promise<Session & { path: string }> => {
      const path = join(folder(), name);
      return { ...await onFile(path, content), path };
    };
    const buffers = (s: Session): unknown => s.ev("(buffer-list)");

    test("C-7 without a path the file is asked for: the prompt, the folder of the current buffer already in it, and the files of that folder as candidates", async () => {
      put("loaded.tlisp", GOOD);
      put("sibling.md", "text\n");
      const s = await inFolder("here.tlisp", FILE);
      s.ev("(load-file)");
      const view = (s.ed as unknown as { getState: () => { mode: string; minibufferView: { prompt: string; input: string; rows: { segments: { text: string }[] }[] } } }).getState();
      expect(view.mode).toBe("mx");
      expect([view.minibufferView.prompt, view.minibufferView.input]).toEqual(["Load file: ", `${folder()}/`]);
      const shown = view.minibufferView.rows.map(minibufferRowText).join("\n");
      expect(shown).toContain("loaded.tlisp");
      expect(shown).toContain("sibling.md");
      expect(shown).not.toMatch(/package\.json|src\//); // not the folder of the process
      expect(s.answer("(zz-from-load-839)")).toBe("ERROR Undefined symbol: zz-from-load-839"); // nothing is loaded before the answer
    });

    test("C-7 a relative path typed is made absolute against the folder of the current buffer; the history of the prompt is its own, load-file-history, and holds the path", async () => {
      const loaded = put("loaded.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      s.ev("(load-file)");
      executeTlisp(s.ed, '(minibuffer-set-input "loaded.tlisp")');
      executeTlisp(s.ed, '(minibuffer-dispatch-key "Enter")');
      expect(s.answer("(zz-from-load-839)")).toBe(42);
      expect(s.ev('(minibuffer-history-values "load-file-history")')).toEqual([loaded]); // the history of the prompt: the path as it stood in it
      expect(said(s)).toEqual({ state: ["normal", join(folder(), "here.tlisp"), 0, 0, null], status: `load-file: ${loaded} loaded`, last: `[info] load-file: ${loaded} loaded` });
    });

    test("C-7 a path given from code is read as it is given: a relative one counts from the folder of the process", async () => {
      put("plain.tlisp", "(defun zz-plain-839 () 9)\n");
      const s = await inFolder("here.tlisp", FILE);
      const before = process.cwd();
      process.chdir(folder());
      try { s.ev('(load-file "plain.tlisp")'); } finally { process.chdir(before); }
      expect(s.answer("(zz-plain-839)")).toBe(9);
      expect(status(s)).toBe("load-file: plain.tlisp loaded"); // the path as the command received it
    });

    test("C-7 a relative path is made absolute against the folder of the current buffer, in the prompt and in a direct call of the accept: a file that is there is found, and the line of a file that is not there names the absolute path", async () => {
      const loaded = put("loaded.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      // at the prompt: a bare relative name of a file that is not there matches no candidate; the line names the path against the folder of the buffer
      s.ev("(load-file)");
      executeTlisp(s.ed, '(minibuffer-set-input "no-such-839.tlisp")');
      executeTlisp(s.ed, '(minibuffer-dispatch-key "Enter")');
      expect(status(s)).toBe(`load-file: no such file ${join(folder(), "no-such-839.tlisp")}`);
      // the accept, called with a bare relative name from a buffer whose folder is not the folder of the process
      s.ev('(load-file-accept "loaded.tlisp")');
      expect([s.answer("(zz-from-load-839)"), status(s)]).toEqual([42, `load-file: ${loaded} loaded`]);
    });

    test("C-8 the file is read from the disk and its forms run in order; no buffer is opened, the buffer and the cursor do not move; one line is said", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      const before = [state(s), buffers(s)];
      s.ev(`(load-file "${good}")`);
      expect([s.answer("(zz-from-load-839)"), s.answer("zz-loaded-839")]).toEqual([42, 1]);
      expect([state(s), buffers(s)]).toEqual(before);
      expect(said(s)).toEqual({ state: before[0], status: `load-file: ${good} loaded`, last: `[info] load-file: ${good} loaded` });
    });

    test("C-8 … read from the DISK: a buffer of the file shows a text that was saved, and the file changed since: the file is what runs", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("good.tlisp", GOOD);
      writeFileSync(good, "(defun zz-from-load-839 () 43)\n");
      s.ev(`(load-file "${good}")`);
      expect([s.answer("(zz-from-load-839)"), modified(s), s.ev("(buffer-text)")]).toEqual([43, false, GOOD]);
    });

    test("C-8 a form that fails: the forms before it ran, the error says the file, the line and the column", async () => {
      const bad = put("bad.tlisp", BAD);
      const s = await inFolder("here.tlisp", FILE);
      s.ev(`(load-file "${bad}")`);
      expect(s.answer("zz-bad-839")).toBe(1);
      expect(said(s)).toEqual({ state: ["normal", join(folder(), "here.tlisp"), 0, 0, null], status: `load-file: Undefined symbol: undefined-name-839 at ${realpathSync(bad)}:2:2`, last: `[error] load-file: Undefined symbol: undefined-name-839 at ${realpathSync(bad)}:2:2` }); // the path of the file, not the spelling of the folder of the row
    });

    test("C-8 a file that does not close", async () => {
      const syn = put("syn.tlisp", "(defvar zz-syn-839 1)\n(+ 1\n");
      const s = await inFolder("here.tlisp", FILE);
      s.ev(`(load-file "${syn}")`);
      expect(said(s)).toEqual({ state: ["normal", join(folder(), "here.tlisp"), 0, 0, null], status: `load-file: Expected ')' to close list at ${realpathSync(syn)}:2:1`, last: `[error] load-file: Expected ')' to close list at ${realpathSync(syn)}:2:1` });
    });

    test("C-8 a file that is not there: nothing is evaluated, one line at the level warn", async () => {
      const s = await inFolder("here.tlisp", FILE);
      const nowhere = join(folder(), "no-such.tlisp");
      const before = messages(s).length;
      s.ev(`(load-file "${nowhere}")`);
      expect(said(s)).toEqual({ state: ["normal", join(folder(), "here.tlisp"), 0, 0, null], status: `load-file: no such file ${nowhere}`, last: `[warn] load-file: no such file ${nowhere}` });
      expect(messages(s).length).toBe(before + 1);
    });

    test("C-8 a file that is not a text file", async () => {
      const binary = join(folder(), "bin.tlisp");
      writeFileSync(binary, Buffer.from([0xff, 0xfe, 0x00, 0x61]));
      const s = await inFolder("here.tlisp", FILE);
      s.ev(`(load-file "${binary}")`);
      expect(said(s)).toEqual({ state: ["normal", join(folder(), "here.tlisp"), 0, 0, null], status: `load-file: ${binary} is not a text file`, last: `[warn] load-file: ${binary} is not a text file` });
    });

    test("C-9 a buffer of the file with changes that are not saved: nothing is read and nothing is evaluated", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("good.tlisp", GOOD);
      s.ev('(buffer-insert "x")');
      expect(modified(s)).toBe(true); // the row proves its own setup
      writeFileSync(good, "(defun zz-from-load-839 () 43)\n");
      s.ev(`(load-file "${good}")`);
      expect(s.answer("(zz-from-load-839)")).toBe("ERROR Undefined symbol: zz-from-load-839");
      expect(said(s)).toEqual({ state: ["normal", good, 0, 1, null], status: UNSAVED(good), last: `[warn] ${UNSAVED(good)}` });
    });

    test("C-9 a buffer of the file that is saved does not refuse the loading", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("good.tlisp", GOOD);
      expect(modified(s)).toBe(false); // the row proves its own setup
      s.ev(`(load-file "${good}")`);
      expect([s.answer("(zz-from-load-839)"), status(s)]).toEqual([42, `load-file: ${good} loaded`]);
    });

    test("C-9 a buffer of ANOTHER file with changes not saved changes nothing", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      s.ev('(buffer-insert "x")');
      expect(modified(s)).toBe(true); // the row proves its own setup
      s.ev(`(load-file "${good}")`);
      expect([s.answer("(zz-from-load-839)"), status(s)]).toEqual([42, `load-file: ${good} loaded`]);
    });

    test("C-10 SPC l f is bound to load-file in the normal state; SPC e l and SPC l L are bound to nothing, as before", async () => {
      const s = await inFolder("here.tlisp", FILE);
      expect(s.ev('(key-binding "SPC l f" "normal")')).toEqual(["(load-file)", "source", "normal"]);
      expect([s.ev('(key-binding "SPC e l" "normal")'), s.ev('(key-binding "SPC l L" "normal")')]).toEqual([null, null]);
      expect((s.ev("(key-bindings)") as unknown[]).filter((one) => Array.isArray(one) && typeof one[0] === "string" && (one[0] as string).startsWith("SPC l")))
        // the order of the table of the keys: the module of the evaluation is loaded before those of the other three
        .toEqual([["SPC l f", "(load-file)", "normal"], ["SPC l l", "(tlisp-repl-eval-at-point)", "normal"], ["SPC l r", "(reload-module-of-file)", "normal"], ["SPC l m", "(macroexpand-at-point)", "normal"]]);
    });

    test("C-12 an error of load carries the file, the line and the column of the file it loaded", async () => {
      const bad = put("bad.tlisp", BAD);
      const s = await inFolder("here.tlisp", FILE);
      const result = s.ev(`(editor-eval-tlisp "(load \\"${bad}\\")")`) as Record<string, unknown>;
      expect(result.ok).toBe(false);
      expect(result.error).toBe("Undefined symbol: undefined-name-839");
      expect(result.diagnostic).toMatchObject({ file: bad, line: 2, column: 2 });
      expect(s.answer("zz-bad-839")).toBe(1); // the forms before it ran
    });

    test("C-12 a relative name is made the absolute path of the file it names: the place of its error is that path", async () => {
      put("bad.tlisp", BAD);
      const s = await inFolder("here.tlisp", FILE);
      const before = process.cwd();
      process.chdir(folder());
      try {
        const result = s.ev(`(editor-eval-tlisp "(load \\"bad.tlisp\\")")`) as Record<string, unknown>;
        expect(result.ok).toBe(false);
        expect(result.diagnostic).toMatchObject({ file: join(realpathSync(folder()), "bad.tlisp"), line: 2, column: 2 });
      } finally { process.chdir(before); }
    });

    test("C-12 a function of the file is defined at its file and its line: the fact says so, and find-definition opens the file there", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("live.tlisp", "zz-from-load-839\n");
      s.ev(`(load "${good}")`);
      expect(s.ev('(definition-location "zz-from-load-839")')).toMatchObject({ kind: "function", source: good, line: 2, column: 1 });
      s.ev('(require-module "editor/commands/find-definition")');
      s.ev("(find-definition)");
      expect(state(s)).toEqual(["normal", good, 1, 0, null]);
    });

    test("C-12 the search and the answer of load are as before: the folder of the process, the load path, without the extension, ~ not the home folder, a file not found, nil", async () => {
      put("plain.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      const before = process.cwd();
      // a file beside the file of the buffer is not found by its name: the folder of the process is searched
      expect(s.answer('(load "plain.tlisp")')).toBe(`ERROR load: file not found 'plain.tlisp'`);
      process.chdir(folder());
      try {
        expect([s.answer('(load "plain")'), s.answer("(zz-from-load-839)")]).toEqual([null, 42]); // without the extension, from the folder of the process; nil
        expect(s.answer('(load "~/no-such-839.tlisp")')).toBe(`ERROR load: file not found '~/no-such-839.tlisp'`);
      } finally { process.chdir(before); }
    });

    test("C-9 the buffer under another spelling than the path: opened as ~/…, asked by its absolute path — nothing is read or evaluated", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("good.tlisp", GOOD);
      s.ev('(set-buffer-filename "~/files/good.tlisp")');
      // the row proves its own setup: the buffer holds the file under that spelling, and nothing of the file ran
      expect([s.ev("(buffer-filename)"), s.answer("(zz-from-load-839)")]).toEqual(["~/files/good.tlisp", "ERROR Undefined symbol: zz-from-load-839"]);
      s.ev('(buffer-insert "x")');
      expect(modified(s)).toBe(true); // the row proves its own setup
      writeFileSync(good, "(defun zz-from-load-839 () 43)\n");
      s.ev(`(load-file "${good}")`);
      expect(s.answer("(zz-from-load-839)")).toBe("ERROR Undefined symbol: zz-from-load-839"); // the file of the disk did not run
      expect(said(s)).toEqual({ state: ["normal", good, 0, 1, null], status: UNSAVED(good), last: `[warn] ${UNSAVED(good)}` });
    });

    test("C-9 … asked as ~/… while the buffer holds the absolute path", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("good.tlisp", GOOD);
      s.ev('(buffer-insert "x")');
      expect(modified(s)).toBe(true); // the row proves its own setup
      writeFileSync(good, "(defun zz-from-load-839 () 43)\n");
      s.ev('(load-file "~/files/good.tlisp")'); // as the accept leaves a path typed with ~
      expect(s.answer("(zz-from-load-839)")).toBe("ERROR Undefined symbol: zz-from-load-839"); // the file of the disk did not run
      expect(said(s)).toEqual({ state: ["normal", good, 0, 1, null], status: UNSAVED("~/files/good.tlisp"), last: `[warn] ${UNSAVED("~/files/good.tlisp")}` });
    });

    test("C-9 … a relative path given from code, against the buffer of the absolute path", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("good.tlisp", GOOD);
      s.ev('(buffer-insert "x")');
      expect(modified(s)).toBe(true); // the row proves its own setup
      writeFileSync(good, "(defun zz-from-load-839 () 43)\n");
      const before = process.cwd();
      process.chdir(home.path());
      try { s.ev('(load-file "files/good.tlisp")'); } finally { process.chdir(before); }
      expect(s.answer("(zz-from-load-839)")).toBe("ERROR Undefined symbol: zz-from-load-839"); // the file of the disk did not run
      expect(said(s)).toEqual({ state: ["normal", good, 0, 1, null], status: UNSAVED("files/good.tlisp"), last: `[warn] ${UNSAVED("files/good.tlisp")}` });
    });

    test("C-9 … a path through a link, and the real path of the folder of the row (a link itself on this machine)", async () => {
      const good = put("good.tlisp", GOOD);
      const s = await inFolder("good.tlisp", GOOD);
      s.ev('(buffer-insert "x")');
      expect(modified(s)).toBe(true); // the row proves its own setup
      writeFileSync(good, "(defun zz-from-load-839 () 43)\n");
      symlinkSync(realpathSync(folder()), join(home.path(), "link"));
      const byLink = join(home.path(), "link", "good.tlisp");
      const saidLines: unknown[] = [];
      for (const asked of [byLink, realpathSync(good)]) {
        s.ev(`(load-file "${asked}")`);
        expect(s.answer("(zz-from-load-839)")).toBe("ERROR Undefined symbol: zz-from-load-839"); // the file of the disk did not run
        // the reading of *Messages* switches the buffer that is current and puts it back: the status line and the line are read, not the cursor
        const read = said(s);
        saidLines.push([read.status, read.last]);
      }
      expect(saidLines).toEqual([byLink, realpathSync(good)].map((asked) => [UNSAVED(asked), `[warn] ${UNSAVED(asked)}`]));
    });

    test("C-17 the folder is known by what it denotes: given as its real path, with a trailing slash, as ~/files and through a link, it is in the load path once, and a file of it is found", async () => {
      put("plain.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      const real = realpathSync(folder());
      expect(s.answer('(load "plain")')).toBe("ERROR load: file not found 'plain'"); // the row proves its own setup
      s.ev(`(load-path-add "${real}")`);
      s.ev(`(load-path-add "${real}/")`);
      s.ev('(load-path-add "~/files")');
      s.ev(`(load-path-add "${folder()}")`); // the folder of the row through the link of the temp folder (/var against /private/var on this machine)
      expect(s.ev("(load-path-list)")).toEqual([join(process.cwd(), "src", "tlisp", "core"), real]);
      expect([s.answer('(load "plain")'), s.answer("(zz-from-load-839)")]).toEqual([null, 42]);
    });

    test("C-17 … a folder added relative is kept by what it denotes: the file found through it is evaluated under its absolute path (C-12)", async () => {
      put("bad.tlisp", BAD);
      put("plain.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      const before = process.cwd();
      process.chdir(home.path());
      try { s.ev('(load-path-add "files")'); } finally { process.chdir(before); }
      expect(s.ev("(load-path-list)")).toEqual([join(process.cwd(), "src", "tlisp", "core"), realpathSync(folder())]);
      const result = s.ev(`(editor-eval-tlisp "(load \\"bad\\")")`) as Record<string, unknown>;
      expect(result.diagnostic).toMatchObject({ file: join(realpathSync(folder()), "bad.tlisp"), line: 2, column: 2 });
      expect([s.answer('(load "plain")'), s.answer("(zz-from-load-839)")]).toEqual([null, 42]);
    });

    test("C-7 a path typed as ~/… : the forms of the file run under the path of the file (the place of an error and the definition of a function name it)", async () => {
      const fnbad = put("fnbad.tlisp", "(defun zz-fnbad-839 () 1)\n(undefined-name-839)\n");
      const s = await inFolder("here.tlisp", FILE);
      s.ev("(load-file)");
      executeTlisp(s.ed, '(minibuffer-set-input "~/files/fnbad.tlisp")');
      executeTlisp(s.ed, '(minibuffer-dispatch-key "Enter")');
      expect(s.answer("(zz-fnbad-839)")).toBe(1); // the forms before ran
      expect(status(s)).toBe(`load-file: Undefined symbol: undefined-name-839 at ${realpathSync(fnbad)}:2:2`);
      expect(s.ev('(definition-location "zz-fnbad-839")')).toMatchObject({ source: realpathSync(fnbad), line: 1, column: 1 });
    });

    test("C-8 a folder is no file: nothing is evaluated, and the line is the line of a file that is not there", async () => {
      const s = await inFolder("here.tlisp", FILE);
      expect(messages(s).filter((line) => line.includes("load-file"))).toEqual([]); // the row proves its own setup
      s.ev(`(load-file "${folder()}")`);
      expect(said(s)).toEqual({ state: ["normal", join(folder(), "here.tlisp"), 0, 0, null], status: `load-file: no such file ${folder()}`, last: `[warn] load-file: no such file ${folder()}` });
      expect(messages(s).filter((line) => line.includes("load-file"))).toHaveLength(1);
    });

    test("C-12 ~ is not the home folder for load: a file that IS under the HOME of the row is not found by ~/…", async () => {
      const inHome = join(home.path(), "in-home-839.tlisp");
      writeFileSync(inHome, "(defun zz-in-home-839 () 9)\n");
      const s = await inFolder("here.tlisp", FILE);
      expect(s.ev(`(file-exists-p "${inHome}")`)).toBe(true); // the row proves its own setup: the file is there
      expect(s.answer('(load "~/in-home-839.tlisp")')).toBe("ERROR load: file not found '~/in-home-839.tlisp'");
      expect(s.answer("(zz-in-home-839)")).toBe("ERROR Undefined symbol: zz-in-home-839");
    });

    test("C-12 … and a file of a folder of the load path is found by its name: the module of the reload, under the folder of the core", async () => {
      const s = await inFolder("here.tlisp", FILE);
      expect(s.ev("(load-path-list)")).toEqual([join(process.cwd(), "src", "tlisp", "core")]); // the load path is the folder of the core alone
      expect([s.answer('(load "reload")'), s.ev('(module-loaded? "editor/commands/reload")')]).toEqual([null, true]);
    });

    test("C-12 a relative name that goes through a link and back is read as the system reads it: .. is not folded by hand", async () => {
      const s = await inFolder("here.tlisp", FILE);
      const other = join(home.path(), "other-839");
      mkdirSync(join(other, "nested-839"), { recursive: true });
      writeFileSync(join(other, "x-839.tlisp"), "(defun zz-through-link-839 () 8)\n");
      symlinkSync(join(other, "nested-839"), join(home.path(), "link-839")); // the link goes INTO the folder: link-839/../x-839 is other-839/x-839 for the system
      expect(s.ev(`(file-exists-p "${join(other, "x-839.tlisp")}")`)).toBe(true); // the row proves its own setup: the file is there
      const before = process.cwd();
      process.chdir(home.path());
      try { expect(s.answer('(load "link-839/../x-839")')).toBe(null); } finally { process.chdir(before); }
      expect(s.answer("(zz-through-link-839)")).toBe(8);
    });

    test("C-17 load-path-add adds its folder to the load path of the editor: the list names it once (a second call adds nothing), and load finds a file of that folder by its name", async () => {
      put("plain.tlisp", GOOD);
      const s = await inFolder("here.tlisp", FILE);
      const core = join(process.cwd(), "src", "tlisp", "core");
      expect(s.ev("(load-path-list)")).toEqual([core]); // the row proves its own setup: the folder of the core alone
      expect(s.answer('(load "plain")')).toBe("ERROR load: file not found 'plain'"); // and the file is not found before
      s.ev(`(load-path-add "${folder()}")`);
      s.ev(`(load-path-add "${folder()}")`);
      expect(s.ev("(load-path-list)")).toEqual([core, realpathSync(folder())]); // the folder by what it denotes
      expect([s.answer('(load "plain")'), s.answer("(zz-from-load-839)")]).toEqual([null, 42]);
    });
  });
});

describe("#839 piece 3, item 7 — the manual", () => {
  const REPO = join(import.meta.dir, "../..");
  const TMAX = join(REPO, "docs/tmax/tmax.texinfo");
  const TLISP = join(REPO, "docs/tmax/tlisp.texinfo");
  const home = privateHomePerRow("er839m-home-");
  let fixtures: EditorFixture[];
  beforeEach(() => { home.enter(); fixtures = []; });
  afterEach(async () => { for (const fixture of fixtures) await fixture.dispose(); home.leave(); });

  test("C-13 the manual of the editor says Z among the operations on a selection, SPC l f under the keys SPC l with what it says when nothing is loaded, and the place of the error of a file loaded at the prompt; the .info is built", () => {
    const text = readFileSync(TMAX, "utf8");
    const info = readFileSync(join(REPO, "docs/tmax/tmax.info"), "utf8");
    const visual = text.slice(text.indexOf("@node Visual Mode"), text.indexOf("@node Command Mode"));
    expect(visual.split("\n").includes("@item Z")).toBe(true); // the item is its own line: a longer name answers a bare search (lesson of item 5)
    expect([visual.includes("@code{eval-region}"), visual.includes("=> 42"), visual.includes("eval-region: no form in the region")]).toEqual([true, true, true]);
    const l = text.slice(text.indexOf("@subsubsection The Keys SPC l and SPC r"), text.indexOf("@item @kbd{SPC r d}"));
    expect([l.includes("@item @kbd{SPC l f}"), l.includes("@code{load-file}"), l.includes("@samp{Load file: }"), l.includes("with changes that are not saved")]).toEqual([true, true, true, true]);
    const repl = text.slice(text.indexOf("@node The Buffer of the REPL"), text.indexOf("@node Pages of Help"));
    expect(repl.includes("A file loaded by @code{load} at the prompt")).toBe(true);
    // the table of the keys of the visual state holds Z too (the reader of #470 reads that section)
    const bindings = text.slice(text.indexOf("@section Visual Mode Key Bindings"), text.indexOf("@subsection Movement in Visual Mode"));
    expect([bindings.includes("@item Z\nEvaluate the selected text as T-Lisp (@code{eval-region})"), bindings.includes("@code{eval-region}")]).toEqual([true, true]);
    expect([info.includes("eval-region"), info.includes("load-file")]).toEqual([true, true]);
    // by what file a buffer is known (the coach of round 1, MEMBER-4): the item of the manual and the entry of the reference say it
    expect([l.includes("a buffer is known by the file its name denotes"), readFileSync(TLISP, "utf8").includes("A buffer is known by the\nfile its name denotes")]).toEqual([true, true]);
    // the lines quoted as they are said (round 2, F-8), in the item of the manual and in the entry of the reference
    const reference = readFileSync(TLISP, "utf8");
    const referenceInfo = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");
    for (const line of ["load-file: no such file /dir/x.tlisp", "load-file: /dir/x.tlisp is not a text file"]) {
      expect([line, l.includes(`@samp{${line}}`), reference.includes(`@samp{${line}}`)]).toEqual([line, true, true]);
    }
    // the line of a buffer with changes not saved is folded over two lines in the sources, and the built files fill their own lines: what is read is the line whole, once the blanks are folded
    const flat = (held: string): string => held.replace(/\s+/g, " ");
    const unsavedLine = "load-file: the buffer of /dir/x.tlisp has changes that are not saved: save it first, then load its file";
    expect([l.includes("saved: save it first, then load its file"), reference.includes("saved: save it first, then load its file"), flat(info).includes(unsavedLine), flat(referenceInfo).includes(unsavedLine)]).toEqual([true, true, true, true]);
    // a call with no selection, and the condition of the place of an error: in a buffer that has a file (round 2, F-9)
    expect([text.includes("@samp{eval-region: no selection}"), text.split("\n").filter((row) => row === "file, its place in the buffer,").length, reference.includes("in a buffer that has a file, its place in the buffer"), flat(info).includes("in a buffer that has a file, its place in the buffer")]).toEqual([true, 2, true, true]);

  });

  test("C-13 the reference describes eval-region, load-file and load, and the examples of their entries are checked: each line calls its name and gives what it says", async () => {
    const text = readFileSync(TLISP, "utf8");
    const info = readFileSync(join(REPO, "docs/tmax/tlisp.info"), "utf8");
    const manual = readFileSync(TMAX, "utf8");
    const entries: [string, string][] = [["@deffn Function load file", "load"], ["@deffn Function load-path-add directory", "load-path-add"], ["@deffn Command eval-region", "eval-region"], ["@deffn Command load-file", "load-file"]];
    const fixture = await createEditorFixture({ initialContent: "", bufferName: "start.txt" });
    fixtures.push(fixture);
    const ed = fixture.editor;
    executeTlisp(ed, '(require-module "editor/commands/eval")');
    for (const [entry, name] of entries) {
      expect([entry, text.split("\n").includes(entry)]).toEqual([entry, true]); // the entry is its own line: a longer name does not answer it
      // the two commands are in the manual of the editor and named by the built reference as commands; the two functions of the load path are not commands
      if (name === "eval-region" || name === "load-file") {
        expect([name, manual.includes(`@code{${name}}`), info.includes(` -- Command: ${name}`)]).toEqual([name, true, true]);
      }
      const at = text.indexOf(entry);
      const start = text.indexOf("@example", at);
      const end = text.indexOf("@end example", start);
      const example = text.slice(start + "@example".length, end).split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
      expect(example.length).toBeGreaterThan(0);
      for (const line of example) {
        const mark = line.indexOf("  ; => ");
        expect([line, mark > 0]).toEqual([line, true]); // a line is a form and what it gives
        const form = line.slice(0, mark).trim();
        const expected = line.slice(mark + "  ; => ".length);
        expect([line, form.includes(`(${name} `) || form === `(${name})`]).toEqual([line, true]); // every line calls the name of its entry
        const result = ed.getInterpreter().execute(form);
        const given = Either.isLeft(result) ? `error "${result.left.message}"` : valueToString(result.right); // the printer writes a string between its quotes
        expect([line, given]).toEqual([line, expected]);
      }
    }
  });
});
