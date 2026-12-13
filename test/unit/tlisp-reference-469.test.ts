/**
 * @file tlisp-reference-469.test.ts
 * @description #469: the T-Lisp reference (`docs/tmax/tlisp.texinfo`) is complete and true to the code.
 *
 * WHAT THE ROWS PIN, and what each leaves to the grader. The reference says of itself that it
 * documents the complete editor API. These rows read the `.texinfo` and the `.info` beside it, and
 * are written so that a false statement of the manual that an example measures makes them fail;
 * what each row leaves to the grader is said with it:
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
 *   prints the same is a failure). A form followed by nothing else on its line is evaluated for what
 *   it sets up and must not fail. Texinfo is undone once, the form is read with its escapes kept,
 *   and the escapes of the expectation are read once. Every checked line must CALL the name of the
 *   entry (observed: its binding is wrapped and every call is counted). A line that is not a form
 *   and not a `;;` comment, or that holds anything else after its form, fails.
 * - Row 6: `tlisp.info` names each function once.
 *
 * The prose of an entry that no example measures is read against the code by the grader (M-7 of the
 * spec), not by a row.
 *
 * THE PIECES. The issue is landed in pieces by family (`docs/specs/SPEC-469-tlisp-reference-complete.md`).
 * The first piece is the whole of list B (rows 1 to 6). The second is 52 names of the editor API, list A
 * (rows 7 to 11). A later piece adds its own rows; the last closes list A with a row over every name of
 * the code.
 *
 * PIECE 2 — the names of the editor API (`PIECE_2`). The editor binds them and no standalone does, so
 * every example runs in a fresh EDITOR, under `executeAsync`: the path a key binding takes, where the
 * evaluator waits for what a function gives back as a promise. What the rows pin:
 * - Row 7: every name of the piece is a name of the editor API on this head and has ONE entry of the kind
 *   Function; the piece is those 52 names and no others (a digest) and none of piece 1.
 * - Row 8: the line of an entry agrees with the code, as row 4 reads it, where the line names the
 *   arguments as the code reads them: required words, then `&optional` words, then `&key` words, each
 *   written `:name name` in a call, and a required word may carry its keyword in the line
 *   (`make-process :command command`); a last word `name...` takes what is left.  The entry holds ONE
 *   checked line whose form is `(let ((a ...) (b ...)) (name a b))`: the required words of its line in
 *   its order, then a prefix of its optional words, then pairs of its keywords, each name bound in the
 *   same form (a binding the call does not use sets something up: a match).  The forms of those bindings
 *   and then that call, in a fresh editor, give what the line says with the function reached; the same
 *   without the optional words, the keywords and the last required word is an error with the function
 *   reached; with one argument more it is an error or gives the same answer: each in a fresh editor of
 *   its own, in a fresh empty folder, with the lines of the buffer the entry names.  A line that ends
 *   with `name...` is held by a checked call with one value for `name` and one with two or more; the
 *   call without its last value is an error.  A line without arguments is held by its bare call, except
 *   for the two names whose value is not fixed (`NOT_A_FIXED_VALUE`), whose bare call sits inside a
 *   checked form of a fixed value.  What stands: the roles of the arguments can be exchanged in the line
 *   AND the example together, and a name can be invented in both; the grader reads the roles against
 *   the code.
 * - Row 9: EVERY example gives what the entry says, in every block, in a fresh editor.  Every checked line
 *   calls the name of the entry (observed), except a line that reads what the lines before it changed:
 *   such a line comes after a checked line of its block that calls the name.  A form may be a symbol
 *   alone, read for its value.  The setups an entry states, which the row makes: the lines of its buffer
 *   (`WITH_A_BUFFER`: the first comment of its examples names them); an empty folder
 *   (`IN_AN_EMPTY_FOLDER`: the working folder of the row is a fresh one); a server on this machine
 *   (`http-request` and `http-cancel`: the text `127.0.0.1:PORT` of their examples is the port of a
 *   server the row starts, nowhere else in the source).  What ends by itself later is waited for, at
 *   most 3 s a line: after a line that calls `make-process`, `process-close-stdin` or `signal` until
 *   each process started has exited (the log of programs says so), after a line that calls
 *   `http-request` or `http-cancel` until each request made has reached its completion.  The timer of
 *   the editor is stopped when the entry is done, whatever its lines gave.
 * - Row 10: where each name works: the editor binds it to a function, the standalone binds it not, and
 *   its entry stands under a node of the Editor API.
 * - Row 11: `tlisp.info` names each function of the piece once.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createEditorFixture, createTestAPIContext } from "../helpers/editor-fixture.ts";
import { createEditorAPI } from "../../src/editor/tlisp-api.ts";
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
/** What a line asks for after its form: nothing (the form sets something up), or `; => TEXT`. */
function askedFor(form: string, rest: string): Parsed {
  if (rest === "") return { form, checked: false };
  if (!rest.startsWith("; => ")) return { malformed: `what follows the form is neither nothing, a comment nor '; => ': ${rest}` };
  const expected = manualEscapes(rest.slice(5));
  const message = expected.match(/^error "(.*)"$/s);
  if (expected.startsWith("error")) return message ? { form, checked: true, error: true, text: message[1]! } : { malformed: `an error is asked for without its message between quotes: ${expected}` };
  if (expected.startsWith('"') && !expected.endsWith('"')) return { malformed: `a string is asked for without its closing quote: ${expected}` };
  return { form, checked: true, error: false, text: expected };
}

/** Read one line between `@example` and `@end example`: null for a line that is blank or a comment. A form is a list, or a symbol alone (`my-out  ; => "a"`), which is read for its value. */
function parseExampleLine(line: string): Parsed | null {
  const text = texinfo(line).trim();
  if (text === "" || text.startsWith(";;")) return null;
  if (!text.startsWith("(")) {
    const alone = text.match(/^([a-z][a-zA-Z0-9!?*<>=+\/-]*)[ \t]+(; => .*)$/s);
    if (!alone || !/^[a-z][a-zA-Z0-9!?*<>=+\/-]*$/.test(alone[1]!)) return { malformed: "a line of an example that is not a form" };
    if (alone[2]!.startsWith("error")) return { malformed: "a symbol alone cannot be asked for an error: it is read for its value" };
    return askedFor(alone[1]!, alone[2]!);
  }
  const end = endOfForm(text);
  if (end < 0) return { malformed: "a form that does not close on its line, or a comment inside it" };
  return askedFor(text.slice(0, end), text.slice(end).trim());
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
      if (!invoked) failures.push("the name of the entry is not called");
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

  test("the four standalone-only names are not bound in the editor, apropos is another function there, and the other 33 give the same in both", async () => {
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

// ---------------------------------------------------------------- piece 2: the names of the editor API

/** Piece 2: 52 names of the editor API that had no entry on main bf7fc7ba, in the order of the manual. */
const PIECE_2 = [
  "make-string", "downcase", "make-vector", "aref", "aset",
  "string-match", "match-string", "match-beginning", "match-end", "replace-regexp-in-string",
  "json-encode", "json-read-from-string",
  "append-file", "file-canonical-path", "file-entry-id", "file-glob", "file-realpath", "file-rename", "file-rmdir", "file-symlink-p",
  "shell-exec", "shell-exec-argv", "make-process", "process-write", "process-close-stdin", "signal", "process-cwd",
  "http-request", "http-cancel",
  "find-heading-ranges", "fold-toggle", "fold-open", "fold-close", "fold-close-all", "fold-open-all", "fold-by-level", "fold-is-collapsed", "fold-get-ranges",
  "editor-time-now", "editor-transient-timer-start", "editor-transient-timer-stop",
  "echo", "log-message", "message-log-level", "set-message-log-level", "message-log-max", "set-message-log-max", "clear-messages",
  "observability-buffer", "daemon-buffer", "log-program-run", "log-query",
];
/** The sha256 of the sorted names of piece 2 joined by a newline (`GRADE/469/population-2.ts`: names of the editor API without an entry on main bf7fc7ba). */
const PIECE_2_ON_MAIN = "c19765e0193b9a9570a69a6c0cba7946175ae788b0262883c1d21946b2dc1ef3";
/** The names whose value is not the same from one call to the next: the clock, the working folder. */
const NOT_A_FIXED_VALUE = ["editor-time-now", "process-cwd"];
/** The names whose examples are typed in an empty folder: the row makes one and makes it the working folder. */
const IN_AN_EMPTY_FOLDER = ["append-file", "file-canonical-path", "file-entry-id", "file-glob", "file-realpath", "file-rename", "file-rmdir", "file-symlink-p"];
/** The names whose examples read the lines of a buffer the entry names in its first comment. */
const WITH_A_BUFFER = ["find-heading-ranges", "fold-toggle", "fold-open", "fold-close", "fold-close-all", "fold-open-all", "fold-by-level", "fold-is-collapsed", "fold-get-ranges"];
/** The names after a line that call which the row waits until each process started has exited. */
const WAITS_FOR_THE_PROCESSES = ["make-process", "process-close-stdin", "signal"];
/** The names whose examples may hold the placeholder of the port. */
const WITH_A_SERVER = ["http-request", "http-cancel"];
/** The names whose examples start the timer of the editor: the row stops it when the entry is done. */
const WITH_THE_TIMER = ["editor-transient-timer-start"];
/** How long the row waits for what ends by itself, at most, after one line. */
const SETTLE_MS = 3000;
/** The comment that names the lines of the buffer of an entry; the comments after it, one by line, are its lines. */
const BUFFER_MARKER = ";; the buffer holds these lines:";
/** The text of the examples of `http-request` that the row replaces by the port of a server of its own. */
const PORT_TEXT = "127.0.0.1:PORT";
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const SOURCE_LINES = SOURCE.split("\n");
/** The line of each entry `@deffn` of the source, in the order of `ENTRIES`. */
const DEFFN_LINES = SOURCE_LINES.map((line, at) => (/^@deffn (Function|Macro|Special Form) /.test(line) ? at : -1)).filter((at) => at >= 0);

/** Evaluate a form as a key binding does: under the evaluator of the editor that waits for a promise. */
async function evaluateInEditor(interpreter: Interpreter, form: string): Promise<Outcome> {
  const result = (await interpreter.executeAsync!(form)) as { _tag: string; right?: TLispValue; left?: { message: string } };
  return result._tag === "Right" ? { isLeft: false, text: valueToString(result.right!) } : { isLeft: true, text: result.left!.message };
}

/** The node of the manual an entry stands under. */
const nodeOf = (at: number): string => {
  for (let line = DEFFN_LINES[at] ?? 0; line >= 0; line--) if (SOURCE_LINES[line]!.startsWith("@node ")) return SOURCE_LINES[line]!.slice(6);
  return "";
};

/** The lines of the buffer an entry names, joined by a newline with a newline at the end; null when it names none. */
function bufferOf(entry: Entry): string | null {
  const lines = entry.exampleLines.map((raw) => texinfo(raw).trim());
  const at = lines.indexOf(BUFFER_MARKER);
  if (at < 0) return null;
  const held: string[] = [];
  for (const line of lines.slice(at + 1)) {
    if (line === ";;") { held.push(""); continue; }
    if (!line.startsWith(";; ")) break;
    held.push(line.slice(3));
  }
  return held.length === 0 ? null : `${held.join("\n")}\n`;
}

/** Every list in NODE that is evaluated and whose head is NAME. */
function callsOf(node: Node | undefined, name: string): Node[][] {
  if (!isList(node) || node[0] === "quote") return [];
  return [...(node[0] === name ? [node] : []), ...node.flatMap((item) => callsOf(item, name))];
}

/** The words of the line of an entry of piece 2, as the code reads its arguments: a required word may be preceded in the line by its keyword (`:command command`). */
interface Line2 { required: { name: string; keyword: boolean }[]; optional: string[]; keys: string[]; rest: string | null }
function readLine2(entry: Entry): Line2 | { malformed: string } {
  const words = entry.arguments;
  const line: Line2 = { required: [], optional: [], keys: [], rest: null };
  let part: "required" | "optional" | "keys" = "required";
  const malformed = (why: string): { malformed: string } => ({ malformed: `${entry.name}: ${why} (${words.join(" ")})` });
  for (let at = 0; at < words.length; at++) {
    const word = words[at]!;
    if (word === "&optional" || word === "&key") {
      if (word === "&optional" ? part !== "required" : part === "keys") return malformed(`${word} stands where it cannot`);
      part = word === "&optional" ? "optional" : "keys";
      continue;
    }
    if (word.startsWith("&")) return malformed(`an unknown marker ${word}`);
    if (word.endsWith("...")) {
      if (at !== words.length - 1 || part !== "required" || !/^[a-z][a-zA-Z0-9-]*$/.test(word.slice(0, -3))) return malformed("... is not at the end of the required words");
      line.rest = word.slice(0, -3);
      continue;
    }
    const keyword = part === "required" && word.startsWith(":");
    const name = keyword ? words[at + 1] ?? "" : word;
    if (!/^[a-z][a-zA-Z0-9-]*$/.test(name) || (keyword && `:${name}` !== word)) return malformed(`${word} is not written as an argument of the line`);
    if (keyword) at++;
    if (part === "required") line.required.push({ name, keyword });
    else line[part].push(name);
  }
  return line;
}

/** The one form an entry holds for the line of its arguments: the forms that set up what the call needs, the call the row makes of it, and the call without what can be left out. */
interface Witness2 { parsed: Checked; setup: string[]; call: string; without: string | null }
function witness2(entry: Entry, line: Line2, checked: Checked[]): Witness2 | undefined {
  const name = entry.name;
  if (line.required.length === 0 && line.optional.length === 0 && line.keys.length === 0 && line.rest === null) {
    const bare = checked.find(({ form }) => sameNodes(readNode(form), [name]));
    if (bare) return { parsed: bare, setup: [], call: `(${name})`, without: null };
    if (!NOT_A_FIXED_VALUE.includes(name)) return undefined;
    // the value is not fixed: the bare call sits in a checked form, and is the only call of the name
    const inside = checked.find(({ form }) => { const calls = callsOf(readNode(form), name); return calls.length === 1 && calls[0]!.length === 1; });
    return inside ? { parsed: inside, setup: [], call: `(${name})`, without: null } : undefined;
  }
  for (const parsed of checked) {
    const top = readNode(parsed.form);
    if (!isList(top) || (top[0] !== "let" && top[0] !== "async-let") || top.length !== 3) continue;
    const bindings = top[1];
    const call = top[2];
    if (!isList(bindings) || !isList(call) || call[0] !== name) continue;
    const items = call.slice(1);
    // the arguments the call gives, in its order: each is a word of the line, bound in the form
    const used: { word: string; withKeyword: boolean; required: boolean }[] = [];
    let at = 0;
    let fits = true;
    for (const { name: word, keyword } of line.required) {
      if (items[at] === word) { used.push({ word, withKeyword: false, required: true }); at++; }
      else if (keyword && items[at] === `:${word}` && items[at + 1] === word) { used.push({ word, withKeyword: true, required: true }); at += 2; }
      else { fits = false; break; }
    }
    if (fits) for (const word of line.optional) { if (items[at] === word) { used.push({ word, withKeyword: false, required: false }); at++; } else break; }
    if (fits) for (const word of line.keys) { if (items[at] === `:${word}` && items[at + 1] === word) { used.push({ word, withKeyword: true, required: false }); at += 2; } }
    if (!fits || at !== items.length) continue;
    const values: Record<string, string> = {};
    const setup: string[] = [];
    let bound = true;
    for (const binding of bindings) {
      if (!isList(binding) || binding.length !== 2 || !isSymbol(binding[0]) || binding[0] in values) { bound = false; break; }
      values[binding[0]] = printNode(binding[1]);
      // a binding the call does not use sets something up (a match, a file): the row evaluates it before the call
      if (!used.some(({ word }) => word === binding[0])) setup.push(printNode(binding[1]));
    }
    // each name the call uses is bound by the form, once
    if (!bound || used.some(({ word }) => !(word in values))) continue;
    const spell = (argument: { word: string; withKeyword: boolean }): string => (argument.withKeyword ? `:${argument.word} ` : "") + values[argument.word]!;
    const kept = used.filter((argument) => argument.required).slice(0, -1);
    return {
      parsed,
      setup,
      call: `(${[name, ...used.map(spell)].join(" ")})`,
      without: `(${[name, ...kept.map(spell)].join(" ")})`,
    };
  }
  return undefined;
}

/** Calls in a fresh editor, the ones after the first in the editor of the first: what the last gives, and whether the function was reached by any. */
async function probe2(name: string, forms: string[], content = "one\n"): Promise<Outcome & { invoked: boolean }> {
  const editor = await freshEditorWith(content);
  try {
    const calls = observe(editor.interpreter, name);
    let outcome: Outcome = { isLeft: false, text: "" };
    for (const form of forms) outcome = await evaluateInEditor(editor.interpreter, form);
    return { ...outcome, invoked: calls() > 0 };
  } finally {
    await editor.dispose();
  }
}

/** Wait, at most SETTLE_MS, until CONDITION holds; then a moment more, for what follows what was waited for. */
async function until(condition: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + SETTLE_MS;
  while (!(await condition()) && Date.now() < end) await sleep(20);
  await sleep(150);
}

/** Whether each process started in this editor has exited: the log of programs holds an entry of the exit for as many as its entries of a start. */
const eachProcessExited = async (interpreter: Interpreter): Promise<boolean> => {
  const log = await evaluateInEditor(interpreter, '(log-query :category "process")');
  const started = (log.text.match(/"text" "▶ pid /g) ?? []).length;
  const exited = (log.text.match(/"text" "◀ pid /g) ?? []).length;
  return !log.isLeft && started > 0 && exited === started;
};

/** A fresh editor with its core loaded, whose buffer holds CONTENT; `dispose` is called by the row. */
async function freshEditorWith(content: string): Promise<{ interpreter: Interpreter; dispose(): Promise<void> }> {
  const fixture = await createEditorFixture({ initialContent: content, bufferName: "a.txt" });
  return { interpreter: fixture.editor.getInterpreter() as unknown as Interpreter, dispose: async () => { await fixture.dispose(); } };
}

/** Count the calls of the completion of `http-request`, the function `fikra-http-complete`: a line of an example can define it again, so `arm` puts the counter back after each line. */
function completionCounter(interpreter: Interpreter): { arm(): void; count(): number } {
  let calls = 0;
  let armed: TLispValue | undefined;
  const arm = (): void => {
    const current = interpreter.globalEnv.lookup("fikra-http-complete");
    if (current?.type !== "function" || current === armed) return;
    const original = current as TLispFunction;
    const count = (): void => { calls++; };
    armed = {
      ...original,
      value: (args: TLispValue[]) => { count(); return original.value(args); },
      ...(original.bodyEval ? { bodyEval: (args: TLispValue[]) => { count(); return original.bodyEval!(args); } } : {}),
      ...(original.asyncValue ? { asyncValue: async (args: TLispValue[], context: unknown) => { count(); return (original.asyncValue as (a: TLispValue[], c: unknown) => unknown)(args, context); } } : {}),
    } as TLispFunction;
    interpreter.globalEnv.define("fikra-http-complete", armed as TLispValue);
  };
  return { arm, count: () => calls };
}

describe("#469 — the T-Lisp reference: piece 2, the names of the editor API", () => {
  test("the piece is 52 names of the editor API, and each has one entry", () => {
    const api = createEditorAPI(createTestAPIContext());
    expect(PIECE_2.filter((name) => !api.has(name)), "names of the piece that are not names of the editor API on this head").toEqual([]);
    expect(new Set(PIECE_2).size, "a name written twice in the piece").toBe(PIECE_2.length);
    expect(PIECE_2.filter((name) => PIECE_1.includes(name)), "a name of the piece that is in piece 1").toEqual([]);
    // the identity of the piece, not only its size: another name of the editor API in the place of one of the 52 fails
    expect({ names: PIECE_2.length, digest: createHash("sha256").update([...PIECE_2].sort().join("\n")).digest("hex") }, "the names of the piece against those of main bf7fc7ba").toEqual({ names: 52, digest: PIECE_2_ON_MAIN });
    expect([...NOT_A_FIXED_VALUE, ...IN_AN_EMPTY_FOLDER, ...WITH_A_BUFFER, ...WAITS_FOR_THE_PROCESSES, ...WITH_A_SERVER, ...WITH_THE_TIMER].filter((name) => !PIECE_2.includes(name)), "a list of the piece that names a name outside it").toEqual([]);
    expect([...WAITS_FOR_THE_PROCESSES, ...WITH_THE_TIMER].filter((name) => [...NOT_A_FIXED_VALUE, ...IN_AN_EMPTY_FOLDER, ...WITH_A_BUFFER, ...WITH_A_SERVER].includes(name)), "a name of both a setup and a wait").toEqual([]);
    const wrong = PIECE_2.filter((name) => entryNamed(name).length !== 1 || entryNamed(name)[0]!.kind !== "Function");
    expect(wrong, "names of the piece without exactly one entry of the kind Function").toEqual([]);
  });

  test("the line of an entry agrees with a call of its entry, as the code reads its arguments", async () => {
    const failures: string[] = [];
    const home = process.cwd();
    // every call is made in a fresh editor, in a fresh empty folder
    const folder = mkdtempSync(join(tmpdir(), "tlisp-reference-469-"));
    process.chdir(folder);
    try {
      for (const name of PIECE_2) {
        const entry = entryNamed(name)[0];
        if (!entry) { failures.push(`${name}: no entry`); continue; }
        const line = readLine2(entry);
        if ("malformed" in line) { failures.push(line.malformed); continue; }
        const checked = entry.exampleLines.map(parseExampleLine).filter(isParsed).filter(isChecked);
        // the buffer the entry names, when it names one; a call that needs it is made in an editor that holds it
        const content = WITH_A_BUFFER.includes(name) ? bufferOf(entry) ?? "one\n" : "one\n";
        if (line.rest !== null) {
          // what is left: a checked call of the name alone with one value for it, and one with two or more
          const calls = checked.map((parsed) => ({ parsed, top: readNode(parsed.form) })).filter(({ top }) => isList(top) && top[0] === name);
          const one = calls.find(({ top }) => isList(top) && top.length === line.required.length + 2);
          if (!one || !isList(one.top)) { failures.push(`${name}: no checked line is the call (${[name, ...line.required.map((word) => word.name), line.rest].join(" ")}) with one value for ${line.rest}`); continue; }
          if (!calls.some(({ top }) => isList(top) && top.length >= line.required.length + 3)) failures.push(`${name}: no checked line calls it with two or more values for ${line.rest}`);
          const call = printNode(one.top);
          const original = await probe2(name, [call], content);
          if (!original.invoked) failures.push(`${name}: the call ${call} does not reach the function`);
          if (original.isLeft !== one.parsed.error || original.text !== one.parsed.text) failures.push(`${name}: the call ${call} gives ${JSON.stringify(original.text)} and the entry says ${JSON.stringify(one.parsed.text)}`);
          const without = await probe2(name, [printNode(one.top.slice(0, -1))], content);
          if (!without.invoked || !without.isLeft) failures.push(`${name}: without its last value it gives ${JSON.stringify(without.text)} (${without.invoked ? "the function was called" : "the function was not reached"})`);
          continue;
        }
        const witness = witness2(entry, line, checked);
        if (!witness) {
          const words = [...line.required.map((word) => (word.keyword ? `:${word.name} ` : "") + word.name), ...line.optional];
          const spelled = words.length === 0 && line.keys.length === 0 ? `(${name})` : `(let ((${[...words, ...line.keys].map((word) => `(${word} ...)`).join(" ")})) (${name} ${words.join(" ")}${line.keys.length ? " ..." : ""}))`;
          failures.push(`${name}: no checked line is the one form of its line (${spelled})`);
          continue;
        }
        const original = await probe2(name, [...witness.setup, witness.call], content);
        if (!original.invoked) failures.push(`${name}: the call ${witness.call} does not reach the function`);
        // a call inside a form of a fixed value says nothing of the value of the call itself
        const fixed = !NOT_A_FIXED_VALUE.includes(name) || witness.parsed.form === witness.call;
        if (fixed && (original.isLeft !== witness.parsed.error || original.text !== witness.parsed.text)) failures.push(`${name}: the call ${witness.call} gives ${JSON.stringify(original.text)} and the entry says ${JSON.stringify(witness.parsed.text)}`);
        if (line.required.length > 0) {
          const fewer = await probe2(name, [...witness.setup, witness.without!], content);
          if (!fewer.invoked || !fewer.isLeft) failures.push(`${name}: without its last required argument it gives ${JSON.stringify(fewer.text)} (${fewer.invoked ? "the function was called" : "the function was not reached"}), and its line names ${line.required.length} (${witness.without})`);
        }
        const more = await probe2(name, [...witness.setup, `${witness.call.slice(0, -1)} 1)`], content);
        if (!more.invoked) failures.push(`${name}: with one argument more the function is not reached: ${JSON.stringify(more.text)}`);
        else if (fixed && !more.isLeft && (original.isLeft || more.text !== original.text)) failures.push(`${name}: with one argument more it gives ${JSON.stringify(more.text)}, neither an error nor what the call gives`);
        else if (!fixed && more.isLeft !== original.isLeft) failures.push(`${name}: with one argument more it ${more.isLeft ? "is an error where the call is not" : "is not an error where the call is"}`);
      }
    } finally {
      process.chdir(home);
      rmSync(folder, { recursive: true, force: true });
    }
    expect(failures).toEqual([]);
  }, 300_000);

  test("every example gives what the entry says, in a fresh editor, and calls the name of its entry", async () => {
    const failures: string[] = [];
    for (const name of PIECE_2) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      // an entry has at least one block of examples, and each block has a checked line that calls the name
      if (entry.exampleBlocks.length === 0 || entry.exampleBlocks.some((block) => !block.map(parseExampleLine).filter(isParsed).filter(isChecked).some((parsed) => callOf(readNode(parsed.form), name)))) failures.push(`${name}: ${entry.exampleBlocks.length === 0 ? "no block of examples" : "a block of examples with no checked line that calls the name"}`);
      // a checked line that reads what the lines before it changed comes after a checked line of its block that calls the name
      for (const block of entry.exampleBlocks) {
        let called = false;
        for (const raw of block) {
          const parsed = parseExampleLine(raw);
          if (!parsed || !isChecked(parsed)) continue;
          if (callOf(readNode(parsed.form), name)) called = true;
          else if (!called) failures.push(`${name}: ${raw.trim()}  ; a checked line that does not call the name comes before one that does`);
        }
      }
      const home = process.cwd();
      const folder = IN_AN_EMPTY_FOLDER.includes(name) ? mkdtempSync(join(tmpdir(), "tlisp-reference-469-")) : null;
      let server: ReturnType<typeof Bun.serve> | null = null;
      let editor: Awaited<ReturnType<typeof freshEditor>> | null = null;
      try {
        if (folder) process.chdir(folder);
        let content = "one\n";
        if (IN_AN_EMPTY_FOLDER.includes(name) && !oneLine(entry.block).includes(";; in an empty folder:")) failures.push(`${name}: its examples do not say that they are typed in an empty folder`);
        if (WITH_A_BUFFER.includes(name)) {
          content = bufferOf(entry) ?? "";
          if (content === "") failures.push(`${name}: the first comment of its examples does not name the lines of the buffer ("${BUFFER_MARKER}")`);
        }
        const occurrences = entry.block.split(PORT_TEXT).length - 1;
        if (WITH_A_SERVER.includes(name)) {
          // the port of the example is a placeholder: the row puts the port of a server of its own in its place
          if (occurrences === 0) failures.push(`${name}: its examples do not hold ${PORT_TEXT}`);
          if (SOURCE.split(PORT_TEXT).length - 1 !== ENTRIES.filter((other) => WITH_A_SERVER.includes(other.name)).reduce((sum, other) => sum + other.block.split(PORT_TEXT).length - 1, 0)) failures.push(`${PORT_TEXT} is in the source outside the entries of ${WITH_A_SERVER.join(", ")}`);
          // the server answers "hello" and a newline to each request but one of /slow, which it never answers
          server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: (request) => (new URL(request.url).pathname === "/slow" ? new Promise<Response>(() => {}) : new Response("hello\n")) });
        } else if (occurrences > 0) failures.push(`${name}: its examples hold ${PORT_TEXT}, and the row starts a server for ${WITH_A_SERVER.join(", ")} alone`);
        editor = await freshEditorWith(content);
        const interpreter = editor.interpreter;
        const completion = completionCounter(interpreter);
        completion.arm();
        let requests = 0;
        const calls = observe(interpreter, name);
        // a request is waited for whatever entry the line stands in: the second counter is the name's own when it is http-request
        const requestsStarted = name === "http-request" ? calls : observe(interpreter, "http-request");
        const cancels = name === "http-cancel" ? calls : observe(interpreter, "http-cancel");
        // the three names after which the row waits for the exit of the processes, whatever entry the line stands in
        const processCalls = WAITS_FOR_THE_PROCESSES.map((waited) => (waited === name ? calls : observe(interpreter, waited)));
        for (const raw of entry.exampleLines) {
          const text = server ? raw.split(PORT_TEXT).join(`127.0.0.1:${server.port}`) : raw;

          const parsed = parseExampleLine(text);
          if (!parsed) continue;
          if ("malformed" in parsed) { failures.push(`${name}: ${raw.trim()}  ; ${parsed.malformed}`); continue; }
          completion.arm();
          const before = calls();
          const beforeRequests = requestsStarted();
          const beforeCancels = cancels();
          const beforeProcesses = processCalls.map((count) => count());
          const outcome = await evaluateInEditor(interpreter, parsed.form);
          const invoked = calls() > before;
          const requestMade = requestsStarted() > beforeRequests;
          const requestStopped = cancels() > beforeCancels;
          const processTouched = processCalls.some((count, at) => count() > beforeProcesses[at]!);
          if (parsed.checked) {
            const wrong = parsed.error ? (!outcome.isLeft || outcome.text !== parsed.text) : (outcome.isLeft || outcome.text !== parsed.text);
            if (wrong) failures.push(`${name}: ${raw.trim()}  ; the code gives ${outcome.isLeft ? `the error ${JSON.stringify(outcome.text)}` : JSON.stringify(outcome.text)}`);
            if (!invoked && callOf(readNode(parsed.form), name)) failures.push(`${name}: ${raw.trim()}  ; the name of the entry is not called`);
          } else if (outcome.isLeft) failures.push(`${name}: ${raw.trim()}  ; a form of the example fails: ${JSON.stringify(outcome.text)}`);
          if (processTouched) await until(() => eachProcessExited(interpreter));
          if (requestMade) requests++;
          // a request that was made or stopped is waited for until it has reached its completion
          if (requestMade || requestStopped) await until(() => completion.count() >= requests);
        }
      } finally {
        if (editor) {
          if (WITH_THE_TIMER.includes(name)) await evaluateInEditor(editor.interpreter, "(editor-transient-timer-stop)");
          await editor.dispose();
        }
        server?.stop(true);
        if (folder) { process.chdir(home); rmSync(folder, { recursive: true, force: true }); }
      }
    }
    expect(failures).toEqual([]);
  }, 300_000);

  test("each name is bound in the editor, not in the standalone, and stands under a node of the Editor API", async () => {
    const failures: string[] = [];
    const alone = standalone();
    const editor = await freshEditor();
    try {
      for (const name of PIECE_2) {
        if (alone.globalEnv.lookup(name) !== undefined) failures.push(`${name}: the standalone binds it`);
        if (editor.interpreter.globalEnv.lookup(name)?.type !== "function") failures.push(`${name}: the editor does not bind it to a function`);
        const at = ENTRIES.findIndex((entry) => entry.name === name);
        if (at < 0) { failures.push(`${name}: no entry`); continue; }
        if (!nodeOf(at).startsWith("Editor API")) failures.push(`${name}: its entry stands under the node "${nodeOf(at)}"`);
      }
    } finally {
      await editor.dispose();
    }
    expect(failures).toEqual([]);
  });

  test("tlisp.info names each function of piece 2 once", () => {
    // an entry begins a line of the .info: ` -- Function: NAME`, then its arguments
    const lineOf = (name: string): RegExp => new RegExp(`^ -- Function: ${escaped(name)}( |$)`, "m");
    const counts = PIECE_2.map((name) => [name, INFO.split("\n").filter((line) => lineOf(name).test(line)).length] as const);
    expect(counts.filter(([, count]) => count !== 1)).toEqual([]);
  });
});
