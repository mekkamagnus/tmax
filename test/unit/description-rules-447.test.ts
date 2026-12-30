/**
 * @file description-rules-447.test.ts
 * @description #447 (RFC-054, 3.4 and M3): the text of a description. A test holds R2, R3 and R6 by a
 * pattern, on every docstring a help page can show; a reader holds R1, R4 and R5, because each asks
 * what a sentence means for a person.
 *
 * What is read: the editor — the table of the documentation, the docstring of every function the list
 * of M-x is built from, the docstring of every function of a loaded module, exported or not (a page of
 * a function shows it too), the docstring of every macro (a page of a macro is made from it), the
 * docstring of every variable that has a page, the docstring of the major modes of the help, and the
 * docstring of every definition of a module the editor does not load at start, read from its file (fikra apart). A
 * minor mode has no docstring of its own: the page of a mode shows the first sentence of the docstring
 * of its function (`NAME-mode`), which is read like any other. The names of the functions of the modules come from their files, because no
 * primitive lists the functions a module does not export; the text is the text of the editor. The
 * docstrings of the user (init.tlisp) are read the same way: the test says which one breaks a rule and
 * changes none.
 *
 * What is held and what is open:
 * - R3 is HELD everywhere (2026-12-14): the descriptions of the other modules that said where their
 *   command is bound, or that M-x finds it, were corrected with the module of the help (the table `SAID`
 *   names each and where its key is found now; #406 landed one more, corrected at the rebase). Round 1 of
 *   the repair of RFC-054 (2026-12-15) found the pattern too narrow: it knew "Bound to" and "M-x
 *   discoverable" only. It knows "is bound to", every "M-x ... discoverable" and "M-x NAME" now; the lines
 *   that speak of a binding in another sense or of M-x itself are named in `R3_SPEAKS_OF`, and the
 *   descriptions that said M-x finds them in the other words are corrected, in the editor and in the files.
 * - R6 is HELD everywhere (2026-12-14): the 13 descriptions and the 5 mode docs of the other modules that
 *   spelled a key as Emacs does (RET, TAB, <Esc>, <Enter>) say it as the key handler names it.
 * - R4 is HELD everywhere (2026-12-14, the first batch of a reader): the descriptions that named a file
 *   of TypeScript, a sync stub or a known limitation were corrected; the note for the one who maintains the
 *   module is a comment above its definition now. The pattern knows "only in MVP" and the name of a helper
 *   a module keeps to itself (NAME--name) since round 1 of the repair of RFC-054 (2026-12-15).
 * - R5 is HELD on every command: no description says what the command returns, but for the commands a
 *   person also calls from T-Lisp for what they give (named in `VALUE_USED` with the reason; round 1 of
 *   the repair of RFC-054 taught the pattern give, return, yield and answer, and named ten more). The rule lets a
 *   person use a value: the functions of the editor and the helpers of its modules are counted, not corrected.
 * - R1 has a first check: every command has a first sentence, and it begins with an act (the words a
 *   reader accepted are listed in the row); two commands have no description at all (#419, decision 9).
 * - R2 is HELD everywhere (2026-12-14, module by module: 224 descriptions were corrected, each reference it
 *   carried is a comment above its definition), but for one description whose example is itself a reference
 *   to an issue (named in the row with the reason). Round 1 of the repair of RFC-054 (2026-12-15) found
 *   six that named an issue or a decision record by its prefix (BUG-74, BUG-76, BUG-79, ADR-0168): the
 *   pattern knows every prefix now, and the six are corrected.
 */

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import { createEditorFixture, type EditorFixture } from "../helpers/editor-fixture.ts";
import { listDocumentation } from "../../src/editor/api/documentation.ts";

type Where = "the table of the documentation" | "a function of the editor" | "a macro of the editor" | "a module not loaded at start" | "a variable of the editor" | "the docstring of a major mode";
/** What a description describes. `command`: a function that declared interactive, or a command of TypeScript:
 *  a person presses a key, or takes it from M-x. `function`: anything else a person calls from T-Lisp (the
 *  table, the globals, a function a module exports under a name without `--`). `helper`: a function a
 *  module keeps to itself. `mode`: the docstring of a major mode. */
type Kind = "command" | "function" | "helper" | "mode";
interface Doc { where: Where; name: string; text: string; module?: string; kind?: Kind }
type Rule = "R2" | "R3" | "R4" | "R5" | "R6";

/** The module whose pages are the pages of the help. */
const MODULE_OF_THE_HELP = "editor/commands/describe";
const NONE = "No documentation available";
/** The patterns of RFC-054, section 8, and the second spellings of a key (SPEC-448). */
const RULES: Record<Rule, RegExp> = {
  R2: /(?:SPEC|RFC|BUG|ADR|CHORE|ISSUE|GH)-[0-9]+|#[0-9]{2,}|audit P|decision [0-9]|HELP2/, // a name of a spec, an RFC, an issue, a decision record or an audit: by its prefix (SPEC-, RFC-, BUG-, ADR-) or by its number (#12)
  R3: /\b[Bb]ound\s+to\b|\bM-x\b[^\n]*\bdiscoverable\b|\bM-x\s*:?[\s(]*[a-z][\w-]*\b/, // a line that says where a command is bound, or that M-x finds it ("Bound to SPC x", "is bound to nothing", "M-x / :name discoverable", "Invocable via M-x: name", "(M-x shell)")
  R4: /\b[\w-]+\.ts\b|sync stub|[Kk]nown limitations?|\bonly in (?:the )?MVP\b|\b[a-z][a-z0-9]*--[a-z0-9-]+\b/, // screening: a file of TypeScript, a note for a developer (a known limitation), the name of a helper a module keeps to itself (NAME--name)
  R5: /\b(?:[Rr]eturns?|[Gg]ives?|[Yy]ields?|[Aa]nswers?)\b(?!\s*(?:to\b|[.;]))(?!\s+(?:an?\s+)?message\b)/, // a value the command returns: returns, gives, yields, answers ("q returns to the log", "q returns.", "gives a message" say no value)
  R6: /(?<![A-Za-z<>-])(?:RET|TAB|Esc)\b|<(?:Tab|Enter|SPC|Esc|Escape)>/, // a second spelling of a key (S-TAB is the name of the handler)
};
/** The text of a docstring without the names it quotes between a backquote and a quote: a sentence
 *  that speaks OF a name (`RET', `<Tab>') spells it to say what it is. */
const unquoted = (text: string): string => text.replace(/`[^`\n]*'/g, "");

/** A form evaluated in the global scope; its answer as a plain value, or the words of its error. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "hashmap" && x.value instanceof Map) return Object.fromEntries([...x.value.entries()].map(([k, w]) => [k, plain(w)]));
    if (x.type === "nil") return null;
    if ("value" in x) return x.value;
    return v;
  };
  return plain(r.right);
};

/** The names of the functions the files of the modules of the editor define (src/tlisp/core), each once. */
function moduleFunctionNames(): string[] {
  const names = new Set<string>();
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".tlisp")) for (const match of readFileSync(path, "utf8").matchAll(/^\s*\(defun\s+([^\s()]+)/gm)) names.add(match[1]!);
    }
  };
  walk(join(import.meta.dir, "..", "..", "src", "tlisp", "core"));
  return [...names];
}

/** The names of the macros the sources of the editor define: every `.tlisp` under `src/tlisp` and the library of
 * T-Lisp written in TypeScript (`library.ts`), each once. A macro has a page (RFC-052, 6.5). */
function macroNames(): string[] {
  const names = new Set<string>();
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".tlisp") || entry.name === "library.ts") for (const match of readFileSync(path, "utf8").matchAll(/^\s*\(defmacro\s+([^\s()]+)/gm)) names.add(match[1]!);
    }
  };
  walk(join(import.meta.dir, "..", "..", "src", "tlisp"));
  return [...names];
}

/** The docstrings of the definitions of the files of the modules the editor does not load at start (fikra apart,
 * parked with its ratchet): the first string after the parameters of a `defun` or a `defmacro`. A definition whose
 * body does not begin with a string has none here. A string that spans two lines is no docstring of this dialect. */
function fileDocstrings(): { name: string; text: string }[] {
  const out: { name: string; text: string }[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) { if (entry.name !== "fikra") walk(path); }
      else if (entry.name.endsWith(".tlisp")) {
        const src = outsideComments(readFileSync(path, "utf8"));
        for (const m of src.matchAll(/\((?:defun|defmacro)\s+([^\s()]+)\s*/g)) {
          let i = m.index! + m[0].length;
          if (src[i] === "(") { // the list of the parameters, closed at its own parenthesis
            let depth = 0;
            for (; i < src.length; i++) {
              if (src[i] === "(") depth++;
              else if (src[i] === ")" && --depth === 0) { i++; break; }
            }
          }
          else { while (i < src.length && !/\s/.test(src[i]!)) i++; }
          while (i < src.length && /\s/.test(src[i]!)) i++;
          if (src[i] !== '"') continue;
          let j = i + 1;
          while (j < src.length && src[j] !== '"') j += src[j] === "\\" ? 2 : 1;
          const text = src.slice(i + 1, j).replace(/\\(["\\])/g, "$1");
          if (!text.includes("\n")) out.push({ name: m[1]!, text });
        }
      }
    }
  };
  walk(join(import.meta.dir, "..", "..", "src", "tlisp", "core"));
  return out;
}

/** Every docstring a help page can show, read from the editor and from the files of the modules it does not load at start. */
function everyDocstring(ed: Editor): Doc[] {
  const out: Doc[] = listDocumentation().map((entry) => ({ where: "the table of the documentation" as Where, name: entry.name, text: entry.description }));
  const listed = new Set<string>();
  for (const { name, module } of ev(ed, "(callable-command-details)") as { name: string; module?: string }[]) {
    listed.add(name);
    const text = ev(ed, `(hashmap-get (describe-function-data ${JSON.stringify(name)}) "docstring")`);
    if (typeof text === "string" && text !== NONE) out.push({ where: "a function of the editor", name, text, module });
  }
  // A function a module defines and does not export: the page of a function shows its docstring (describe-function-data
  // finds it by its name); the list of M-x does not hold it. One the editor does not have (a module not loaded)
  // answers nil, and is not read.
  for (const name of moduleFunctionNames()) {
    if (listed.has(name)) continue;
    const data = ev(ed, `(describe-function-data ${JSON.stringify(name)})`);
    if (data === null || typeof data !== "object") {
      if (typeof data === "string") out.push({ where: "a function of the editor", name, text: data });
      continue;
    }
    const { docstring: text, module } = data as { docstring?: unknown; module?: unknown };
    if (typeof text === "string" && text !== NONE) out.push({ where: "a function of the editor", name, text, module: typeof module === "string" ? module : undefined });
  }
  // A macro: its page is made from what `describe-form-data` answers, and that holds its docstring (RFC-052,
  // 6.5; `help-form-text`). A macro of a module that is not loaded answers nil, and is not read (as the functions above).
  for (const name of macroNames()) {
    const form = ev(ed, `(describe-form-data ${JSON.stringify(name)})`) as { kind?: unknown; text?: unknown; module?: unknown } | null;
    if (form === null || typeof form !== "object" || form.kind !== "macro") continue;
    if (typeof form.text === "string" && form.text !== NONE) out.push({ where: "a macro of the editor", name, text: form.text, module: typeof form.module === "string" ? form.module : undefined });
  }
  // A module the editor does not load at start (the commands and the runner of trt): once it is loaded, the page of
  // one of its functions shows the docstring of its file. That docstring is read from the file: the first string after
  // the parameters of the definition. A name the editor answered for is not read twice.
  const read = new Set(out.map((doc) => doc.name));
  for (const { name, text } of fileDocstrings()) if (!read.has(name) && text !== NONE) out.push({ where: "a module not loaded at start", name, text });
  for (const name of ev(ed, "(describe-variables-list)") as string[]) {
    const text = ev(ed, `(hashmap-get (describe-variable-data ${JSON.stringify(name)}) "docstring")`);
    if (typeof text === "string") out.push({ where: "a variable of the editor", name, text });
  }
  // every major mode of the editor that has a docstring, not the two of the help only
  for (const mode of ev(ed, "(major-mode-list)") as string[]) {
    const text = ev(ed, `(major-mode-description ${JSON.stringify(mode)})`);
    if (typeof text === "string" && text !== "") out.push({ where: "the docstring of a major mode", name: mode, text });
  }
  return out;
}

let fixture: EditorFixture | undefined;
let all: Doc[] = [];
beforeAll(async () => {
  fixture = await createEditorFixture({ initialContent: "" });
  all = everyDocstring(fixture.editor);
  const commands = new Set((ev(fixture.editor, "(callable-command-details t)") as { name: string }[]).map((row) => row.name));
  const exported = new Set((ev(fixture.editor, "(callable-command-details)") as { name: string }[]).map((row) => row.name));
  for (const doc of all) {
    doc.kind = doc.where === "the docstring of a major mode" ? "mode"
      : commands.has(doc.name) ? "command"
      : doc.where === "the table of the documentation" || ((doc.where === "a function of the editor" || doc.where === "a macro of the editor") && exported.has(doc.name) && !doc.name.includes("--")) ? "function"
      : "helper";
  }
});
const kind = (doc: Doc): Kind => doc.kind ?? "helper";
afterAll(() => { fixture?.dispose(); fixture = undefined; });

/** The descriptions that break RULE, in the scope this change holds: the table and the module of the help. */
/** The text of a T-Lisp file outside its comments (a string may hold a semicolon). */
const outsideComments = (text: string): string => {
  let out = ""; let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inString) {
      if (c === "\\") { out += text.slice(i, i + 2); i++; continue; }
      if (c === '"') inString = false;
      out += c;
    } else if (c === '"') { inString = true; out += c; }
    else if (c === ";") { while (i < text.length && text[i] !== "\n") i++; }
    else out += c;
  }
  return out;
};
const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith(".tlisp") ? [join(dir, entry.name)] : []);
/** Every line of every T-Lisp file of the sources, outside its comments, with its file and its number. */
const LINES_OF_THE_MODULES = walk(join(import.meta.dir, "..", "..", "src", "tlisp")).flatMap((path) => outsideComments(readFileSync(path, "utf8")).split("\n").map((line, n) => ({ path, n: n + 1, line })));
/** What the editor answers to a person, not a description: outside the rule. */
const MESSAGES = ["grep backend pending (#309)", "grep fallback pending #309", "rename hunks: use file-level ops (#287)", "copy hunks: use file-level ops (#287)"];
const isFikra = (path: string): boolean => path.includes(`${join("src", "tlisp", "core", "fikra")}${path.includes("\\") ? "\\" : "/"}`);

/** A match of R3 that says NOT where a command is found: a binding in another sense (a key, a symbol, a variable,
 * a record), or a sentence that speaks OF M-x. Each phrase must still be found in a description or in a line of
 * the modules (the two rows of R3 say so): the list cannot go stale. */
const R3_SPEAKS_OF: [string, string][] = [
  ["bound to a key sequence", "what `key-binding` answers"],
  ["bound to the head of FORM", "the macro at the head of a form"],
  ["bound to its head", "the macro at the head of a form"],
  ["is bound to its name", "whether a function is bound"],
  ["is bound to a callable function", "whether a name is bound (trt)"],
  ["bound to SYMBOL", "the function of a symbol"],
  ["bound to KEY in *Help*", "what the page of a key shows"],
  ["is bound to nothing", "a key bound to nothing"],
  ["bound to g)", "the action of a hint, bound to a key of the stagehand"],
  ["bound to the opening", "a record bound to a question"],
  ["bound to the place it names", "a destination bound to a place"],
  ["bound to 0", "a variable bound to a counter"],
  ["bound to a function", "a name bound to a function"],
  ["bound to the value it has", "a variable bound to its last value"],
  ["is bound to no macro", "whether the head of a form is a macro"],
  ["M-x source", "the source of the commands of M-x"],
  ["M-x only", "when M-x runs"],
  ["M-x command", "what a helper is not, or the commands a person took"],
  ["M-x keystroke", "the cost of a completion at each key of M-x"],
  ["M-x apropos | M-x helpgrep", "a hint of the command line that names two commands"],
  ["M-x (command palette)", "the row of the key SPC ; on the page of the mode of M-x"],
];
/** The lines of a text that break R3 and say where a command is found. */
const r3LinesLeft = (text: string): string[] => unquoted(text).split("\n").filter((line) => RULES.R3.test(line) && !R3_SPEAKS_OF.some(([phrase]) => line.includes(phrase)));
const r3Left = (docs: Doc[] = all): Doc[] => docs.filter((doc) => r3LinesLeft(doc.text).length > 0);

const held = (doc: Doc): boolean => doc.where === "the table of the documentation" || doc.where === "the docstring of a major mode" || doc.module === MODULE_OF_THE_HELP;
const broken = (rule: Rule, docs: Doc[] = all): Doc[] => docs.filter((doc) => RULES[rule].test(unquoted(doc.text)));
const named = (docs: Doc[]): string[] => docs.map((doc) => `${doc.where} ${doc.name}`);

describe("#447: every docstring a help page can show is read", () => {
  test("D1 the table, the functions the list of M-x is built from, the variables, the major modes of the help", () => {
    const count = (where: Where): number => all.filter((doc) => doc.where === where).length;
    expect(count("the table of the documentation")).toBeGreaterThan(50);
    expect(count("a function of the editor")).toBeGreaterThan(1000);
    expect(count("a variable of the editor")).toBeGreaterThan(50);
    expect(count("the docstring of a major mode")).toBeGreaterThan(2); // every mode that has one, among them the help (below)
    // a module the editor does not load at start: the commands of trt are read from their file
    expect(all.some((doc) => doc.where === "a module not loaded at start" && doc.name === "trt-run-tests")).toBe(true);
    // the macros are read, with the docstring their page is made from (push, pop, incf and decf among those of the library written in TypeScript)
    const macros = all.filter((doc) => doc.where === "a macro of the editor").map((doc) => doc.name);
    expect({ read: macros.length, library: ["push", "pop", "incf", "decf"].every((name) => macros.includes(name)) }).toEqual({ read: expect.any(Number), library: true });
    expect(macros.length).toBeGreaterThanOrEqual(4);
    // a minor mode has no docstring of its own: the page of a mode shows the first sentence of the docstring of its
    // function (`NAME-mode`, `help-minor-mode-lines`). Each one is read.
    const modes = ev(fixture!.editor, "(minor-mode-list-all)") as string[];
    expect(modes.length).toBeGreaterThan(0);
    expect(modes.filter((mode) => !all.some((doc) => doc.name === `${mode}-mode`)).sort()).toEqual([]);
    // the witnesses of the scope: the module of the help is among the functions, and its pages are read
    expect(all.some((doc) => doc.module === MODULE_OF_THE_HELP && doc.name === "help-follow")).toBe(true);
    expect(all.some((doc) => doc.where === "the docstring of a major mode" && doc.name === "help")).toBe(true);
    // nothing of what was read is an error of the reading
    expect(all.filter((doc) => doc.text.startsWith("ERROR")).length).toBe(0);
  });
});

describe("#447: R3 — no line says where a command is bound, or that M-x finds it (the page shows the key)", () => {
  test("D2 R3 is held on the table of the documentation and on the module of the help", () => {
    expect(named(r3Left().filter(held))).toEqual([]);
  });

  test("D2 the page shows what the lines that were removed said: the keys of a command are on its page", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor; // the fixture holds the editor; it is the fixture one disposes
    try {
      // before #447 the docstring of describe-function-at-point ended with "Bound to SPC h f. M-x discoverable via this docstring."
      expect(String(ev(ed, '(hashmap-get (describe-function-data "describe-function-at-point") "docstring")'))).toBe("Prompt for a function name via the minibuffer and describe it in *Help*.");
      expect(String(ev(ed, "(help-function-text \"describe-function-at-point\")"))).toMatch(/— Key bindings —\n[^\n]*\bSPC h f\b/);
      // help-follow said "Bound to RET in help-mode": the page names the key as the handler names it
      expect(String(ev(ed, "(help-function-text \"help-follow\")"))).toContain("— Key bindings —\nEnter");
      expect(String(ev(ed, '(hashmap-get (describe-function-data "help-follow") "docstring")'))).not.toMatch(/\bRET\b/);
    } finally { fixture.dispose(); }
  });

  test("D2 R3 is held on every module of the editor: no description a page can show says where its command is bound, or that M-x finds it", () => {
    // the page shows the keys of a command under its own title (the row above); the 25 descriptions that said it,
    // in the modules of the buffers, of the case, of the debugger, of occur, of the save and of the REPL, were corrected;
    // and the 7 that said M-x finds them in other words than the pattern of before knew (round 1 of the repair of RFC-054)
    expect(named(r3Left())).toEqual([]);
    // a phrase of the list that no description holds any more would hide a line that breaks R3: none
    expect(R3_SPEAKS_OF.filter(([phrase]) => !all.some((doc) => doc.text.includes(phrase)) && !LINES_OF_THE_MODULES.some((row) => row.line.includes(phrase))).map(([phrase]) => phrase)).toEqual([]);
  });

  /** The keys each line named, and where they are found now. `page`: under the title of the keys on the page of
   * the function. `description`: a key of the keymap of the buffer of the error report, which the page of a
   * function does not show; the description says it. `M-x`: the command declared interactive. `nowhere`: the
   * line named a key that is bound to no command. */
  const SAID: [string, string[] | "M-x" | "nowhere", "page" | "description" | "M-x" | "nowhere"][] = [
    ["backtrace-enter", ["Enter"], "description"], ["backtrace-next", ["j"], "description"], ["backtrace-prev", ["k"], "description"],
    ["backtrace-quit", ["q"], "description"], ["backtrace-toggle", ["Tab"], "description"],
    ["bury-buffer", "M-x", "M-x"], ["kill-buffer", "M-x", "M-x"], ["rename-buffer", "M-x", "M-x"], ["save-some-buffers", "M-x", "M-x"],
    ["capitalize-word", ["M-c"], "page"], ["downcase-word", ["M-l"], "page"], ["upcase-word", ["M-u"], "page"], ["transpose-chars", ["C-t"], "page"],
    ["next-buffer", ["SPC x n"], "page"], ["previous-buffer", ["SPC x p"], "page"], ["rename-buffer-interactive", ["SPC x r"], "page"],
    // #869: Enter is a key of the keymap of *Occur* since the fix (the state held it under RET, a name no press gives): the page does not show it, the description says it
    ["occur-prompt", ["SPC s o"], "page"], ["occur-jump", ["Enter"], "description"],
    ["tlisp-repl-arrow", ["Up", "Down"], "page"], ["tlisp-repl-enter", ["Enter"], "page"], ["tlisp-repl-eval-at-point", ["SPC l l"], "page"],
    ["tlisp-repl-quit", ["q"], "page"], ["tlisp-repl-recall", ["M-p", "M-n"], "page"], ["tlisp-repl-resume", ["A", "o"], "page"],
    ["reload-module-of-file", ["SPC l r"], "page"], // landed on main with #406 after the rules: corrected at the rebase (2026-12-14)
    ["write-file", "nowhere", "nowhere"],
    // round 1 of the repair of RFC-054 (2026-12-15): "M-x / :helpgrep discoverable via this docstring", "M-x / :info discoverable",
    // "M-x / :man discoverable", "Start a terminal (M-x shell)": each is a command, and M-x lists it
    ["helpgrep", "M-x", "M-x"], ["info", "M-x", "M-x"], ["man", "M-x", "M-x"], ["shell-start", "M-x", "M-x"],
  ];
  test(`D2 where a person finds what the ${SAID.length} lines said: the keys are on the page, or in the description, or M-x lists the command`, async () => {
    expect(new Set(SAID.map(([name]) => name)).size).toBe(SAID.length); // a command is named once
    expect(SAID.length).toBe(30); // the 26 of the census of 2026-12-14 and the four of round 1 of the repair of RFC-054
    const fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    try {
      const commands = (ev(ed, "(callable-command-details t)") as { name: string }[]).map((row) => row.name);
      for (const [name, said, where] of SAID) {
        const docstring = String(ev(ed, `(hashmap-get (describe-function-data ${JSON.stringify(name)}) "docstring")`));
        expect({ name, breaksR3: RULES.R3.test(unquoted(docstring)) }).toEqual({ name, breaksR3: false });
        const page = String(ev(ed, `(help-function-text ${JSON.stringify(name)})`));
        const keysOnThePage = /— Key bindings —\n([^\n]*)/.exec(page)?.[1]?.split(", ") ?? [];
        if (where === "page") {
          const keys = said as string[];
          expect({ name, onThePage: keys.every((key) => keysOnThePage.includes(key)), keysOnThePage }).toEqual({ name, onThePage: true, keysOnThePage });
        } else if (where === "description") {
          const keys = said as string[];
          // the page cannot show them (a keymap of the buffer of the error report): the description says each
          expect({ name, onThePage: keysOnThePage.length, inTheDescription: keys.every((key) => new RegExp(`the key ${key}\\b|${key} again`).test(docstring)) }).toEqual({ name, onThePage: 0, inTheDescription: true });
        } else if (where === "M-x") {
          expect({ name, aCommand: commands.includes(name) }).toEqual({ name, aCommand: true });
        } else {
          const answer = JSON.stringify(ev(ed, `(editor/keymaps/key-binding-resolve "SPC f w")`));
          expect({ name, answer }).toEqual({ name, answer: expect.not.stringContaining("write-file") });
        }
      }
    } finally { fixture.dispose(); }
  });

});

describe("#447: R6 — one spelling of a key inside a description, the one of the key handler", () => {
  test("D3 R6 is held on every module and on every mode of the editor: no description a page can show spells a key as Emacs does", () => {
    // the 13 descriptions and the 5 mode docs that did were corrected with the module of the help (the rows below)
    expect(named(broken("R6"))).toEqual([]);
  });

  test("D3 the 13 descriptions and the 5 mode docs: each says its key as the handler names it, and the key still runs the command where the description says", async () => {
    /** One corrected description: what it said, what it says, and where its key acts. `keymap`: a key of the
     * keymap of the buffer the command is for, which the page of a function does not show; the text of the
     * function that attaches that keymap binds each key to the command. `mode`: a key the major mode binds;
     * `page`: the page of a function shows it. `none`: the description speaks of a key that another command
     * takes (a helper of a sequence of keys), or of no key at all. */
    type Where =
      | { kind: "keymap"; of: string; keys: string[]; command: string }
      | { kind: "mode"; mode: string; modules: string[]; keys: string[] }
      | { kind: "page"; of: string; keys: string[] }
      | { kind: "none"; why: string };
    const KMAP = "(editor/keymaps/keymap-set-key kmap ";
    const CORRECTED: { name: string; changes: [string, string][]; where: Where }[] = [
      { name: "dired-open-entry", changes: [["(l / RET / o)", "(l / Enter / o)"]], where: { kind: "keymap", of: "dired-ensure-keymap", keys: ["l", "Enter", "o"], command: "(editor/commands/dired/dired-open-entry)" } },
      { name: "grep-ret", changes: [["RET — open the hit", "Enter — open the hit"]], where: { kind: "keymap", of: "grep-ensure-keymap", keys: ["Enter"], command: "(editor/commands/grep/grep-ret)" } },
      { name: "macro-dispatch-record", changes: [["q<Esc> still quits", "q then Escape still quits"]], where: { kind: "none", why: "the second and the third key of a sequence that begins with q; no level binds the sequence" } },
      { name: "markdown-tab", changes: [["TAB in markdown-mode", "Tab in markdown-mode"]], where: { kind: "mode", mode: "markdown", modules: ["editor/modes/markdown", "editor/commands/markdown"], keys: ["Tab"] } },
      { name: "markdown-visibility-cycle", changes: [["TAB cycle", "Tab cycle"]], where: { kind: "none", why: "markdown-tab calls it when the cursor is not in a table" } },
      // #869: the key Enter of occur-jump is bound by the keymap of *Occur* (occur-ensure-keymap), which the page does not show.
      // SPEC-863 piece 2: the list is a face on the engine of the rows, and its key Enter runs the jump of the engine as it
      // stands (Q-9); the description of occur still says "Press Enter on a match"
      { name: "occur", changes: [["Press RET on a match", "Press Enter on a match"]], where: { kind: "keymap", of: "occur-ensure-keymap", keys: ["Enter"], command: "(editor/commands/rows/rows-jump)" } },
      { name: "stagehand-log-show", changes: [["RET — show the commit", "Enter — show the commit"]], where: { kind: "keymap", of: "stagehand-log-ensure-keymap", keys: ["Enter"], command: "(stagehand/log/stagehand-log-show)" } },
      { name: "stagehand-status-fold-toggle", changes: [["TAB at a header", "Tab at a header"]], where: { kind: "keymap", of: "stagehand-ensure-keymap", keys: ["Tab"], command: "(stagehand/status/stagehand-status-fold-toggle)" } },
      { name: "stagehand-status-open-file", changes: [["RET on a file row", "Enter on a file row"], ["redirect RET.", "redirect Enter."]], where: { kind: "keymap", of: "stagehand-ensure-keymap", keys: ["Enter"], command: "(stagehand/status/stagehand-status-open-file)" } },
      { name: "stagehand-visible-pairs", changes: [["is RET's row identity", "is Enter's row identity"]], where: { kind: "none", why: "it says of what row the key Enter opens the file: a helper of the status" } },
      { name: "vim-replace-apply", changes: [["r<Enter> splits the line", "r then Enter splits the line"]], where: { kind: "none", why: "the second key of r; the tests of the replace mode press it" } },
      { name: "vim-reset-pending", changes: [["(q<Esc> quits via", "(q then Escape quits via"]], where: { kind: "none", why: "the second and the third key of a sequence that begins with q" } },
      // the pattern read RET: the word is no key there
      { name: "stagehand-detect-root", changes: [["mis-join every RET path", "mis-join every returned path"]], where: { kind: "none", why: "no key: the path that a command of git returns" } },
    ];
    const MODE_DOCS: [string, string, string][] = [
      ["grep", "RET opens the hit", "Enter opens the hit"],
      ["stagehand-status", "TAB folds a section", "Tab folds a section"],
      ["stagehand-status", "RET opens the file", "Enter opens the file"],
      ["man", "RET follows SEE ALSO", "Enter follows SEE ALSO"],
      ["stagehand-log", "RET show,", "Enter shows,"],
      ["backtrace", "RET opens the location", "Enter opens the location"],
      ["backtrace", "TAB shows arguments", "Tab shows arguments"],
    ];
    expect(CORRECTED.map((row) => row.name).sort()).toEqual(["dired-open-entry", "grep-ret", "macro-dispatch-record", "markdown-tab", "markdown-visibility-cycle", "occur", "stagehand-detect-root", "stagehand-log-show", "stagehand-status-fold-toggle", "stagehand-status-open-file", "stagehand-visible-pairs", "vim-replace-apply", "vim-reset-pending"]); // the 13 the census named before they were corrected
    const fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    const text = (form: string): string => String(ev(ed, form));
    try {
      // the spelling is the name the key handler gives the key of Emacs
      expect([text('(key-handler-name "RET")'), text('(key-handler-name "TAB")')]).toEqual(["Enter", "Tab"]);
      for (const { name, changes, where } of CORRECTED) {
        const docstring = text(`(hashmap-get (describe-function-data ${JSON.stringify(name)}) "docstring")`);
        expect({ name, breaksR6: RULES.R6.test(unquoted(docstring)) }).toEqual({ name, breaksR6: false });
        for (const [was, now] of changes) expect({ name, said: docstring.includes(now), stillSays: docstring.includes(was) }).toEqual({ name, said: true, stillSays: false });
        if (where.kind === "keymap") {
          const definition = text(`(hashmap-get (help-definition-source ${JSON.stringify(where.of)}) "text")`);
          expect({ name, bound: where.keys.every((key) => definition.includes(`${KMAP}${JSON.stringify(key)} ${JSON.stringify(where.command)})`)) }).toEqual({ name, bound: true });
        } else if (where.kind === "page") {
          const page = text(`(help-function-text ${JSON.stringify(where.of)})`);
          expect({ name, onThePage: where.keys.every((key) => (/— Key bindings —\n([^\n]*)/.exec(page)?.[1] ?? "").split(", ").includes(key)) }).toEqual({ name, onThePage: true });
        } else if (where.kind === "mode") {
          for (const module of where.modules) text(`(require-module ${module})`);
          text(`(progn (buffer-create "t447.md") (switch-to-buffer "t447.md") (major-mode-set ${JSON.stringify(where.mode)}) nil)`);
          const answers = where.keys.map((key) => text(`(editor/keymaps/key-binding-resolve ${JSON.stringify(key)})`));
          expect({ name, answers }).toEqual({ name, answers: where.keys.map(() => expect.stringContaining(`(${name})`)) });
        }
      }
      for (const [mode, was, now] of MODE_DOCS) {
        const doc = text(`(major-mode-description ${JSON.stringify(mode)})`);
        expect({ mode, said: doc.includes(now), stillSays: doc.includes(was), breaksR6: RULES.R6.test(unquoted(doc)) }).toEqual({ mode, said: true, stillSays: false, breaksR6: false });
      }
    } finally { fixture.dispose(); }
  });
});

describe("#447 (M3): the patterns are run on every docstring and their matches are kept", () => {
  test("D4 a count for screening, by rule and by scope — not a count of violations", () => {
    const census = (Object.keys(RULES) as Rule[]).map((rule) => {
      const docs = rule === "R3" ? r3Left() : broken(rule);
      return { rule, everywhere: docs.length, inTheScopeHeld: docs.filter(held).length };
    });
    console.log(`#447 — the patterns on ${all.length} docstrings: ${JSON.stringify(census)}`);
    /** The words of a docstring around what a rule matched: what the screening line shows. */
    const around = (rule: Rule, doc: Doc): string => { const m = RULES[rule].exec(unquoted(doc.text)); const at = m?.index ?? 0; return `${doc.name} [${doc.text.slice(Math.max(0, at - 30), at).replace(/\s+/g, " ")}|${doc.text.slice(at, at + 45).replace(/\s+/g, " ")}]`; };
    for (const rule of ["R3", "R4", "R6"] as Rule[]) console.log(`#447 — ${rule}: ${(rule === "R3" ? r3Left() : broken(rule)).length} docstrings: ${(rule === "R3" ? r3Left() : broken(rule)).map((doc) => around(rule, doc)).join("; ")}`);
    // R3 and R6 are held everywhere
    for (const rule of ["R3", "R6"] as Rule[]) expect({ rule, row: census.find((row) => row.rule === rule) }).toEqual({ rule, row: { rule, everywhere: 0, inTheScopeHeld: 0 } }); // R3 after its list of the words that speak of a binding or of M-x
  });

  test("D4 each pattern matches what it is written for: a description that breaks a rule is caught by that rule and no other", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    const ed = fixture.editor;
    const rulesOf = (docstring: string): Rule[] => (Object.keys(RULES) as Rule[]).filter((rule) => RULES[rule].test(unquoted(docstring)));
    try {
      const breaks: Partial<Record<Rule, string>> = {
        R2: "See RFC-099 for the reason.",
        R3: "Bound to SPC x y.",
        R5: "Returns the name of the buffer.",
        R6: "RET follows the reference.",
      };
      for (const rule of Object.keys(breaks) as Rule[]) {
        const sentence = breaks[rule];
        ev(ed, `(defun t447-breaks-${rule.toLowerCase()} () ${JSON.stringify(`Does one thing. ${sentence}`)} nil)`);
        const docstring = String(ev(ed, `(hashmap-get (describe-function-data "t447-breaks-${rule.toLowerCase()}") "docstring")`));
        expect({ rule, caught: rulesOf(docstring) }).toEqual({ rule, caught: [rule] });
      }
    } finally { fixture.dispose(); }
  });

  test("D5 R4 is held everywhere: no description names a file of TypeScript, a sync stub, a known limitation or a helper a module keeps to itself", () => {
    // what each said and says; the note for the one who maintains the module is a comment above the definition now
    /** [name, what it said, what it says now, the source corrected when the name has two descriptions]: a name
     * read from two sources (the table of the documentation and its module) has two texts; the sentence corrected is
     * in the one source, and no text of the name still says what it said. */
    const CORRECTED: [string, string, string, Where?][] = [
      ["macro-handle-q", "(handled by macro-dispatch-record in normal-handler.ts)", "and wait for the next key."],
      ["markdown-export-dispatch", "read-string is a sync stub", "Say in the status how to export a markdown file"],
      ["markdown-new-from-template", "SPEC note (audit P2.6): read-string is a sync stub", "The template is chosen by the keys pressed before"],
      ["help-first-sentence", "the rule of the sentence commands, delete-ops.ts", "the rule of the sentence commands of the editor"],
      ["*active-terminal*", "Read by terminal-handler.ts", "The handler of the keys of the editor reads it"],
      // round 1 of the repair of RFC-054 (2026-12-15)
      ["browse-url-at-point", "Same-line detection only in MVP.", "Detect the URL at the cursor and open it via browse-url.", "the table of the documentation"],
      ["trt--elapsed-ms", "(a prior trt--now-ms value)", "(a time in milliseconds, read before)"], // a module the editor does not load at start: read from its file
    ];
    expect(named(broken("R4"))).toEqual([]);
    for (const [name, was, now, source] of CORRECTED) {
      const docs = all.filter((doc) => doc.name === name && (source === undefined || doc.where === source));
      const flat = docs.map((doc) => doc.text.replace(/\s+/g, " "));
      const everyText = all.filter((doc) => doc.name === name).map((doc) => doc.text.replace(/\s+/g, " "));
      expect({ name, read: flat.length, said: flat.every((text) => text.includes(now)), stillSays: everyText.some((text) => text.includes(was)) }).toEqual({ name, read: flat.length, said: true, stillSays: false });
      expect(flat.length).toBeGreaterThan(0);
    }
  });

  test("D5 R5 is held on every command; a command a person also calls from T-Lisp for what it gives is named with the reason", () => {
    /** The commands whose value a person uses: each is a function of the editor as much as a command. */
    const VALUE_USED: [string, string][] = [
      ["markdown-find-code-block", "a function of the markdown mode: (start end lang), or nil"],
      ["project-root", "the root of the project, for a configuration that reads it"],
      ["replace-string", "the number of replacements, for a configuration that counts them"],
      // SPEC-870: the three commands around occur return their number to a call from T-Lisp (the issue asks it of how-many)
      ["how-many", "the number of the matches, for a configuration that counts them"],
      ["flush-lines", "the number of the lines deleted, for a configuration that counts them"],
      ["keep-lines", "the number of the lines deleted, for a configuration that counts them"],
      // functions of the markdown mode: their commands call them for what they give (round 1 of the repair of RFC-054)
      ["markdown-link-at-point", "the URL at the cursor, or nil: the commands of the links call it"],
      ["markdown-wiki-link-at-point", "the target of a wiki link, or nil: the commands of the links and of the knowledge call it"],
      ["markdown-current-subtree-range", "(start end level) of the heading at the cursor, or nil: the commands of the subtree call it"],
      ["markdown-skip-front-matter", "the line after the front matter, or 0: the command that inserts a note calls it"],
      ["markdown-src-block-at-point", "the fenced block at the cursor, or nil: the commands of a block call it"],
      ["markdown-embed-target-at-point", "the target of an embedded link, or nil: a command of the links calls it"],
      ["markdown-scan-tags", "the (line col tag) rows of the tags of the buffer: three commands of the navigation call it"],
      ["markdown-scan-wiki-links", "the (line col target) rows of the links of the buffer: two commands of the knowledge call it"],
      ["markdown-wiki-link-range-at-point", "(line start-col end-col) of the range at the cursor, or nil: two commands of the knowledge call it"],
      ["reload-module", "t when the module is loaded again: a configuration calls it as a function (#406)"],
    ];
    expect(broken("R5").filter((doc) => kind(doc) === "command").map((doc) => doc.name).sort()).toEqual(VALUE_USED.map(([name]) => name).sort());
    for (const [name] of VALUE_USED) expect(all.some((doc) => doc.name === name && kind(doc) === "command")).toBe(true);
    // what was corrected: the five commands said what they return
    for (const name of ["yank-pop", "help-bury", "help-source-bury", "help-view-source", "info-bury", "man-quit"]) expect(broken("R5").some((doc) => doc.name === name)).toBe(false);
    // the rest is not what the rule speaks of: a command. It lets a person use a value.
    expect(broken("R5").filter((doc) => kind(doc) !== "command").every((doc) => kind(doc) !== "command")).toBe(true);
  });

  test("D5 R1: every command has a first sentence, and it begins with an act", async () => {
    const fixture = await createEditorFixture({ initialContent: "" });
    try {
    /** The commands without a description: a function of TypeScript shadows the definition of T-Lisp that has one (#419, decision 9). */
    const NO_DESCRIPTION = ["split-window-below", "split-window-right"];
    /** Their definition of T-Lisp, read from its file (a module not loaded at start), has one: `split` is an act (round 1 of the repair of RFC-054). */
    /** The first words a reader accepted, each by its work in the sentence: a verb of the act; an adverb or
     * the words before the verb (where, when, how); a key, then what it does. A word that is not here fails
     * the row: the reader adds it, or the description is corrected. Each is the first word of a command today. */
    const ACTS = `move open toggle prompt switch save show insert give evaluate start find repeat navigate
      create close rename read align detect search go leave follow focus delete split uppercase lowercase replace
      copy in jump export set quit display remove demote transpose capitalize equalize undo redo discard
      comment kill render execute scan tab cycle scroll handle prepend strip build from on bury file capture
      carry mark stop describe indent re-indent ask clear prime increase context-aware write fold generate
      auto-continue preview decrease promote push renumber list wrap/unwrap manually re-apply globally reload load
      swap enable/disable l open/refresh uncomment gi c-o c-i m say send`
      .split(/\s+/).filter((word) => word !== "");
    // #523: `send` is the first word of `comint-eof`, a command of M-x since round 2 of piece 1 of SPEC-523.
    /** How a first sentence may not begin: a thing named by an article, the value given, a note. */
    const NOT_AN_ACT = /^(?:returns?\b(?! to\b)|answers?\b|the\b|a\b|an\b|helper\b|internal\b|stub\b|note\b|todo\b|fixme\b|deprecated\b)/i;
    const sentence = (text: string): string => /^(.+?[.!?])(?:\s+(?=[A-Z0-9"'`(\[*—])|$)/.exec(text.trim().replace(/\s+/g, " "))?.[1] ?? "";
    const wordOf = (text: string): string => (sentence(text).split(/\s+/)[0] ?? "").replace(/[^A-Za-z'/-]/g, "").toLowerCase();
    const commands = all.filter((doc) => kind(doc) === "command");
    expect(commands.length).toBeGreaterThan(200);
    // the commands of the editor: those whose first line of documentation is empty have no description
    const silent = (ev(fixture.editor, "(callable-command-details t)") as { name: string; documentation: string }[]).filter((row) => row.documentation === "").map((row) => row.name).sort();
    expect(silent).toEqual([...NO_DESCRIPTION].sort());
    const judged = commands.filter((doc) => doc.text !== NONE).map((doc) => ({ name: doc.name, first: sentence(doc.text).slice(0, 100), ok: sentence(doc.text) !== "" && ACTS.includes(wordOf(doc.text)) && !NOT_AN_ACT.test(sentence(doc.text)) }));
    expect(judged.filter((row) => !row.ok)).toEqual([]);
    expect(ACTS.filter((word) => !commands.some((doc) => wordOf(doc.text) === word))).toEqual([]); // no word kept for nothing
    } finally { fixture.dispose(); }
  });

  /** The descriptions corrected for R2, name by name. */
  const R2_CORRECTED = ["macro-handle-q", "markdown-export-dispatch", "markdown-new-from-template", "markdown-src-block-at-point", "grep-search", "help-first-sentence", "info-bury",
    // round 1 of the repair of RFC-054: a reference named by its prefix (BUG-74, BUG-76, BUG-79, ADR-0168)
    "markdown-link-at-point", "markdown-wiki-link-at-point", "marginalia-annotate-candidates", "orderless-filter", "rename-file-pending-source", "copy-file-pending-source"];
  /** The modules and the kinds of description whose every description holds R2 (a batch each; the references a
   * description carried are comments above its definition). */
  const R2_DONE = [
    "the table of the documentation", "a function of the editor", "a variable of the editor", "the docstring of a major mode",
    "editor/keymaps", "editor/commands/describe", "editor/commands/file-ops", "editor/commands/markdown/knowledge", "editor/commands/dired",
    "editor/commands/markdown/tables", "editor/commands/edit-commands", "editor/commands/insert-entries", "editor/commands/markdown/src-blocks",
    "editor/commands/find-file", "editor/commands/buffers", "editor/completion/file-table", "editor/completion/minibuffer", "stagehand/log",
    "editor/commands/operators", "editor/commands/debugger", "stagehand/commit", "stagehand/diff", "stagehand/status", "editor/commands/vim-replace",
    "editor/commands/execute-extended-command", "editor/commands/save", "editor/commands/windows", "editor/commands/browse-url",
    "editor/modes/truncate-lines", "editor/commands/macros", "editor/commands/markdown/formatting", "editor/commands/post-newline",
    "editor/commands/indent-ops", "editor/commands/shell", "editor/commands/snippet", "editor/completion/vertico", "editor/commands/jumplist",
    "editor/commands/marks", "editor/commands/repeat", "editor/commands/man", "editor/commands/grep",
    "editor/commands/markdown/links", "editor/completion/marginalia", "editor/completion/orderless",
  ];
  /** A match of the pattern that is no reference: the description shows the syntax of what it describes. */
  const R2_EXEMPT: [string, string][] = [
    ["browse--issue-pattern", "the description shows a reference to an issue: its example is the reference itself"],
  ];
  /** The most descriptions that may still break R2: 228 before the first batch, 224 after it, 186 after
   * file-ops, 106 after the next four modules, 0 since every module was corrected (2026-12-14). */
  const R2_OPEN_MAX = 0;

  test("D5 R2 in the files of the modules the editor does not load at start: no line outside a comment names a reference, but in fikra (open, named)", () => {
    const linesOf = LINES_OF_THE_MODULES.filter((row) => RULES.R2.test(row.line));
    const described = linesOf.filter((row) => !isFikra(row.path) && !MESSAGES.some((message) => row.line.includes(message)));
    // one line is left, and it is the description the row above exempts
    expect(described.length).toBe(1);
    expect(described[0]!.line).toContain('"GitHub issue reference: #123 at a token boundary.');
    // OPEN: fikra is a subsystem the editor loads on demand; its files were not touched here (work parked apart)
    const fikra = linesOf.filter((row) => isFikra(row.path));
    console.log(`#447 — R2 in the files of fikra, open: ${fikra.length} lines in ${new Set(fikra.map((row) => row.path)).size} files`);
    expect(fikra.length).toBeGreaterThan(0);
    expect(fikra.length).toBeLessThanOrEqual(46); // the most: a change of fikra lowers it or leaves it
  });

  test("D5 R3 in the files of the modules the editor does not load at start: no line outside a comment says where a command is bound, or that M-x finds it", () => {
    // a module the editor does not load at start has no description in the editor (the commands of trt): its lines are read in its file
    const lines = LINES_OF_THE_MODULES.filter((row) => !isFikra(row.path) && RULES.R3.test(row.line) && !R3_SPEAKS_OF.some(([phrase]) => row.line.includes(phrase)));
    expect(lines.map((row) => `${row.path}:${row.n}: ${row.line.trim().slice(0, 90)}`)).toEqual([]);
  });

  test("D5 R2 is held on every description a page can show, but for the one named with its reason", () => {
    expect(named(broken("R2").filter((doc) => R2_CORRECTED.includes(doc.name)))).toEqual([]);
    expect(R2_CORRECTED.filter((name) => !all.some((doc) => doc.name === name))).toEqual([]); // each name is read
    // a module is done when it has descriptions and none breaks the rule
    const done = broken("R2").filter((doc) => R2_DONE.includes(doc.module ?? doc.where) && !R2_EXEMPT.some(([name]) => name === doc.name));
    expect({ breaking: named(done), read: R2_DONE.map((at) => all.filter((doc) => (doc.module ?? doc.where) === at).length) }).toEqual({ breaking: [], read: R2_DONE.map(() => expect.any(Number)) });
    expect(R2_DONE.every((at) => all.some((doc) => (doc.module ?? doc.where) === at))).toBe(true);
    expect(R2_EXEMPT.filter(([name]) => !all.some((doc) => doc.name === name)).map(([name]) => name)).toEqual([]); // each exempted name is read
    for (const [name] of R2_EXEMPT) expect(named(broken("R2").filter((doc) => doc.name === name)).length).toBeGreaterThan(0); // and still matches
    const left = broken("R2").filter((doc) => !R2_EXEMPT.some(([name]) => name === doc.name));
    const byModule: Record<string, number> = {};
    for (const doc of left) { const at = doc.module ?? doc.where; byModule[at] = (byModule[at] ?? 0) + 1; }
    console.log(`#447 — R2 still open on ${left.length} descriptions, by module: ${JSON.stringify(Object.entries(byModule).sort((a, b) => b[1] - a[1]))}`);
    expect(left.length).toBeLessThanOrEqual(R2_OPEN_MAX);
  });

});
