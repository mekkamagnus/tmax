/**
 * @file tlisp-reference-469.test.ts
 * @description #469: the T-Lisp reference (`docs/tmax/tlisp.texinfo`) is complete and true to the code.
 *
 * WHAT THE ROWS PIN. The reference says of itself that it documents the complete editor API. These rows
 * read the `.texinfo` and the `.info` beside it. A row is written so that the smallest false statement
 * of the manual makes it fail:
 * - Row 1: every name `(apropos "")` gives in the standalone has ONE entry of its kind (Function, or
 *   Macro for a macro). On main b24657ee 38 had none (the list B of #469).
 * - Row 2: the piece is those 38 names: 38, each bound in the standalone, each written once.
 * - Row 3: where each name works is what its entry says, and an entry that speaks of the editor says
 *   what is true there. The four "standalone only" are bound in the standalone and not in the editor.
 *   `apropos` is another function in the editor (its call opens the prompt of the minibuffer, while
 *   the standalone answers an error) and its entry says so. For each of the other 33, both bind a
 *   function, the entry keeps nothing from the editor, and the last checked example of the entry
 *   gives in a fresh editor what it gives in a fresh standalone: the behaviour is compared, not the
 *   text of the implementation.
 * - Row 4: the line of an entry names the arguments the code takes. Two function values carry their
 *   parameters: their lines are compared whole. For every other name the entry holds a call whose
 *   arguments are named as its line names them (`(let ((str "hello") (index 1)) (string-char-at str
 *   index))`): the names must be those of the line, in its order; the call must give what the entry
 *   says; without its last argument it must be an error; with one argument more it must be an error
 *   or give the same answer. A line that ends with `...` (a rest argument) is held by examples of two
 *   different counts instead.
 * - Row 5: EVERY example gives what the entry says, and the name of the entry is CALLED there. A line
 *   of an example is `(form)  ; => TEXT`: the form is evaluated and its value must be what
 *   `valueToString` writes (the printer of the REPL and of `tlisp -e`); `; => error "MESSAGE"` asks
 *   for an ERROR whose message is MESSAGE (a value that prints the same is a failure). A form without
 *   `; =>` is evaluated for what it sets up and must not fail. The end of a form is read with the
 *   reader's rules (a string, a list), so `; =>` inside a string does not cut it. Whether the name is
 *   called is observed: its binding is wrapped for the entry and every call is counted. Each entry
 *   has at least one checked line that calls its own name.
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
/** The name the editor binds to ANOTHER function: its entry says so. */
const ANOTHER_IN_THE_EDITOR = ["apropos"];

/** Piece 1: the functions of the standalone that had no entry on main b24657ee, in the order of the issue. */
const PIECE_1 = [
  "<=", ">=", "apropos", "char-code", "char-toggle-case", "concat", "debugger-frame-id", "debugger-last-report", "debugger-revision-text", "doc",
  "equal", "error", "format--aesthetic", "format--decimal", "hex-decode", "hex-encode", "keymap-mutable-set!", "loaded-modules", "make-promise",
  "marginalia-annotate-builtin-candidates", "minibuffer-exact-index-bulk", "orderless-filter-candidates", "promise-resolved-p", "promise-then",
  "promise-value", "stable-sort", "string-char-at", "string-display-width", "string-printable-p", "string-repeat", "string-toggle-case",
  "tlisp-backtrace", "tlisp-last-error", "tlisp-last-error-json", "trace", "trace-list", "untrace", "vertico-rows-bulk",
];

// ---------------------------------------------------------------- the manual

/** One entry of the reference: its line and its block up to `@end deffn`. */
interface Entry { kind: string; name: string; arguments: string[]; block: string; exampleLines: string[] }

/** Every entry `@deffn` of the source, in the order of the file. */
function entriesOf(source: string): Entry[] {
  const lines = source.split("\n");
  const out: Entry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i]!.match(/^@deffn (Function|Macro|Special Form) ([a-zA-Z0-9!?*<>=+\/-]+)(.*)$/);
    if (!match) continue;
    let end = i + 1;
    while (end < lines.length && !lines[end]!.startsWith("@end deffn")) end++;
    const blockLines = lines.slice(i, end + 1);
    const exampleLines: string[] = [];
    let inExample = false;
    for (const line of blockLines) {
      const trimmed = line.trim();
      if (trimmed === "@example" || trimmed.startsWith("@example ")) inExample = true;
      else if (trimmed === "@end example") inExample = false;
      else if (inExample) exampleLines.push(line);
    }
    const written = match[3]!.trim();
    out.push({
      kind: match[1]!, name: match[2]!,
      arguments: written === "" ? [] : written.split(/\s+/),
      block: blockLines.join("\n"),
      exampleLines,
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

/** The text a line writes, as the interpreter reads it: a brace and an at sign as texinfo writes them, `\n` and `\"`, in one pass each. */
const decoded = (text: string): string => text.replace(/@([{}@])/g, "$1").replace(/\\(["n])/g, (_m, c: string) => (c === "n" ? "\n" : '"'));

/**
 * Where the first form of TEXT ends, by the reader's own rules: a string ends at a quote that is not
 * escaped and a list at its parenthesis. What follows the form cannot move that end.
 */
function endOfForm(text: string): number {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inString) { if (c === "\\") i++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === "(") depth++;
    else if (c === ")") { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}

/** Read one line between `@example` and `@end example`: null for a line that is blank or a comment. */
function parseExampleLine(line: string): Parsed | null {
  const text = decoded(line).trim();
  if (text === "" || text.startsWith(";;")) return null;
  if (!text.startsWith("(")) return { malformed: "a line of an example that is not a form" };
  const end = endOfForm(text);
  if (end < 0) return { malformed: "a form that does not close" };
  const form = text.slice(0, end);
  const rest = text.slice(end).trim();
  if (rest === "") return { form, checked: false };
  if (rest.startsWith("; => ")) {
    const expected = rest.slice(5);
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

/** Read one form into a nested array: an atom is its text, a string its text between its quotes. */
function readNode(text: string): Node {
  let at = 0;
  const read = (): Node => {
    while (at < text.length && /\s/.test(text[at]!)) at++;
    if (text[at] === "'") { at++; return ["quote", read()]; }
    if (text[at] === "(") {
      at++;
      const items: Node[] = [];
      while (at < text.length && text[at] !== ")") items.push(read());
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
const printNode = (node: Node): string => (isList(node) ? (node[0] === "quote" ? `'${printNode(node[1]!)}` : `(${node.map(printNode).join(" ")})`) : node);
const escaped = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isSymbol = (node: Node | undefined): node is string => typeof node === "string" && /^[a-z][a-zA-Z0-9!?*<>=+\/-]*$/.test(node);

/** The first list in NODE whose head is NAME, with the lists that hold it, the innermost first. */
function callOf(node: Node | undefined, name: string, holders: Node[][] = []): { call: Node[]; holders: Node[][] } | null {
  if (!isList(node)) return null;
  if (node[0] === name) return { call: node, holders };
  for (const item of node) {
    const found = callOf(item, name, [node, ...holders]);
    if (found) return found;
  }
  return null;
}
const insideAsyncLet = (holders: Node[][]): boolean => holders.some((holder) => holder[0] === "async-let");

/** What the `let` (or `async-let`) lists around a call bind: the name of a parameter and the form it is bound to. */
function bindingsAround(holders: Node[][]): Map<string, Node> {
  const bindings = new Map<string, Node>();
  for (const holder of holders) {
    if (holder[0] !== "let" && holder[0] !== "async-let") continue;
    const list = holder[1];
    if (!isList(list)) continue;
    for (const item of list) {
      if (!isList(item) || !isSymbol(item[0])) continue;
      bindings.set(item[0], item[1] ?? "");
    }
  }
  return bindings;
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

/** Evaluate a form where it runs: under the evaluator that awaits when it holds an `async-let`, else as the REPL runs it. */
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

/** Run the lines of the examples of an entry, in order, in the one interpreter given. */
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
      const wrong = parsed.error ? (!outcome.isLeft || outcome.text !== decoded(parsed.text)) : (outcome.isLeft || outcome.text !== decoded(parsed.text));
      if (wrong) failures.push(`the code gives ${outcome.isLeft ? `the error ${JSON.stringify(outcome.text)}` : JSON.stringify(outcome.text)}`);
    } else if (outcome.isLeft) failures.push(`a form of the example fails: ${JSON.stringify(outcome.text)}`);
    runs.push({ line: raw.trim(), checked: parsed.checked, invoked, failures, outcome });
  }
  return runs;
}
const lastChecked = (runs: LineRun[]): LineRun | undefined => runs.filter((run) => run.checked).pop();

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

  test("the piece is the 38 functions of the standalone that had no entry", () => {
    const interpreter = standalone();
    const names = new Set(((interpreter.execute('(apropos "")') as { right: { value: { value: string }[] } }).right.value.map(({ value }) => value)));
    expect(PIECE_1.filter((name) => !names.has(name)), "a name of the piece that the standalone does not bind").toEqual([]);
    expect(new Set(PIECE_1).size, "a name written twice in the piece").toBe(PIECE_1.length);
    expect(PIECE_1.length, "the piece is the list B of the issue").toBe(38);
    expect(STANDALONE_ONLY.length, "the names whose entries say standalone only").toBe(4);
    expect(ANOTHER_IN_THE_EDITOR, "the name the editor binds to another function").toEqual(["apropos"]);
    expect([...STANDALONE_ONLY, ...ANOTHER_IN_THE_EDITOR].filter((name) => !PIECE_1.includes(name)), "an exception that is not a name of the piece").toEqual([]);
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
      for (const words of ["another @code{apropos}", "no argument", "minibuffer"]) {
        if (!apropos?.block.includes(words)) failures.push(`apropos: the entry does not say "${words}"`);
      }
      if (apropos?.block.includes("standalone only")) failures.push('apropos: the entry says "standalone only", and the editor binds another apropos');
      if (!isFunction(alone, "apropos")) failures.push("apropos: the standalone does not bind it to a function");
      if (isFunction(first.interpreter, "apropos")) failures.push("apropos: the global environment of the editor holds a function under that name");
      const inTheStandalone = await evaluate(alone, "(apropos)");
      if (!inTheStandalone.isLeft || inTheStandalone.text !== "apropos requires exactly 1 string argument") failures.push(`apropos: in the standalone a call without argument gives ${JSON.stringify(inTheStandalone.text)}`);
      const inTheEditor = await first.interpreter.executeAsync!("(apropos)") as { _tag: string; right?: TLispValue };
      if (inTheEditor._tag !== "Right" || !valueToString(inTheEditor.right!).includes('"prompt" "Apropos (regex): "')) failures.push(`apropos: in the editor a call without argument does not open the prompt of the minibuffer`);
    } finally {
      await first.dispose();
    }
    const shared = PIECE_1.filter((name) => !STANDALONE_ONLY.includes(name) && !ANOTHER_IN_THE_EDITOR.includes(name));
    expect(shared.length, "the names the standalone and the editor bind alike").toBe(33);
    for (const name of shared) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      if (entry.block.includes("standalone only") || entry.block.includes("binds another")) failures.push(`${name}: the entry keeps the name from the editor, which binds it`);
      // the behaviour is compared, not the text of the implementation: the last checked example of the entry, after
      // the lines before it, in a fresh standalone and in a fresh editor
      const here = lastChecked(await runEntry(standalone(), entry));
      const editor = await freshEditor();
      let there: LineRun | undefined;
      try { if (!isFunction(editor.interpreter, name)) failures.push(`${name}: the editor does not bind it to a function`); there = lastChecked(await runEntry(editor.interpreter, entry)); } finally { await editor.dispose(); }
      if (here?.outcome?.isLeft !== there?.outcome?.isLeft || here?.outcome?.text !== there?.outcome?.text) failures.push(`${name}: its last example gives ${JSON.stringify(here?.outcome)} in the standalone and ${JSON.stringify(there?.outcome)} in the editor`);
    }
    expect(failures).toEqual([]);
  }, 240_000);

  test("the words after the name on the line of an entry are the arguments the code takes", async () => {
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
      const probe = standalone();
      const checked = entry.exampleLines.map(parseExampleLine).filter(isParsed).filter(isChecked);
      if (entry.arguments[entry.arguments.length - 1]?.endsWith("...")) {
        // a rest argument: the examples call the name with two counts of arguments at least
        const counts = new Set(checked.map(({ form }) => callOf(readNode(form), name)?.call.length));
        if (counts.has(undefined) || counts.size < 2) failures.push(`${name}: its line ends with ... and its examples call it with ${[...counts].join(", ") || "no"} argument(s)`);
        continue;
      }
      const count = entry.arguments.length;
      // the first checked line that calls the name with `count` arguments, each a symbol
      // the first checked line that calls the name with `count` arguments, each a symbol that a `let` around the call binds
      const namedCall = (form: string): { parsed: Checked; found: NonNullable<ReturnType<typeof callOf>>; values: Node[] } | undefined =>
        checked.map((parsed) => ({ parsed, found: callOf(readNode(parsed.form), name) })).flatMap(({ parsed, found }) => {
          if (!found || found.call.length !== count + 1 || !found.call.slice(1).every(isSymbol)) return [];
          const bindings = bindingsAround(found.holders);
          return found.call.slice(1).every((symbol) => bindings.has(symbol as string)) ? [{ parsed, found, values: found.call.slice(1).map((symbol) => bindings.get(symbol as string)!) }] : [];
        })[0];
      const named = namedCall(entry.name);
      if (!named) { failures.push(`${name}: no example calls it with ${count} argument(s), each a name its line names, bound by a let of the example (${entry.arguments.join(" ") || "none"})`); continue; }
      const { values } = named;
      // the names of the arguments of the call are those of the line, in the order of the line
      expect({ name, onTheLine: entry.arguments, inTheCall: named.found.call.slice(1) }, `${name}: the arguments of the call named as the line`).toEqual({ name, onTheLine: entry.arguments, inTheCall: entry.arguments });
      const call = `(${[name, ...values.map((node) => printNode(node!))].join(" ")})`;
      // the call runs under the evaluator its example runs under
      const run = (form: string): Promise<Outcome> => (insideAsyncLet(named.found!.holders) ? evaluate(probe, `(async-let ((probe-tlisp-469 1)) ${form})`) : evaluate(probe, form));
      const original = await run(call);
      if (original.isLeft !== named.parsed.error || original.text !== decoded(named.parsed.text)) failures.push(`${name}: the call ${call} gives ${JSON.stringify(original.text)} and the entry says ${JSON.stringify(named.parsed.text)}`);
      if (count > 0) {
        const fewer = await run(`(${[name, ...values.slice(0, -1).map((node) => printNode(node!))].join(" ")})`);
        if (!fewer.isLeft) failures.push(`${name}: without its last argument it gives ${JSON.stringify(fewer.text)}, and its line names ${count} arguments`);
      }
      const more = await run(`${call.slice(0, -1)} probe-tlisp-469)`);
      if (!more.isLeft && more.text !== original.text) failures.push(`${name}: with one argument more it gives ${JSON.stringify(more.text)}, neither an error nor what the call gives`);
    }
    expect(failures).toEqual([]);
  });

  test("every example of an entry gives what the entry says, and calls the name of the entry", async () => {
    const failures: string[] = [];
    for (const name of PIECE_1) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      const runs = await runEntry(standalone(), entry);
      if (!runs.some((run) => run.checked && run.invoked)) failures.push(`${name}: no checked line calls the name (${runs.filter((run) => run.checked).length} checked lines)`);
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
