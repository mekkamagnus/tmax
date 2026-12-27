/**
 * @file help-text-424.test.ts
 * @description #424 / SPEC-424 (RFC-052, phase 1): a program reads the help. Seven functions return the
 * text of a page as a value and change nothing; `documentation` and `apropos-documentation-run` answer;
 * the old `describe-key` no longer answers one fixed sentence.
 *
 * Three levels, each with its own proof:
 * 1. THE REAL PATH (H-6): the terminal client in a pseudo-terminal of 80 by 24, on a daemon of this
 *    process. `SPC h A`, then a regex and Enter.
 * 2. THE TEXT AND THE PAGE (H-1 to H-5, H-7, H-8): in an editor with the real core bindings.
 * 3. THE PAGES OF MAIN (H-3): recorded once on the source of main in `test/fixtures/help-424/`.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { withoutFollowDocstringOf445 } from "../helpers/help-pages-445.ts";
import { moduleOnceOnThePage } from "../helpers/help-pages-rfc054.ts";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { spawn as spawnPty, type PTYHandle } from "../../src/core/pty.ts";

const REPO = join(import.meta.dir, "../..");
/** The pages of the tools as they were on the source of main (`GRADE/424/probe/pages.test.ts` made them). */
const PAGES_OF_MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-424/pages-of-main.json"), "utf8")) as Record<string, string>;
const OLD_DESCRIBE_KEY_OF_MAIN = JSON.parse(readFileSync(join(import.meta.dir, "../fixtures/help-424/old-describe-key-of-main.json"), "utf8")) as Record<string, unknown>;

const D = "editor/commands/describe";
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
/** The answer of a call that must give a text: a string, and not the report of an error (a call that fails
 *  answers the words of its error here, which are a string too). */
const answer = (ed: Editor, call: string): string => {
  const value = evalRaw(ed, call);
  expect({ call, answer: typeof value === "string" && !value.startsWith("ERROR") }).toEqual({ call, answer: true });
  return value as string;
};
/** The text of the *Help* buffer (it switches to it, as a person who reads the page does). */
const helpText = (ed: Editor): string => {
  const v = executeTlisp(ed, '(progn (buffer-switch "*Help*") (buffer-text))') as { value?: unknown };
  return String(v.value).split(REPO).join("<repo>");
};
/** A page with the folder of the repository replaced by `<repo>`: the Source section names the file of the
 *  definition by its absolute path. */
const withRepo = (text: string): string => text.split(REPO).join("<repo>");
/** A page of the *Help* buffer as H-3 compares it with the pages of main: the line a Source section names
 *  in describe.tlisp is not compared (this change moves the lines of that file); the excerpt is. */
const withAnonymousDescribeLines = (text: string): string => text.replace(/describe\.tlisp:\d+/g, "describe.tlisp:<line>");
/** A page of the mode without the docstring in the entries of the keys `SPC h A` and `C-h A`: since the
 *  search of the docstrings has a name of its own, those entries show the docstring of the command of
 *  T-Lisp where main showed none (H-5 has the row of that consequence). */
/** The lines of a page without the docstring in the entries of the keys `SPC h A` and `C-h A`, which
 *  this change made show the docstring of the command where main showed none (H-5 has the row of that
 *  consequence). The lines are named exactly: on a page of this code (`documented`) the entry and the
 *  line of its docstring; on the record of main the entry alone. */
const withoutSpchA = (text: string, documented: boolean): string => withoutDocstringsOfSpchA(text.split("\n"), documented).join("\n");
const withoutDocstringsOfSpchA = (lines: string[], documented: boolean): string[] => {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const key = line.startsWith("SPC h A  →  ") ? "SPC h A" : line.startsWith("C-h A  →  ") ? "C-h A" : undefined;
    if (key === undefined) { out.push(line); continue; }
    const bare = `${key}  →  [(apropos-documentation)]`;
    if (!documented) { expect({ key, line }).toEqual({ key, line: bare }); out.push(bare); continue; }
    expect({ key, line, next: lines[i + 1] }).toEqual({ key, line: `${bare}  ; Prompt for a regex and list functions whose docstrings match in *Help*.`, next: "Searches docstring BODIES." }); // the docstring of apropos-documentation since RFC-054 (#447)
    out.push(bare);
    i++;
  }
  return out;
};
/** A page of a function without its Source section: since SPEC-426 the section is the definition that
 *  runs, which the tests of that spec pin exactly (D-6); the rest of the page is compared with the
 *  record of main. The section is the line that begins with the title Source and the lines up to the
 *  title of the next section. */
const withoutSourceSection = (lines: string[]): string[] => {
  const at = lines.findIndex((l) => l.startsWith("— Source —"));
  if (at < 0) return lines;
  const next = lines.findIndex((l, i) => i > at && /^— .*—$/.test(l));
  return [...lines.slice(0, at), ...lines.slice(next)];
};
/** The page of a function whose name holds the name of another: `split-window-below` holds `split-window`. Since
 *  SPEC-435 `help-linkify` brackets a name only when no hyphen touches it, so the signature line of that page is
 *  `[split-window-below] ()` where the record of main holds `[split-window]-below ()`. The two pages are compared
 *  with the brackets of that one line taken off; every other page is compared as it is. */
const NAME_INSIDE_A_NAME = "describe-function split-window-below (a name shared with a function of TypeScript)";
const withoutBracketsOfTheSignature = (name: string, lines: string[]): string[] =>
  name === NAME_INSIDE_A_NAME ? lines.map((line, index) => (index === 2 ? line.replace(/[[\]]/g, "") : line)) : lines;
/** The state of the editor a call must not change: the buffer, the mode, the cursor, the buffers, the text and the faces of the buffer shown. */
const state = (ed: Editor): Record<string, unknown> => ({
  buffer: evalRaw(ed, "(buffer-current)"),
  mode: evalRaw(ed, "(editor-mode)"),
  cursor: evalRaw(ed, "(list (cursor-line) (cursor-column))"),
  buffers: evalRaw(ed, "(buffer-list)"),
  text: evalRaw(ed, "(buffer-text)"),
  faces: evalRaw(ed, "(buffer-faces)"),
});

/** A tool: its text function, the call that shows the page, and the arguments each takes. */
type Tool = { text: string; shows: string; args: string[]; title: string };
const TOOLS: Tool[] = [
  { text: "help-function-text", shows: `${D}/describe-function`, args: ['"help-follow"'], title: "Function: help-follow" },
  { text: "help-variable-text", shows: `${D}/describe-variable`, args: ['"help-buffer-name"'], title: "Variable: help-buffer-name" },
  { text: "help-key-text", shows: `${D}/describe-key`, args: ['"C-w s"'], title: "Key: C-w s" },
  // the page of the mode takes no argument since SPEC-445: it is the page of the buffer that is current (a.txt: fundamental)
  { text: "help-mode-text", shows: `${D}/describe-mode`, args: [], title: "Mode: fundamental" },
  { text: "apropos-text", shows: `${D}/apropos-run`, args: ['"window"'], title: "Apropos: window" },
  { text: "apropos-documentation-text", shows: `${D}/apropos-documentation-run`, args: ['"terminal"'], title: "Apropos doc: terminal" },
  { text: "helpgrep-text", shows: `${D}/helpgrep-run`, args: ['"key-bind"'], title: "Helpgrep: key-bind" },
];

/** An editor with the real core bindings, on a small buffer, the cursor at LINE, COLUMN. */
const open = async (line = 1, column = 2): Promise<EditorFixture> => {
  const fixture = await createEditorFixture({ initialContent: "one\ntwo\nthree\n", bufferName: "a.txt" });
  executeTlisp(fixture.editor, `(cursor-move ${line} ${column})`);
  return fixture;
};
const typeOf = (ed: Editor, form: string): string => {
  const r = ed.getInterpreter().execute(form) as { right?: { type: string } };
  return String(r.right?.type);
};

describe("SPEC-424 H-1: each of the seven functions returns the text of the page its tool shows", () => {
  for (const tool of TOOLS) {
    test(`H-1 (${tool.text} ${tool.args.join(" ")}) is a string, and it is the text the page puts in the buffer`, async () => {
      const fixture = await open();
      try {
        const text = evalRaw(fixture.editor, `(${tool.text} ${tool.args.join(" ")})`);
        expect(typeOf(fixture.editor, `(${tool.text} ${tool.args.join(" ")})`)).toBe("string");
        expect(typeof text).toBe("string");
        expect((text as string).startsWith(tool.title)).toBe(true);
        // helpgrep-run answers the mode it sets after showing the page; every other call answers the name of the help buffer
        const answer = evalRaw(fixture.editor, `(${tool.shows} ${tool.args.join(" ")})`);
        expect(answer).toBe(tool.shows.endsWith("helpgrep-run") ? "helpgrep" : "*Help*");
        expect(helpText(fixture.editor)).toBe(withRepo(text as string));
      } finally { fixture.dispose(); }
    });
  }

  test("H-1 the page of the mode is the page of the buffer that is current (SPEC-445): in a help buffer its title names help, in a.txt fundamental; describe-mode shows that text", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, "(editor-mode)")).toBe("normal");
      expect(evalRaw(fixture.editor, "(major-mode-get)")).toBe("fundamental");
      const text = evalRaw(fixture.editor, "(help-mode-text)") as string;
      expect(text.startsWith("Mode: fundamental\n")).toBe(true);
      expect(text).toContain("  The state of the editor: normal\n");
      expect(text).not.toContain("\n  Help mode\n"); // the witness: the keys of help mode are not on the page of a.txt
      evalRaw(fixture.editor, `(${D}/describe-function "help-follow")`);
      expect(evalRaw(fixture.editor, "(major-mode-get)")).toBe("help");
      const ofHelp = evalRaw(fixture.editor, "(help-mode-text)") as string;
      expect(ofHelp.startsWith("Mode: help\n")).toBe(true);
      expect(ofHelp).toContain("\n  Help mode\n");
      expect(ofHelp).not.toBe(text);
      evalRaw(fixture.editor, `(${D}/describe-mode)`);
      expect(helpText(fixture.editor)).toBe(ofHelp);
    } finally { fixture.dispose(); }
  });

  test("H-1 the page of the mode takes no argument (SPEC-445): with one, help-mode-text and describe-mode answer an error and change nothing", async () => {
    const fixture = await open();
    try {
      evalRaw(fixture.editor, `(${D}/describe-function "help-follow")`);
      executeTlisp(fixture.editor, "(cursor-move 5 3)");
      const before = state(fixture.editor);
      for (const call of [`(${D}/help-mode-text "help")`, `(${D}/describe-mode "help")`]) {
        expect({ call, answer: evalRaw(fixture.editor, call) }).toEqual({ call, answer: "ERROR RuntimeError: lambda expects 0-0 arguments, got 1" });
        expect(state(fixture.editor)).toEqual(before);
      }
    } finally { fixture.dispose(); }
  });

  test("H-1 a call by the bare name, as a program on the daemon makes it: each of the seven answers by its name alone", async () => {
    const fixture = await open();
    try {
      for (const tool of TOOLS) expect(typeof evalRaw(fixture.editor, `(${tool.text} ${tool.args.join(" ")})`)).toBe("string");
      expect(typeof evalRaw(fixture.editor, "(documentation 'editor-quit)")).toBe("string");
    } finally { fixture.dispose(); }
  });

  test("H-1 a pattern with no match: the text says so, as the page does", async () => {
    const fixture = await open();
    try {
      // the text of each page is written here by itself: that the text and the page agree says nothing
      // about what they say (round 1 of the grading)
      const pages: [string, string, string][] = [
        ["apropos-text", "apropos-run", "Apropos: zzzz-no-match-424\n\nNo matches."],
        ["apropos-documentation-text", "apropos-documentation-run", "Apropos doc: zzzz-no-match-424\n\nNo matches."],
        ["helpgrep-text", "helpgrep-run", "Helpgrep: zzzz-no-match-424\n\nNo matches in the doc corpus."],
      ];
      for (const [text, shows, page] of pages) {
        const value = evalRaw(fixture.editor, `(${text} "zzzz-no-match-424")`);
        expect({ text, value }).toEqual({ text, value: page });
        evalRaw(fixture.editor, `(${D}/${shows} "zzzz-no-match-424")`);
        expect(helpText(fixture.editor)).toBe(page);
      }
    } finally { fixture.dispose(); }
  });

  test("H-1 a name that is not defined: the text of the page that says so", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, "(help-function-text \"no-such-name-424\")")).toBe("Function: no-such-name-424\n\nno-such-name-424 is not defined.");
      expect(evalRaw(fixture.editor, "(help-key-text \"C-x zzz\")")).toBe("Key: C-x zzz\n\nC-x zzz is unbound in this mode.");
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-424 H-2: a call changes no buffer, no mode and no cursor", () => {
  const CALLS = [...TOOLS.map((tool) => `(${tool.text} ${tool.args.join(" ")})`), "(documentation 'help-follow)"];
  test("H-2 in an editor where the *Help* buffer does not exist: nothing is made and nothing moves", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, '(member "*Help*" (buffer-list))')).toBe(null);
      const before = state(fixture.editor);
      for (const call of CALLS) {
        answer(fixture.editor, call);
        expect({ call, state: state(fixture.editor) }).toEqual({ call, state: before });
      }
    } finally { fixture.dispose(); }
  });

  test("H-2 after a page was shown: the page, the buffer, the mode, the cursor and the faces stay as they were", async () => {
    const fixture = await open(2, 1);
    try {
      evalRaw(fixture.editor, `(${D}/describe-function "help-follow")`);
      expect(evalRaw(fixture.editor, "(buffer-current)")).toBe("*Help*");
      executeTlisp(fixture.editor, "(cursor-move 3 5)");
      const before = state(fixture.editor);
      expect(String(before.text)).toContain("Function: help-follow");
      expect(Array.isArray(before.faces)).toBe(true);
      for (const call of CALLS) {
        answer(fixture.editor, call);
        expect({ call, state: state(fixture.editor) }).toEqual({ call, state: before });
      }
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-424 H-3: the pages a person sees are those of main", () => {
  test("H-3 for thirteen calls the text of the *Help* buffer is the text recorded on the source of main (the page of key-bind since #393 and #406 without the references of the modules of the REPL and of the reload, which are read apart); the record holds two pages of the mode more, which no page of this code is (SPEC-445)", async () => {
    const fixture = await open();
    try {
      executeTlisp(fixture.editor, '(defvar help-pages-probe-var 42 "The docstring of a variable made for the record.")');
      const calls: [string, string][] = [
        ["describe-function help-follow", `(${D}/describe-function "help-follow")`],
        ["describe-function key-bind (a function of TypeScript with an entry in the table)", `(${D}/describe-function "key-bind")`],
        ["describe-function split-window-below (a name shared with a function of TypeScript)", `(${D}/describe-function "split-window-below")`],
        ["describe-function no-such-name", `(${D}/describe-function "no-such-name")`],
        ["describe-variable help-pages-probe-var (a defvar made for the record)", `(${D}/describe-variable "help-pages-probe-var")`],
        ["describe-variable help-buffer-name (a variable of a module)", `(${D}/describe-variable "help-buffer-name")`],
        ["describe-variable no-such-variable", `(${D}/describe-variable "no-such-variable")`],
        ["describe-key C-w s (by the module name of the command)", `(${D}/describe-key "C-w s")`],
        ["describe-key C-x zzz, unbound (by the module name of the command)", `(${D}/describe-key "C-x zzz")`],
        ["apropos-run window", `(${D}/apropos-run "window")`],
        ["apropos-run zzzz-no-match", `(${D}/apropos-run "zzzz-no-match")`],
        ["helpgrep-run key-bind", `(${D}/helpgrep-run "key-bind")`],
        ["helpgrep-run zzzz-no-match", `(${D}/helpgrep-run "zzzz-no-match")`],
      ];
      // The record holds the page of SPC h A (another: see H-5) and two pages of the mode, "describe-mode
      // (the current mode)" and "describe-mode help", which no page of this code is: since SPEC-445 the
      // page of the mode is the page of the buffer that is current, with one row for each key that acts
      // there, and `describe-mode` takes no argument. That page is pinned by SPEC-445
      // (`test/unit/mode-page-445.test.ts`); the two pages of the record are compared by no test.
      const MODE_PAGES_OF_445 = ["describe-mode (the current mode)", "describe-mode help"];
      expect(calls.length).toBe(13);
      expect(Object.keys(PAGES_OF_MAIN).length).toBe(calls.length + 1 + MODE_PAGES_OF_445.length);
      for (const name of MODE_PAGES_OF_445) expect(typeof PAGES_OF_MAIN[name]).toBe("string");
      // Two pages of a variable are no longer those of main since SPEC-425 (its value as a text and its
      // docstring); a page of a variable is pinned by SPEC-425 (V-2, V-3, V-8).
      // Since SPEC-426 four pages of a function have another Source section: the definition that runs, and
      // where it is (a function of TypeScript says so). The rest of each page is the record of main.
      const FUNCTION_PAGES_OF_426 = calls.filter(([name]) => name.startsWith("describe-function ")).map(([name]) => name);
      expect(FUNCTION_PAGES_OF_426.length).toBe(4);
      const VARIABLE_PAGES_OF_425 = ["describe-variable help-pages-probe-var (a defvar made for the record)", "describe-variable help-buffer-name (a variable of a module)"];
      for (const [name, form] of calls) {
        expect({ name, answer: evalRaw(fixture.editor, form) }).toEqual({ name, answer: name.startsWith("helpgrep-run") ? "helpgrep" : "*Help*" });
        if (VARIABLE_PAGES_OF_425.includes(name)) continue;
        let text = withoutSpchA(withAnonymousDescribeLines(helpText(fixture.editor)), true);
        // SPEC-435: the comparison below takes the brackets off that one line; the line itself is read here
        if (name === NAME_INSIDE_A_NAME) expect({ name, signature: text.split("\n")[2] }).toEqual({ name, signature: "[split-window-below] ()" });
        if (name.startsWith("describe-function key-bind ")) {
          // #393: the module of the REPL references key-bind, so the line of the references names it; #805: the
          // module of the scratch references it too; #406: the module of the reload references it too, and is
          // named after it, the last.
          // #807 piece 2: the module of the completion at point references key-bind too (it binds C-/ in the
          // insert state): it is cut like the three.
          // The three are read apart and cut (as test/unit/variable-page-425.test.ts does): the rest of the page is the record of main
          // #811 piece 2: the module of the list of the agents references key-bind too (it binds SPC x a): it is cut the same way.
          // #839 p3 item 6: the module of the definitions references key-bind too (it binds M-. and SPC l m): it is named after the
          // reload, the last, and is cut the same way.
          const line = text.split("\n").find((l) => l.startsWith("editor/modes/typescript, "));
          expect({ name, lastReference: line?.split(", ").pop() }).toEqual({ name, lastReference: "editor/commands/find-definition" });
          text = text.replace(/, editor\/commands\/scratch/g, "").replace(/, editor\/commands\/tlisp-repl/g, "").replace(/, editor\/completion\/at-point/g, "").replace(/, editor\/agents\/list/g, "").replace(/, editor\/agents\/buffer/g, "").replace(/, editor\/commands\/find-definition(\n)/, "$1").replace(/, editor\/commands\/reload(\n)/, "$1"); // the last is cut first: a module is cut with the newline that follows it // #839 p3 item 6: the module of the piece references key-bind too: cut the same way
          text = text.replace(/, editor\/commands\/comint/g, ""); // #908: the module of comint references key-bind too (it binds Enter and C-j in the insert state for its major mode): cut the same way (as test/unit/variable-page-425.test.ts does)
        }
        if (FUNCTION_PAGES_OF_426.includes(name)) {
          // the docstring of help-follow has two sentences more since SPEC-445: they are cut exactly (help-pages-445.ts)
          const mine = withoutSourceSection(withoutBracketsOfTheSignature(name, text.split("\n"))).join("\n");
          // (RFC-054, M10: the module is said once on the page, in the line of its signature; what changed is read by
          // moduleOnceOnThePage, and the rest of the page is the rest of the record)
          const ofMain = withoutSourceSection(withoutBracketsOfTheSignature(name, moduleOnceOnThePage(withoutSpchA(withAnonymousDescribeLines(PAGES_OF_MAIN[name]!), false), text).split("\n"))).join("\n");
          expect({ name, page: name === "describe-function help-follow" ? withoutFollowDocstringOf445(mine) : mine }).toEqual({ name, page: ofMain });
          continue;
        }
        if (name === "apropos-run window") {
          // the one row of the primitive SPEC-425 adds, `window-text-width`: its name, its docstring, an empty line
          const lines = text.split("\n");
          const row = lines.indexOf("[window-text-width]");
          // a row is three lines: its name, its docstring, an empty line — all three are named before they go
          expect({ name, row: row >= 0 ? lines.slice(row, row + 3) : null }).toEqual({ name, row: ["[window-text-width]", "  No documentation available", ""] });
          // #851 (the datatable, piece 1): the one row its command adds — the last block of the page until #839 p3 item 6:
          // the blank before it, its name, its docstring (all three are named before they go)
          const row851 = lines.indexOf("[markdown-datatable-display-other-window]");
          expect({ name, row: row851 >= 0 ? lines.slice(row851 - 1, row851 + 2) : null }).toEqual({ name, row: ["", "[markdown-datatable-display-other-window]", "  Show the file of the task under the cursor on its heading in the OTHER window and go to it (Tab): the list stays open in its window, with its mode. With one window, the window is split on the right."] });
          // #839 p3 item 6 (the definition of a name at point): the row of find-definition-other-window, whose name holds the
          // word, is the last block of the page now: the blank before it, its name, its docstring, and no line after
          const row839 = lines.indexOf("[find-definition-other-window]");
          expect({ name, row: row839 >= 0 ? lines.slice(row839 - 1, row839 + 2) : null }).toEqual({ name, row: ["", "[find-definition-other-window]", "  Go to the definition of the name at the cursor in the other window: with one window, the window is split on the right first. The file that holds the definition is opened on the line that defines it, and the cursor goes there. When no file can be opened, the status line says why and no window is split."] });
          // SPEC-863 (the row engine, piece 1): the one row the module of the engine adds, whose name holds the word — the last block of the page now: the blank before it, its name, its docstring — is named here and cut the same way
          const row863 = lines.indexOf("[rows-display-other-window]");
          expect({ name, row: row863 >= 0 ? lines.slice(row863 - 1, row863 + 2) : null }).toEqual({ name, row: ["","[rows-display-other-window]","  Show the place of the record under the cursor in the OTHER window and go to it: the list stays open in its window. With one window, the window is split on the right. On a line that is no row, nothing is opened."] });
          text = lines.filter((_, i) => (i < row || i > row + 2) && (i < row851 - 1 || i > row851 + 1) && (i < row839 - 1 || i > row839 + 1) && (i < row863 - 1 || i > row863 + 1)).join("\n");
        }
        // SPEC-445 (#445) added lines to the manual above the matches of `key-bind` (the page of the mode is described
        // there): the text of the page of helpgrep is the same and its line numbers moved, so with "file:NNN:" cut
        // to "file:" the page is the record (as SPEC-433 did for `defun` in test/unit/special-forms-428.test.ts)
        // #447 (RFC-054): the row of balance-windows on the page of apropos for `window` no longer names two changes.
        // The row is read apart (a row: its name in brackets, then its lines up to the empty line); the rest is the record
        if (name === "apropos-run window") {
          const row = "[balance-windows]";
          const cut = (lines: string[]): string[] => {
            const out: string[] = [];
            for (let i = 0; i < lines.length; i++) {
              if (lines[i] === row) { while (i + 1 < lines.length && lines[i + 1] !== "") i++; continue; }
              out.push(lines[i]!);
            }
            return out;
          };
          expect(text.split("\n").includes(row)).toBe(true);
          expect({ name, page: cut(text.split("\n")).join("\n") }).toEqual({ name, page: cut(withoutSpchA(withAnonymousDescribeLines(PAGES_OF_MAIN[name]!), false).split("\n")).join("\n") });
          continue;
        }
        if (name === "helpgrep-run key-bind") {
          const withoutLineNumbers = (t: string): string => t.replace(/:\d+(?=:)/g, "");
          // #905 (the completion key): the manual and the reference show, each in one sentence, the line of an init
          // file that gives `M-/` back: two matches of `key-bind` more than the record. They are cut here and the
          // count is read again without them (the header is the record's only when exactly two were cut).
          const without905 = (t: string): string => {
            const lines = t.split("\n");
            const kept = lines.filter((l) => !l.includes('(key-bind "M-/"'));
            return kept.join("\n").replace("Helpgrep: key-bind  (11 matches)", `Helpgrep: key-bind  (${11 - (lines.length - kept.length)} matches)`);
          };
          expect({ name, page: without905(withoutLineNumbers(text)) }).toEqual({ name, page: withoutLineNumbers(withoutSpchA(withAnonymousDescribeLines(PAGES_OF_MAIN[name]!), false)) });
          continue;
        }
        const ofMain = withoutSpchA(withAnonymousDescribeLines(PAGES_OF_MAIN[name]!), false);
        // RFC-054 (M10): the page of a function says its module once, in the line of its signature. What changed is
        // read (moduleOnceOnThePage); all the rest of the page is the rest of the record
        expect({ name, page: text }).toEqual({ name, page: name.startsWith("describe-function ") ? moduleOnceOnThePage(ofMain, text) : ofMain });
      }
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-424 H-4: documentation answers with the first docstring the page shows, or nil", () => {
  test("H-4 a function of TypeScript with an entry in the table (editor-quit): the text of the table, for a symbol and for a string", async () => {
    const fixture = await open();
    try {
      const data = evalRaw(fixture.editor, '(hashmap-get (describe-function-data "editor-quit") "docstring")');
      expect(typeof data).toBe("string"); // the witness: the page of editor-quit shows a docstring
      expect(String(data)).not.toBe("No documentation available");
      expect(evalRaw(fixture.editor, "(documentation 'editor-quit)")).toBe(data);
      expect(evalRaw(fixture.editor, '(documentation "editor-quit")')).toBe(data);
    } finally { fixture.dispose(); }
  });

  test("H-4 a command of T-Lisp with a docstring: the docstring of its definition", async () => {
    const fixture = await open();
    try {
      const data = evalRaw(fixture.editor, '(hashmap-get (describe-function-data "help-follow") "docstring")');
      expect(evalRaw(fixture.editor, "(documentation 'help-follow)")).toBe(data);
      expect(String(data)).toContain("Describe the symbol at point");
    } finally { fixture.dispose(); }
  });

  test("H-4 a name that is no function, and a function that has neither a docstring nor an entry in the table: nil", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, "(documentation 'no-such-name-424)")).toBe(null);
      expect(evalRaw(fixture.editor, "(documentation \"no-such-name-424\")")).toBe(null);
      // the witness: its page says there is no documentation (line-first-column: search-next had no entry in the
      // table when this row was written; SPEC-429 gave it one)
      expect(evalRaw(fixture.editor, '(hashmap-get (describe-function-data "line-first-column") "docstring")')).toBe("No documentation available");
      expect(evalRaw(fixture.editor, "(documentation 'line-first-column)")).toBe(null);
    } finally { fixture.dispose(); }
  });

  test("H-4 the call changes no buffer, no mode and no cursor", async () => {
    const fixture = await open();
    try {
      const before = state(fixture.editor);
      answer(fixture.editor, "(documentation 'help-follow)");
      answer(fixture.editor, "(documentation 'editor-quit)");
      expect(evalRaw(fixture.editor, "(documentation 'no-such-name-424)")).toBe(null);
      expect(state(fixture.editor)).toEqual(before);
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-424 H-5: the search of the docstrings has its own name, and apropos-documentation-run answers", () => {
  test("H-5 apropos-documentation-run takes its pattern as one argument and ends without an error", async () => {
    const fixture = await open();
    try {
      expect(evalRaw(fixture.editor, `(editor/commands/describe/apropos-documentation-run "terminal")`)).toBe("*Help*");
      expect(helpText(fixture.editor).startsWith("Apropos doc: terminal")).toBe(true);
      // matches found in the BODIES of the docstrings: a name that does not contain the pattern, in the form of the page
      const names = [...helpText(fixture.editor).matchAll(/^\[([-a-zA-Z0-9/]+)\]\s+\((function|command|special-form|macro)\)/gm)].map((m) => m[1] ?? "");
      expect(names.length).toBeGreaterThan(0);
      expect(names.some((name) => !name.includes("terminal"))).toBe(true);
    } finally { fixture.dispose(); }
  });

  test("H-5 the primitive that searches is apropos-documentation-search; no function of TypeScript is named apropos-documentation any more", async () => {
    const fixture = await open();
    try {
      const matches = evalRaw(fixture.editor, '(apropos-documentation-search "terminal")');
      expect(Array.isArray(matches)).toBe(true);
      expect((matches as unknown[]).length).toBeGreaterThan(0);
      const interp = fixture.editor.getInterpreter() as unknown as { builtinsEnv: { lookup: (name: string) => unknown } };
      expect(interp.builtinsEnv.lookup("apropos-documentation-search")).toBeDefined();
      expect(interp.builtinsEnv.lookup("apropos-documentation")).toBeUndefined();
    } finally { fixture.dispose(); }
  });

  test("H-5 since the search has its own name, apropos-documentation is the command of T-Lisp: its page shows its docstring", async () => {
    const fixture = await open();
    try {
      const data = evalRaw(fixture.editor, '(describe-function-data "apropos-documentation")') as { docstring: string; module?: string };
      expect(data.module).toBe("editor/commands/describe");
      expect(data.docstring).not.toBe("No documentation available"); // on main the page said so: the function of TypeScript was found first (#419)
      expect(String(data.docstring)).toContain("Prompt for a regex");
      expect(evalRaw(fixture.editor, `(${D}/describe-key "SPC h A")`)).toBe("*Help*");
      expect(helpText(fixture.editor)).toBe("Key: SPC h A\n\nSPC h A runs the command [(apropos-documentation)] (in normal mode).\n\n" + String(data.docstring));
      // the list of M-x shows that docstring for the name
      const entry = (evalRaw(fixture.editor, "(callable-command-details t)") as { name: string; documentation: string }[]).find((e) => e.name === "apropos-documentation");
      expect(entry?.documentation).toBe(String(data.docstring).split("\n")[0]);
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-424 H-6: the keys SPC h A and C-h A open the prompt of the search of the docstrings", () => {
  let fixture: EditorFixture | undefined;
  const promptOpen = (): string | undefined => {
    const view = fixture!.editor.getState().minibufferView;
    return view?.prompt;
  };
  afterEach(() => { fixture?.dispose(); fixture = undefined; });

  test("H-6 SPC h A opens the prompt; a regex and Enter show the page of the matches", async () => {
    fixture = await open();
    const ed = fixture.editor;
    expect(evalRaw(ed, "(buffer-current)")).toBe("a.txt");
    for (const key of [" ", "h", "A"]) await ed.handleKey(key);
    expect(promptOpen()).toBe("Apropos doc (regex): ");
    for (const ch of "terminal") await ed.handleKey(ch);
    await ed.handleKey("\r");
    expect(evalRaw(ed, "(buffer-current)")).toBe("*Help*");
    expect(helpText(ed)).toBe(evalRaw(ed, '(apropos-documentation-text "terminal")') as string);
    expect(ed.getState().statusMessage ?? "").not.toContain("apropos-documentation requires");
  }, 30_000);

  test("H-6 C-h A opens the prompt too", async () => {
    fixture = await open();
    for (const key of ["C-h", "A"]) await fixture.editor.handleKey(key);
    expect(promptOpen()).toBe("Apropos doc (regex): ");
  }, 30_000);
});

describe("SPEC-424 H-7: the old describe-key answers the docstring of the command the key runs", () => {
  test("H-7 the first three slots are those of main; the fourth is what describe-key-data resolves: the docstring of the command for SPC h A and for q", async () => {
    const fixture = await open();
    try {
      /** The answer of main as plain strings (its record holds the values of T-Lisp). */
      const ofMain = (key: string): unknown[] => (OLD_DESCRIBE_KEY_OF_MAIN[key] as { value: unknown }[]).map((slot) => slot.value);
      for (const key of ["SPC h A", "q"]) {
        const answer = evalRaw(fixture.editor, `(describe-key "${key}")`) as unknown[];
        expect(answer.slice(0, 3)).toEqual(ofMain(key).slice(0, 3));
        const docstring = evalRaw(fixture.editor, `(hashmap-get (describe-key-data "${key}") "docstring")`);
        expect(docstring).not.toBe("No documentation available"); // the witness: there is a docstring to answer
        expect(answer[3]).toBe(docstring);
        expect(answer[3]).not.toBe(ofMain(key)[3]);
      }
      // C-w s runs a name that a function of TypeScript shares with its command (#419): no docstring is reachable, and the slot says so as on main
      const shared = evalRaw(fixture.editor, '(describe-key "C-w s")') as unknown[];
      expect(shared.slice(0, 3)).toEqual(ofMain("C-w s").slice(0, 3));
      expect(shared[3]).toBe(evalRaw(fixture.editor, '(hashmap-get (describe-key-data "C-w s") "docstring")'));
      expect(shared[3]).toBe(ofMain("C-w s")[3]); // the same words as on main: there is no docstring to answer
      expect(evalRaw(fixture.editor, '(describe-key "C-x zzz")')).toBe(null); // unbound, as on main
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-424 H-8: the functions that return a text are not commands of M-x", () => {

  test("H-8 the list of the commands of M-x holds none of the eight, and still holds the commands that show the pages", async () => {
    const fixture = await open();
    try {
      const names = (evalRaw(fixture.editor, "(callable-command-details t)") as { name: string }[]).map((entry) => entry.name);
      for (const name of [...TOOLS.map((tool) => tool.text), "documentation"]) expect(names).not.toContain(name);
      for (const name of ["describe-mode", "describe-function-at-point", "describe-variable-at-point", "describe-key-at-point", "apropos", "apropos-documentation", "helpgrep"]) expect(names).toContain(name);
    } finally { fixture.dispose(); }
  });
});

describe("SPEC-424 H-10: a docstring of the change says what the code does", () => {
  test("H-10 no docstring of the change says what the code does not: three sentences of main that were false are gone", async () => {
    const fixture = await open();
    try {
      // the whole docstring of each function, through `documentation`. The command describe-key is
      // reached by the name of its module: its bare name is a function of TypeScript (#419)
      const K = `${D}/describe-key`;
      const doc = (name: string): string => evalRaw(fixture.editor, `(documentation '${name})`) as string;
      expect(doc("apropos-text")).not.toContain("first line"); // the page holds the whole docstring of a match
      expect(doc("describe-function")).not.toContain("Returns nil"); // it shows a page and answers *Help*
      expect(doc(K)).not.toContain("when none is"); // it takes the key only (the sentence breaks its line there)
      // and each still says what it is
      for (const [name, words] of [["apropos-text", "Return the text of the page of apropos"], ["describe-function", "Show the signature"], [K, "Show the command a key runs"]] as const) {
        expect({ name, first: doc(name).startsWith(words) }).toEqual({ name, first: true });
      }
    } finally { fixture.dispose(); }
  });
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Poll PREDICATE until it holds; throws past the deadline. */
async function waitFor(predicate: () => boolean | Promise<boolean>, what: string, deadlineMs: number): Promise<void> {
  const start = Date.now();
  while (!(await predicate())) {
    if (Date.now() - start > deadlineMs) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

describe("#424 H-6 — the real path: the terminal client in a pseudo-terminal of 80 by 24", () => {
  const COLS = 80;
  const ROWS = 24;
  const CLEAR_SCREEN = "\x1b[2J\x1b[H";
  const MODE_LINE = /--(?:[A-Z]+|M-X)--/;
  const TUI = join(import.meta.dir, "../../src/client/tui-client.ts");
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let tuiHandle: PTYHandle | undefined;
  let raw: string;
  let ended: boolean;

  const screen = (since: number): string => (raw.slice(since).split(CLEAR_SCREEN).at(-1) ?? "").replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
  const waitForFrame = async (predicate: (text: string) => boolean, what: string, since: number): Promise<string> => {
    let seen = "";
    await waitFor(() => {
      const text = screen(since);
      if (!MODE_LINE.test(text) || !predicate(text)) return false;
      seen = text;
      return true;
    }, what, 15_000);
    return seen;
  };

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i424-home-"));
    previousHome = process.env.HOME;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("help-text-424-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
    raw = "";
    tuiHandle = undefined;
    ended = false;
  });

  afterEach(async () => {
    if (tuiHandle) {
      try { tuiHandle.kill(); } catch { /* already gone */ }
      tuiHandle = undefined;
      await waitFor(() => ended, "the killed client's shell to exit", 5_000).catch(() => undefined);
    }
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    if (previousHome !== undefined) process.env.HOME = previousHome;
    rmSync(isoHome, { recursive: true, force: true });
  });

  test("THE PROOF: SPC h A shows the prompt on the screen; a regex and Enter show the page of the matches", async () => {
    tuiHandle = spawnPty({
      command: "/bin/sh",
      // The PTY helper reports exit code 0 for every child (#351), so a shell runs the client
      // (the construction of test/unit/view-of-next-buffer-420.test.ts).
      args: ["-c", [
        "exec 3<&0",
        `'${process.execPath}' '${TUI}' -s '${sockPath}' <&3 &`,
        "p=$!",
        "exec 3<&-",
        "trap 'kill -TERM \"$p\" 2>/dev/null' TERM INT HUP",
        "wait \"$p\"",
        "sleep 0.3",
      ].join("\n")],
      cwd: REPO,
      env: { TMAX_SOCKET: sockPath, HOME: isoHome, TMAX_WORKSPACE_AUTOSAVE_MS: "2147483647" },
      cols: COLS,
      rows: ROWS,
    });
    tuiHandle.onOutput((data: string) => { raw += data; });
    tuiHandle.onExit(() => { ended = true; });
    await waitForFrame(() => true, "the first frame of the client", 0);
    await sleep(1500); // the client draws its first frame BEFORE it attaches its key listener
    let since = raw.length;
    tuiHandle.write(" hA"); // SPC h A
    const prompt = await waitForFrame((text) => text.includes("Apropos doc (regex): "), "the prompt on the screen", since);
    expect(prompt).not.toContain("requires exactly 1 argument");
    since = raw.length;
    tuiHandle.write("terminal\r");
    const page = await waitForFrame((text) => text.includes("Apropos doc: terminal"), "the page of the matches on the screen", since);
    expect(page).not.toContain("requires exactly 1 argument");
    expect(page).toMatch(/\[[a-z-]+\]\s+\((function|command|special-form|macro)\)/); // a match in the form of the page
  }, 120_000);
});
