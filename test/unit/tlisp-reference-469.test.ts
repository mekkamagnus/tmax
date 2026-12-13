/**
 * @file tlisp-reference-469.test.ts
 * @description #469: the T-Lisp reference (`docs/tmax/tlisp.texinfo`) is complete and true to the code.
 *
 * WHAT THE ROWS PIN, and what each leaves to the grader. The reference says of itself that it
 * documents the complete editor API. These rows read the `.texinfo` and the `.info` beside it, and
 * are written so that the smallest false statement of the manual makes them fail:
 * - Row 1: every name `(apropos "")` gives in the standalone has ONE entry of its kind (Function, or
 *   Macro for a macro). On main b24657ee 38 had none (the list B of #469).
 * - Row 2: the piece is those 38 names and no others: the digest of the sorted names is the digest
 *   of the names the standalone had no entry for on main (`GRADE/469/population.ts` makes it from the
 *   manual of main; the test cannot read main).
 * - Row 3: where each name works is what its entry says, and what is said of the editor is read:
 *   the four "standalone only" are bound in the standalone and not in the editor; `apropos` is
 *   another function in the editor (its call without argument opens the prompt of the minibuffer,
 *   where the standalone answers an error) and its entry says so in one pinned sentence; no other
 *   entry speaks of the editor (the sections say that both bind the names). For each of the other
 *   33, both bind a function, and EVERY line of its examples gives in a fresh editor what it gives in
 *   a fresh standalone, except the first checked line of the three names that read the history of the
 *   interpreter, which is nil in a fresh standalone and is what the editor has recorded in a fresh
 *   editor: there only a call that gives a value is asked. The behaviour is compared, not the text of
 *   the implementation. An entry that says of the editor something in other words than "standalone
 *   only", "binds another" and the word "editor" is read by the grader (M-6), not by the row.
 * - Row 4: the line of an entry agrees with the code. Where the function value carries its
 *   parameters (two names), they are compared whole and in order. A line that ends with `...` (a
 *   rest argument) is one of exactly two (`concat`, `error`) and is held by a checked call with no
 *   argument and one with two or more. Otherwise the entry holds ONE form, `(let ((str "hello")
 *   (index 1)) (string-char-at str index))` or the same under `async-let`, whose argument names are
 *   those of the line in the order of the line: that call must give what the entry says (a value,
 *   except for the three names that need a promise), it must be an error without its last
 *   argument, and with one literal argument more it must be an error or give the same answer; the
 *   name must be called in each of the three. For a line without arguments the form is the bare
 *   call. What stands after that: the roles of the arguments can be exchanged in the line AND the
 *   example together, and a name can be invented in both; the grader reads the roles against the
 *   code (M-2).
 * - Row 5: EVERY example gives what the entry says, in every block of examples. A line is
 *   `(form)  ; => TEXT`: TEXT is what `valueToString` writes for the value (the printer of the REPL
 *   and of `tlisp -e`), or `error "MESSAGE"` for an ERROR whose message is MESSAGE (a value that
 *   prints the same is a failure). A form without `; =>` is evaluated for what it sets up and must
 *   not fail. Texinfo is undone once, the form is read with its escapes kept, and the escapes of the
 *   expectation are read once. A checked line that gives a value must CALL the name of the entry
 *   (observed: its binding is wrapped and every call is counted); a checked line that asks for an
 *   error must call the name or hold a call of it (the count of arguments of a function written in
 *   T-Lisp is checked before the function runs). A line that is neither a form nor a comment fails.
 * - Row 6: `tlisp.info` names each function once.
 *
 * The prose of an entry that no example measures is read against the code by the grader (M-7 of the
 * spec), not by a row.
 *
 * THE PIECES. The issue is landed in pieces by family (`docs/specs/SPEC-469-tlisp-reference-complete.md`).
 * The first piece is the whole of list B. A later piece adds its names to `PIECES`; the last closes
 * list A with a row over every name of the code.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { createEditorFixture } from "../helpers/editor-fixture.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispFunction, TLispValue } from "../../src/tlisp/types.ts";
import { valueToString } from "../../src/tlisp/values.ts";

const ROOT = join(import.meta.dir, "../..");
const SOURCE = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
const INFO = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");

/** The names the editor does not bind: their entries say "standalone only". */
const STANDALONE_ONLY = ["doc", "format--aesthetic", "format--decimal", "loaded-modules"];
/** The name the editor binds to ANOTHER function: its entry says so in one sentence. */
const ANOTHER_IN_THE_EDITOR = ["apropos"];
/** That sentence, as the entry holds it (the spaces of its lines are joined before the comparison). */
const APROPOS_SENTENCE = "In the standalone this is a function; the editor binds another @code{apropos}, a command of no argument that asks for a pattern in the minibuffer.";
/** The lines of the entries that end with `...`: a rest argument. */
const REST_ARGUMENTS = ["concat", "error"];
/** The names whose named call can only give an error in the standalone: no promise can be made to reach them. */
const ERROR_ONLY_WITNESS = ["promise-value", "promise-then", "promise-resolved-p"];
/** The names that read the history of the interpreter: its state at the first checked line is the editor's own in an editor. */
const READS_THE_HISTORY = ["tlisp-last-error", "tlisp-last-error-json", "tlisp-backtrace"];

/** Piece 1: the functions of the standalone that had no entry on main b24657ee, in the order of the issue. */
const PIECE_1 = [
  "<=", ">=", "apropos", "char-code", "char-toggle-case", "concat", "debugger-frame-id", "debugger-last-report", "debugger-revision-text", "doc",
  "equal", "error", "format--aesthetic", "format--decimal", "hex-decode", "hex-encode", "keymap-mutable-set!", "loaded-modules", "make-promise",
  "marginalia-annotate-builtin-candidates", "minibuffer-exact-index-bulk", "orderless-filter-candidates", "promise-resolved-p", "promise-then",
  "promise-value", "stable-sort", "string-char-at", "string-display-width", "string-printable-p", "string-repeat", "string-toggle-case",
  "tlisp-backtrace", "tlisp-last-error", "tlisp-last-error-json", "trace", "trace-list", "untrace", "vertico-rows-bulk",
];
/** The sha256 of the sorted names of the piece joined by a newline: the names the standalone had no entry for on main b24657ee, as `GRADE/469/population.ts` reads them from the manual of main. */
const PIECE_1_ON_MAIN = "8e1740a037215b41ea529394580b8e480287ad859a535ed61e59a97e25fca409";

// ---------------------------------------------------------------- the manual

/** One entry of the reference: its line and its block up to `@end deffn`. */
interface Entry { kind: string; name: string; arguments: string[]; block: string; exampleBlocks: string[][]; exampleLines: string[] }

/** Every entry `@deffn` of the source, in the order of the file. */
function entriesOf(source: string): Entry[] {
  const lines = source.split("\n");
  const out: Entry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i]!.match(/^@deffn (Function|Macro|Special Form) ([a-zA-Z0-9!?*<>=+\/-]+)(.*)$/);
    if (!match) continue;
    let end = i + 1;
    while (end < lines.length && !lines[end]!.startsWith("@end deffn")) end++;
    const exampleBlocks: string[][] = [];
    let open: string[] | null = null;
    for (const line of lines.slice(i, end + 1)) {
      const trimmed = line.trim();
      if (trimmed === "@example" || trimmed.startsWith("@example ")) open = [];
      else if (trimmed === "@end example") { if (open) exampleBlocks.push(open); open = null; }
      else if (open) open.push(line);
    }
    const written = match[3]!.trim();
    out.push({
      kind: match[1]!, name: match[2]!,
      arguments: written === "" ? [] : written.split(/\s+/),
      block: lines.slice(i, end + 1).join("\n"),
      exampleBlocks,
      exampleLines: exampleBlocks.flat(),
    });
  }
  return out;
}
const ENTRIES = entriesOf(SOURCE);
const entryNamed = (name: string): Entry[] => ENTRIES.filter((entry) => entry.name === name);

// ---------------------------------------------------------------- a line of an example

/** What one line of an example asks: a form evaluated for its setup, or a form with what it must give. */
type Parsed = { form: string; checked: false } | { form: string; checked: true; error: boolean; text: string } | { malformed: string };
type Checked = Extract<Parsed, { checked: true }>;

/** What texinfo writes for a brace and for an at sign, undone once. */
const texinfo = (text: string): string => text.replace(/@([{}@])/g, "$1");
/** The two escapes of the manual in an expected text, read once: `\n` is a newline and `\"` a quote. */
const manualEscapes = (text: string): string => text.replace(/\\(["n])/g, (_m, c: string) => (c === "n" ? "\n" : '"'));

/**
 * Where the first form of TEXT ends, by the reader's rules: a string ends at a quote that is not
 * escaped and a list at its parenthesis; a semicolon outside a string begins a comment, so a form
 * that is not closed before it does not close on the line. What follows the form cannot move its end.
 */
function endOfForm(text: string): number {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inString) { if (c === "\\") i++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === ";") return -1;
    else if (c === "(") depth++;
    else if (c === ")") { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

/** Read one line between `@example` and `@end example`: null for a line that is blank or a comment. */
function parseExampleLine(line: string): Parsed | null {
  const text = texinfo(line).trim();
  if (text === "" || text.startsWith(";;")) return null;
  if (!text.startsWith("(")) return { malformed: "a line of an example that is not a form" };
  const end = endOfForm(text);
  if (end < 0) return { malformed: "a form that does not close on its line, or a comment inside it" };
  const form = text.slice(0, end);
  const rest = text.slice(end).trim();
  if (rest === "") return { form, checked: false };
  if (rest.startsWith("; => ")) {
    const expected = manualEscapes(rest.slice(5));
    const message = expected.match(/^error "(.*)"$/s);
    if (expected.startsWith("error")) return message ? { form, checked: true, error: true, text: message[1]! } : { malformed: `an error is asked for without its message between quotes: ${expected}` };
    if (expected.startsWith('"') && !expected.endsWith('"')) return { malformed: `a string is asked for without its closing quote: ${expected}` };
    return { form, checked: true, error: false, text: expected };
  }
  if (rest.startsWith(";")) return { form, checked: false };
  return { malformed: `what follows the form is neither nothing, a comment nor '; => ': ${rest}` };
}
const isParsed = (parsed: Parsed | null): parsed is Parsed => parsed !== null;
const isChecked = (parsed: Parsed): parsed is Checked => "checked" in parsed && parsed.checked === true;

// ---------------------------------------------------------------- a form read as data

type Node = string | Node[];
const isList = (node: Node | undefined): node is Node[] => Array.isArray(node);

/**
 * Read one closed form into a nested array: an atom is its text, a string its text between its
 * quotes, a quoted form the list `(quote form)`. A semicolon ends what is read.
 */
function readNode(text: string): Node {
  let at = 0;
  const read = (): Node => {
    while (at < text.length && /\s/.test(text[at]!)) at++;
    if (at >= text.length || text[at] === ")" || text[at] === ";") return "";
    if (text[at] === "'") { at++; return ["quote", read()]; }
    if (text[at] === "(") {
      at++;
      const items: Node[] = [];
      while (at < text.length && text[at] !== ")" && text[at] !== ";") items.push(read());
      at++;
      return items;
    }
    if (text[at] === '"') {
      const start = at++;
      while (at < text.length && text[at] !== '"') at += text[at] === "\\" ? 2 : 1;
      at++;
      return text.slice(start, at);
    }
    const start = at;
    while (at < text.length && !/[\s()";]/.test(text[at]!)) at++;
    return text.slice(start, at);
  };
  return read();
}
const printNode = (node: Node | undefined): string => (isList(node) ? (node[0] === "quote" ? `'${printNode(node[1])}` : `(${node.map(printNode).join(" ")})`) : node ?? "");
const escaped = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isSymbol = (node: Node | undefined): node is string => typeof node === "string" && /^[a-z][a-zA-Z0-9!?*<>=+\/-]*$/.test(node);

/** The first list in NODE that is evaluated and whose head is NAME, with the lists that hold it, the innermost first. Quoted data is not evaluated: it is not searched. */
function callOf(node: Node | undefined, name: string, holders: Node[][] = []): { call: Node[]; holders: Node[][] } | null {
  if (!isList(node) || node[0] === "quote") return null;
  if (node[0] === name) return { call: node, holders };
  for (const item of node) {
    const found = callOf(item, name, [node, ...holders]);
    if (found) return found;
  }
  return null;
}
/** The number of arguments of the first call of NAME a form holds, by its text. */
const argumentsOfFirstCall = (form: string, name: string): number | undefined => { const found = callOf(readNode(form), name); return found ? found.call.length - 1 : undefined; };
const sameNodes = (a: Node | undefined, b: Node | undefined): boolean => isList(a) && isList(b) ? a.length === b.length && a.every((item, k) => sameNodes(item, b[k])) : a === b;

/** The one form an entry holds for the line of its arguments: `(let ((p v) ...) (name p ...))`, or the bare `(name)`. */
interface Witness { parsed: Checked; async: boolean; values: string[] }
function witnessOf(entry: Entry, checked: Checked[]): Witness | undefined {
  const name = entry.name;
  if (entry.arguments.length === 0) {
    const bare = checked.find(({ form }) => sameNodes(readNode(form), [name]));
    return bare ? { parsed: bare, async: false, values: [] } : undefined;
  }
  for (const parsed of checked) {
    const top = readNode(parsed.form);
    if (!isList(top) || (top[0] !== "let" && top[0] !== "async-let") || top.length !== 3) continue;
    const bindings = top[1];
    const call = top[2];
    if (!isList(bindings) || !isList(call) || call[0] !== name || !sameNodes(call.slice(1), entry.arguments)) continue;
    const pairs = bindings.map((binding) => (isList(binding) && binding.length === 2 && isSymbol(binding[0]) ? binding : null));
    if (pairs.some((pair) => pair === null)) continue;
    const words = (pairs as Node[][]).map(([word]) => word as string);
    if (new Set(words).size !== words.length || !sameNodes(words, entry.arguments)) continue;
    return { parsed, async: top[0] === "async-let", values: (pairs as Node[][]).map(([, value]) => printNode(value)) };
  }
  return undefined;
}

// ---------------------------------------------------------------- the interpreters

interface Interpreter {
  globalEnv: { lookup(name: string): TLispValue | undefined; define(name: string, value: TLispValue): void };
  execute(source: string): unknown;
  executeAsync?(source: string): Promise<unknown>;
}
type Outcome = { isLeft: boolean; text: string };

/** A fresh interpreter of the standalone profile, as the rows read it. */
const standalone = (): Interpreter => createStandaloneInterpreter({ allowShell: false }) as unknown as Interpreter;

/** A fresh editor with its core loaded, as the editor binds the names; `dispose` is called by the row. */
async function freshEditor(): Promise<{ interpreter: Interpreter; dispose(): Promise<void> }> {
  const fixture = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
  return { interpreter: fixture.editor.getInterpreter() as unknown as Interpreter, dispose: async () => { await fixture.dispose(); } };
}

/** Evaluate a form where it runs: under the evaluator that awaits when it holds an `async-let` that is evaluated, else as the REPL runs it. */
async function evaluate(interpreter: Interpreter, form: string): Promise<Outcome> {
  const result = (callOf(readNode(form), "async-let") ? await interpreter.executeAsync!(form) : interpreter.execute(form)) as { _tag: string; right?: TLispValue; left?: { message: string } };
  return result._tag === "Right" ? { isLeft: false, text: valueToString(result.right!) } : { isLeft: true, text: result.left!.message };
}

/** Put a counting wrapper on the binding of NAME: from now on every call of the name is counted and goes on to the function. */
function observe(interpreter: Interpreter, name: string): () => number {
  const original = interpreter.globalEnv.lookup(name) as TLispFunction;
  if (original?.type !== "function") throw new Error(`${name} is not bound to a function`);
  let calls = 0;
  const wrapped = {
    ...original,
    value: (args: TLispValue[]) => { calls++; return original.value(args); },
    // a function written in T-Lisp is run through its body, not through `value`
    ...(original.bodyEval ? { bodyEval: (args: TLispValue[]) => { calls++; return original.bodyEval!(args); } } : {}),
    ...(original.asyncValue ? { asyncValue: async (args: TLispValue[], context: unknown) => { calls++; return (original.asyncValue as (a: TLispValue[], c: unknown) => unknown)(args, context); } } : {}),
  } as TLispFunction;
  interpreter.globalEnv.define(name, wrapped as TLispValue);
  return () => calls;
}

interface LineRun { line: string; checked: boolean; invoked: boolean; failures: string[]; outcome?: Outcome }

/** Run the lines of the examples of an entry, in order, in the one interpreter given: the examples are compared with what the code gives. */
async function runEntry(interpreter: Interpreter, entry: Entry): Promise<LineRun[]> {
  const calls = observe(interpreter, entry.name);
  const runs: LineRun[] = [];
  for (const raw of entry.exampleLines) {
    const parsed = parseExampleLine(raw);
    if (!parsed) continue;
    if ("malformed" in parsed) { runs.push({ line: raw.trim(), checked: false, invoked: false, failures: [parsed.malformed] }); continue; }
    const before = calls();
    const outcome = await evaluate(interpreter, parsed.form);
    const invoked = calls() > before;
    const failures: string[] = [];
    if (parsed.checked) {
      const wrong = parsed.error ? (!outcome.isLeft || outcome.text !== parsed.text) : (outcome.isLeft || outcome.text !== parsed.text);
      if (wrong) failures.push(`the code gives ${outcome.isLeft ? `the error ${JSON.stringify(outcome.text)}` : JSON.stringify(outcome.text)}`);
      // a line that gives a value calls the name; a line that asks for an error calls it or holds a call of it
      if (!invoked && (!parsed.error || !callOf(readNode(parsed.form), entry.name))) failures.push("the name of the entry is not called");
    } else if (outcome.isLeft) failures.push(`a form of the example fails: ${JSON.stringify(outcome.text)}`);
    runs.push({ line: raw.trim(), checked: parsed.checked, invoked, failures, outcome });
  }
  return runs;
}
const firstCheckedOf = (runs: LineRun[]): number => runs.findIndex((run) => run.checked);
const countOfEditor = (block: string): number => (block.match(/\beditor\b/gi) ?? []).length;
const oneLine = (block: string): string => block.replace(/\s+/g, " ");

// ---------------------------------------------------------------- the rows

describe("#469 — the T-Lisp reference: piece 1, the functions of the standalone", () => {
  test("every function the standalone names has one entry", () => {
    const interpreter = standalone();
    const result = interpreter.execute('(apropos "")') as { _tag: "Left" } | { _tag: "Right"; right: { value: { value: string }[] } };
    if (result._tag === "Left") throw new Error("(apropos \"\") failed in the standalone profile");
    const names = result.right.value.map(({ value: name }) => ({ name, kind: interpreter.globalEnv.lookup(name)?.type === "macro" ? "Macro" : "Function" }));
    const wrong = names.filter(({ name, kind }) => entryNamed(name).length !== 1 || entryNamed(name)[0]!.kind !== kind);
    expect(wrong.map(({ name }) => name), "names of `(apropos \"\")` without exactly one entry of their kind").toEqual([]);
    expect(names.length, "the names the standalone binds on this head").toBe(164);
  });

  test("the piece is the 38 functions of the standalone that had no entry on main", () => {
    const interpreter = standalone();
    const names = new Set(((interpreter.execute('(apropos "")') as { right: { value: { value: string }[] } }).right.value.map(({ value }) => value)));
    expect(PIECE_1.filter((name) => !names.has(name)), "a name of the piece that the standalone does not bind").toEqual([]);
    expect(new Set(PIECE_1).size, "a name written twice in the piece").toBe(PIECE_1.length);
    // the identity of the piece, not only its size: another name of the standalone in the place of one of the 38 fails
    expect({ names: PIECE_1.length, digest: createHash("sha256").update([...PIECE_1].sort().join("\n")).digest("hex") }, "the names of the piece against those of main b24657ee").toEqual({ names: 38, digest: PIECE_1_ON_MAIN });
    expect(new Set(STANDALONE_ONLY).size, "the names whose entries say standalone only").toBe(4);
    expect(ANOTHER_IN_THE_EDITOR, "the name the editor binds to another function").toEqual(["apropos"]);
    expect([...STANDALONE_ONLY, ...ANOTHER_IN_THE_EDITOR, ...REST_ARGUMENTS, ...ERROR_ONLY_WITNESS, ...READS_THE_HISTORY].filter((name) => !PIECE_1.includes(name)), "a list of the piece that names a name outside it").toEqual([]);
    expect(PIECE_1.filter((name) => entryNamed(name)[0]?.arguments.some((word) => word.endsWith("..."))), "the names whose line ends with ...").toEqual(REST_ARGUMENTS);
    for (const name of REST_ARGUMENTS) expect(entryNamed(name)[0]?.arguments, `${name}: the words of its line`).toEqual(["args..."]);
  });

  test("where each name works is what its entry says", async () => {
    const failures: string[] = [];
    const alone = standalone();
    const isFunction = (interpreter: Interpreter, name: string): boolean => interpreter.globalEnv.lookup(name)?.type === "function";
    const first = await freshEditor();
    try {
      for (const name of STANDALONE_ONLY) {
        const entry = entryNamed(name)[0];
        if (!isFunction(alone, name)) failures.push(`${name}: the standalone does not bind it to a function`);
        if (first.interpreter.globalEnv.lookup(name) !== undefined) failures.push(`${name}: its entry says "standalone only" and the editor binds it`);
        if (!entry?.block.includes("standalone only")) failures.push(`${name}: the entry does not say "standalone only"`);
      }
      const apropos = entryNamed("apropos")[0];
      const said = apropos ? oneLine(apropos.block) : "";
      if (!said.includes(APROPOS_SENTENCE)) failures.push("apropos: the entry does not hold the sentence that says the editor binds another apropos");
      if (apropos?.block.includes("standalone only")) failures.push('apropos: the entry says "standalone only", and the editor binds another apropos');
      if (countOfEditor(apropos?.block ?? "") !== countOfEditor(APROPOS_SENTENCE)) failures.push("apropos: the entry speaks of the editor in more than that sentence");
      if (!isFunction(alone, "apropos")) failures.push("apropos: the standalone does not bind it to a function");
      if (isFunction(first.interpreter, "apropos")) failures.push("apropos: the global environment of the editor holds a function under that name");
      const inTheStandalone = await evaluate(alone, "(apropos)");
      if (!inTheStandalone.isLeft || inTheStandalone.text !== "apropos requires exactly 1 string argument") failures.push(`apropos: in the standalone a call without argument gives ${JSON.stringify(inTheStandalone.text)}`);
      const inTheEditor = await first.interpreter.executeAsync!("(apropos)") as { _tag: string; right?: TLispValue };
      if (inTheEditor._tag !== "Right" || !valueToString(inTheEditor.right!).includes('"prompt" "Apropos (regex): "')) failures.push("apropos: in the editor a call without argument does not open the prompt of the minibuffer");
    } finally {
      await first.dispose();
    }
    const shared = PIECE_1.filter((name) => !STANDALONE_ONLY.includes(name) && !ANOTHER_IN_THE_EDITOR.includes(name));
    expect(shared.length, "the names the standalone and the editor bind alike").toBe(33);
    for (const name of shared) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      // where the name works is said by the sections: the entry itself does not speak of the editor, under no wording
      if (countOfEditor(entry.block) !== 0 || entry.block.includes("standalone only")) failures.push(`${name}: the entry speaks of where the name works, and the standalone and the editor bind it alike`);
      // the behaviour is compared, not the text of the implementation: every line of the examples, in order, after the same
      // lines before it, in a fresh standalone and in a fresh editor
      const here = await runEntry(standalone(), entry);
      const editor = await freshEditor();
      let there: LineRun[] = [];
      try { if (!isFunction(editor.interpreter, name)) failures.push(`${name}: the editor does not bind it to a function`); there = await runEntry(editor.interpreter, entry); } finally { await editor.dispose(); }
      const untouched = READS_THE_HISTORY.includes(name) ? firstCheckedOf(here) : -1;
      here.forEach((mine, at) => {
        const its = there[at];
        if (!mine.checked || !its?.checked) { if (mine.failures.length || its?.failures.length) failures.push(`${name}: ${mine.line}  ; a line of the example fails to set up (${mine.failures.join("; ")} ${its?.failures.join("; ")})`); return; }
        if (!mine.invoked || !its.invoked) failures.push(`${name}: ${mine.line}  ; the name is not called (${mine.invoked ? "it is in the standalone" : "not in the standalone"}; ${its.invoked ? "it is in the editor" : "not in the editor"})`);
        if (at === untouched) {
          // the state of the interpreter at its first checked line is the editor's own: only a call that gives a value is asked there
          if (its.failures.length !== 0 && its.outcome?.isLeft) failures.push(`${name}: ${mine.line}  ; in the editor the call gives an error: ${JSON.stringify(its.outcome?.text)}`);
          return;
        }
        if (mine.failures.length || its.failures.length) { failures.push(`${name}: ${mine.line}  ; ${[...mine.failures, ...its.failures].join("; ")}`); return; }
        if (mine.outcome?.isLeft !== its.outcome?.isLeft || mine.outcome?.text !== its.outcome?.text) failures.push(`${name}: ${mine.line}  ; gives ${JSON.stringify(mine.outcome?.text)} in the standalone and ${JSON.stringify(its.outcome?.text)} in the editor`);
      });
      if (READS_THE_HISTORY.includes(name)) {
        const bare = here[untouched]?.line ?? "";
        if (!/^\(\S+\)\s*; => nil$/.test(texinfo(bare).trim())) failures.push(`${name}: the first checked line of an entry that reads the history is the bare call, which gives nil in a fresh standalone (${bare})`);
      }
    }
    expect(failures).toEqual([]);
  }, 240_000);

  test("the line of an entry agrees with the parameters of its function or with a call of its entry", async () => {
    const failures: string[] = [];
    // the function values that carry their parameters: their lines are compared whole, in order
    const withParameters = PIECE_1.filter((name) => (standalone().globalEnv.lookup(name) as { parameters?: string[] } | undefined)?.parameters !== undefined);
    expect(withParameters, "the names whose function value carries its parameters").toEqual(["format--aesthetic", "format--decimal"]);
    for (const name of withParameters) {
      expect({ name, written: entryNamed(name)[0]?.arguments ?? null }, `${name}: the line of the entry`).toEqual({ name, written: (standalone().globalEnv.lookup(name) as unknown as { parameters: string[] }).parameters });
    }
    for (const name of PIECE_1.filter((piece) => !withParameters.includes(piece))) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      const checked = entry.exampleLines.map(parseExampleLine).filter(isParsed).filter(isChecked);
      if (REST_ARGUMENTS.includes(name)) {
        // a rest argument: a checked line calls the name with no argument, and another with two or more, each giving what the entry says
        const probe = standalone();
        const counts = new Set((await runEntry(probe, entry)).filter((run) => run.checked && run.invoked && run.failures.length === 0).map((run) => argumentsOfFirstCall(texinfo(run.line).split(";")[0]!.trim(), name)));
        if (!counts.has(0) || ![...counts].some((count) => count !== undefined && count >= 2)) failures.push(`${name}: its line ends with ... and its checked lines call it with ${[...counts].join(", ") || "no"} argument(s)`);
        continue;
      }
      const count = entry.arguments.length;
      const witness = witnessOf(entry, checked);
      if (!witness) { failures.push(`${name}: no checked line is the one form of its line (${count === 0 ? `(${name})` : `(let ((${entry.arguments.map((word) => `(${word} ...)`).join(" ")})) (${name} ${entry.arguments.join(" ")}))`})`); continue; }
      const probe = standalone();
      const calls = observe(probe, name);
      // the call runs under the evaluator its example runs under
      const run = async (form: string): Promise<Outcome & { invoked: boolean }> => {
        const before = calls();
        const outcome = await (witness.async ? evaluate(probe, `(async-let ((probe-tlisp-469 1)) ${form})`) : evaluate(probe, form));
        return { ...outcome, invoked: calls() > before };
      };
      const call = `(${[name, ...witness.values].join(" ")})`;
      const original = await run(call);
      if (!original.invoked) failures.push(`${name}: the call ${call} does not reach the function`);
      if (original.isLeft !== witness.parsed.error || original.text !== witness.parsed.text) failures.push(`${name}: the call ${call} gives ${JSON.stringify(original.text)} and the entry says ${JSON.stringify(witness.parsed.text)}`);
      if (original.isLeft && !ERROR_ONLY_WITNESS.includes(name)) failures.push(`${name}: the call named as its line gives an error, so the line rests on nothing the standalone can run (${call})`);
      if (count > 0) {
        const fewer = await run(`(${[name, ...witness.values.slice(0, -1)].join(" ")})`);
        if (!fewer.invoked || !fewer.isLeft) failures.push(`${name}: without its last argument it gives ${JSON.stringify(fewer.text)} (${fewer.invoked ? "the function was called" : "the function was not reached"}), and its line names ${count} arguments`);
      }
      const more = await run(`${call.slice(0, -1)} 1)`);
      if (!more.invoked) failures.push(`${name}: with one argument more the function is not reached: ${JSON.stringify(more.text)}`);
      else if (!more.isLeft && (original.isLeft || more.text !== original.text)) failures.push(`${name}: with one argument more it gives ${JSON.stringify(more.text)}, neither an error nor what the call gives`);
    }
    expect(failures).toEqual([]);
  });

  test("every example gives what the entry says, and calls the name of the entry", async () => {
    const failures: string[] = [];
    for (const name of PIECE_1) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      // an entry has at least one block of examples, and each block has a checked line
      if (entry.exampleBlocks.length === 0 || entry.exampleBlocks.some((block) => !block.map(parseExampleLine).filter(isParsed).some(isChecked))) failures.push(`${name}: ${entry.exampleBlocks.length === 0 ? "no block of examples" : "a block of examples with no checked line"}`);
      const runs = await runEntry(standalone(), entry);
      for (const run of runs) failures.push(...run.failures.map((failure) => `${name}: ${run.line}  ; ${failure}`));
    }
    expect(failures).toEqual([]);
  });

  test("tlisp.info names each function of the piece once", () => {
    // an entry begins a line of the .info: ` -- Function: NAME`, then its arguments
    const lineOf = (name: string): RegExp => new RegExp(`^ -- Function: ${escaped(name)}( |$)`, "m");
    const counts = PIECE_1.map((name) => [name, INFO.split("\n").filter((line) => lineOf(name).test(line)).length] as const);
    expect(counts.filter(([, count]) => count !== 1)).toEqual([]);
  });
});
