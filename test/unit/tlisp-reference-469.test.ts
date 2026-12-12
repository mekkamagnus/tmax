/**
 * @file tlisp-reference-469.test.ts
 * @description #469: the T-Lisp reference (`docs/tmax/tlisp.texinfo`) is complete and true to the code.
 *
 * WHAT THE ROWS PIN. The reference says of itself that it documents the complete editor API. These rows
 * read the `.texinfo` and the `.info` beside it:
 * - every function that `(apropos "")` names in the standalone `tlisp` has ONE entry `@deffn Function`
 *   (the list B of #469: 38 names had none on main b24657ee; `GRADE/469/red-1.log` in the worktree of
 *   the tab shows the first run);
 * - where each name works is what its entry says: the names the entry calls "standalone only" are not
 *   bound in the editor, the name whose entry says the editor binds another function of that name has
 *   another one there, and every other name is bound in the editor to the implementation it has in the
 *   standalone;
 * - the words after the name on the line of an entry are the parameters of the function value, when the
 *   value carries them;
 * - EVERY example of an entry gives what the entry says. An example line is `(form)  ; => TEXT`: the
 *   form is evaluated in an interpreter of the standalone profile and its value must be written by
 *   `valueToString` (the printer of the REPL and of `tlisp -e`) exactly as TEXT says; `; => error
 *   "MESSAGE"` asks for the error MESSAGE. A form without `; =>` is evaluated for what it sets up and
 *   must not fail. Each entry has at least one checked line that calls its own name.
 * - `tlisp.info` names each function once.
 *
 * A row that a change of the code breaks says which sentence of the manual is no longer true.
 *
 * THE PIECES. The issue is landed in pieces by family (`docs/specs/SPEC-469-tlisp-reference-complete.md`).
 * Each piece adds its names to `PIECES`; the last piece closes the two lists of the issue with a row
 * over every name of the code (the editor API and the standalone), not over a list written by hand.
 * The first piece is the whole of list B.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Either } from "../../src/utils/task-either.ts";
import { createEditorFixture } from "../helpers/editor-fixture.ts";
import { createStandaloneInterpreter } from "../../src/tlisp/profiles/standalone.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { valueToString } from "../../src/tlisp/values.ts";

const ROOT = join(import.meta.dir, "../..");
const SOURCE = readFileSync(join(ROOT, "docs/tmax/tlisp.texinfo"), "utf8");
const INFO = readFileSync(join(ROOT, "docs/tmax/tlisp.info"), "utf8");

/** The names the editor does not bind: their entries say "standalone only". */
const STANDALONE_ONLY = ["doc", "format--aesthetic", "format--decimal", "loaded-modules"];
/** The names the editor binds to ANOTHER function: their entries say so. */
const ANOTHER_IN_THE_EDITOR = ["apropos"];

/** Piece 1: the functions of the standalone that had no entry on main b24657ee, in the order of the issue. */
const PIECES: Record<string, string[]> = {
  "piece 1, the functions of the standalone": [
    "<=", ">=", "apropos", "char-code", "char-toggle-case", "concat", "debugger-frame-id", "debugger-last-report", "debugger-revision-text", "doc",
    "equal", "error", "format--aesthetic", "format--decimal", "hex-decode", "hex-encode", "keymap-mutable-set!", "loaded-modules", "make-promise",
    "marginalia-annotate-builtin-candidates", "minibuffer-exact-index-bulk", "orderless-filter-candidates", "promise-resolved-p", "promise-then",
    "promise-value", "stable-sort", "string-char-at", "string-display-width", "string-printable-p", "string-repeat", "string-toggle-case",
    "tlisp-backtrace", "tlisp-last-error", "tlisp-last-error-json", "trace", "trace-list", "untrace", "vertico-rows-bulk",
  ],
};
const PIECE_1 = PIECES["piece 1, the functions of the standalone"]!;

/** One entry of the reference: its line and its block up to `@end deffn`. */
interface Entry { kind: string; name: string; arguments: string[]; block: string }

/** Every entry `@deffn` of the source, in the order of the file. */
function entriesOf(source: string): Entry[] {
  const lines = source.split("\n");
  const out: Entry[] = [];
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i]!.match(/^@deffn (Function|Macro|Special Form) ([a-zA-Z0-9!?*<>=+\/-]+)(.*)$/);
    if (!match) continue;
    let end = i + 1;
    while (end < lines.length && !lines[end]!.startsWith("@end deffn")) end++;
    out.push({
      kind: match[1]!, name: match[2]!,
      arguments: match[3]!.trim() === "" ? [] : match[3]!.trim().split(/\s+/).map((word) => word.replace(/^@r\{\[\}|@\{|\}$|\]@r\}$/g, "")),
      block: lines.slice(i, end + 1).join("\n"),
    });
  }
  return out;
}
const ENTRIES = entriesOf(SOURCE);
const entryNamed = (name: string): Entry[] => ENTRIES.filter((entry) => entry.name === name);

/**
 * Every name `(apropos "")` gives in a fresh interpreter of the standalone profile, with the kind of
 * its entry: `Function` for a function, `Macro` for a macro.
 */
function standaloneNames(): { name: string; kind: "Function" | "Macro" }[] {
  const interpreter = createStandaloneInterpreter({ allowShell: false });
  const result = interpreter.execute('(apropos "")') as unknown as
    | { _tag: "Left" } | { _tag: "Right"; right: { value: { value: string }[] } };
  if (result._tag === "Left") throw new Error("(apropos \"\") failed in the standalone profile");
  return result.right.value.map(({ value: name }) => {
    const bound = interpreter.globalEnv.lookup(name);
    return { name, kind: bound?.type === "macro" ? "Macro" : "Function" };
  });
}

/** The text an entry writes after `; => `: `\n` stands for a newline and `\"` for a quote. */
const unescape = (text: string): string => text.replace(/\\n/g, "\n").replace(/\\"/g, '"');

/**
 * Run the examples of one entry in a fresh interpreter. Answers the lines that do not give what the
 * entry says, and whether a checked line called the name of the entry.
 */
async function runExamples(entry: Entry): Promise<{ failures: string[]; checked: number; callsItsName: boolean }> {
  const interpreter = createStandaloneInterpreter({ allowShell: false });
  const failures: string[] = [];
  let checked = 0;
  let callsItsName = false;
  const callsName = (form: string): boolean => new RegExp(`\\(${entry.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\s()]|$)`).test(form);
  // the forms are the lines between `@example` and `@end example`
  let inExample = false;
  for (const line of entry.block.split("\n")) {
    if (line.trimStart().startsWith("@example")) inExample = true;
    if (line.trimStart().startsWith("@end example")) inExample = false;
    if (!inExample || !line.trimStart().startsWith("(")) continue;
    // texinfo writes a brace of an example as `@{` and `@}`: the interpreter reads the brace
    const line_ = line.replace(/@\{/g, "{").replace(/@\}/g, "}");
    const checked_ = line_.match(/^(\(.*\))\s*; => (.*)$/);
    const form = checked_ ? checked_[1]! : line.trim();
    // a form under `async-let` needs the evaluator that awaits; every other form runs as the REPL runs it
    const result = form.startsWith("(async-let ") ? await interpreter.executeAsync(form) : interpreter.execute(form);
    if (!checked_) {
      if (Either.isLeft(result)) failures.push(`${form}  ; a form of the example fails: ${result.left.message}`);
      continue;
    }
    checked++;
    if (callsName(form)) callsItsName = true;
    const error = checked_[2]!.match(/^error "(.*)"$/);
    if (error) {
      const actual = Either.isLeft(result) ? result.left.message : valueToString(result.right);
      if (actual !== unescape(error[1]!)) failures.push(`${line}  ; the code gives the error ${JSON.stringify(actual)}`);
      continue;
    }
    if (Either.isLeft(result)) {
      failures.push(`${line}  ; the code gives the error ${JSON.stringify(result.left.message)}`);
      continue;
    }
    const actual = valueToString(result.right);
    if (actual !== unescape(checked_[2]!)) failures.push(`${line}  ; the code gives ${actual.includes("\n") ? JSON.stringify(actual) : actual}`);
  }
  return { failures, checked, callsItsName };
}

describe("#469 — the T-Lisp reference: piece 1, the functions of the standalone", () => {
  test("every function the standalone names has one entry", () => {
    const names = standaloneNames();
    const wrong = names.filter(({ name, kind }) => entryNamed(name).length !== 1 || entryNamed(name)[0]!.kind !== kind);
    expect(wrong.map(({ name }) => name), "names of `(apropos \"\")` without exactly one entry of their kind").toEqual([]);
    expect(names.length, "the names the standalone binds on this head").toBe(164);
  });

  test("the names of the piece are the names of the standalone", () => {
    const names = new Set(standaloneNames().map(({ name }) => name));
    expect(PIECE_1.filter((name) => !names.has(name)), "a name of the piece that the standalone does not bind").toEqual([]);
    expect(new Set(PIECE_1).size, "a name written twice in the piece").toBe(PIECE_1.length);
  });

  test("where each name works is what its entry says", async () => {
    const fixture = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      const editor = fixture.editor.getInterpreter();
      const standalone = createStandaloneInterpreter({ allowShell: false });
      // the text of a builtin of TypeScript is its implementation; a function written in T-Lisp is one value in both
      const implementation = (interpreter: { globalEnv: { lookup(name: string): TLispValue | undefined } }, name: string): string | undefined => {
        const value = interpreter.globalEnv.lookup(name);
        return value?.type === "function" ? String(value.value) : undefined;
      };
      const standaloneOnly = STANDALONE_ONLY.filter((name) => PIECE_1.includes(name));
      const another = ANOTHER_IN_THE_EDITOR.filter((name) => PIECE_1.includes(name));
      expect(standaloneOnly.filter((name) => editor.globalEnv.lookup(name) !== undefined), "a name the entry calls standalone only is bound in the editor").toEqual([]);
      for (const name of standaloneOnly) expect(entryNamed(name)[0]?.block ?? "", `${name}: the entry does not say "standalone only"`).toContain("standalone only");
      for (const name of another) {
        // measured: the editor's `apropos` is a command; its call opens the prompt of the minibuffer
        const called = await editor.executeAsync(`(${name})`);
        expect(Either.isRight(called) ? valueToString(called.right) : called.left.message, `${name}: what the editor gives for a call without argument`).toContain('"prompt" "Apropos (regex): "');
        expect(implementation(editor, name) === implementation(standalone, name), `${name}: the editor binds the same function as the standalone`).toBe(false);
      }
      const both = PIECE_1.filter((name) => !standaloneOnly.includes(name) && !another.includes(name));
      for (const name of both) {
        expect(implementation(editor, name) === implementation(standalone, name), `${name}: not the same implementation in the editor and in the standalone`).toBe(true);
        expect(entryNamed(name)[0]?.block ?? "", `${name}: the entry says "standalone only"`).not.toContain("standalone only");
      }
    } finally {
      await fixture.dispose();
    }
  });

  test("the words after the name on the line of an entry are the parameters of the function value", () => {
    const interpreter = createStandaloneInterpreter({ allowShell: false });
    const carried: string[] = [];
    for (const name of PIECE_1) {
      const value = interpreter.globalEnv.lookup(name) as { parameters?: string[] } | undefined;
      if (!value?.parameters?.length) continue;
      carried.push(name);
      const entry = entryNamed(name)[0];
      expect({ name, written: entry?.arguments ?? null }, `${name}: the line of the entry`).toEqual({ name, written: value.parameters });
    }
    // the row says something only when a function value of the piece carries its parameters
    expect(carried).toContain("format--aesthetic");
  });

  test("every example of an entry gives what the entry says", async () => {
    const failures: string[] = [];
    for (const name of PIECE_1) {
      const entry = entryNamed(name)[0];
      if (!entry) { failures.push(`${name}: no entry`); continue; }
      const run = await runExamples(entry);
      if (run.checked === 0 || !run.callsItsName) failures.push(`${name}: no checked line calls the name (${run.checked} checked lines)`);
      failures.push(...run.failures.map((failure) => `${name}: ${failure}`));
    }
    expect(failures).toEqual([]);
  });

  test("tlisp.info names each function of the piece once", () => {
    // an entry begins a line of the .info: ` -- Function: NAME`, then its arguments
    const lineOf = (name: string): RegExp => new RegExp(`^ -- Function: ${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`, "m");
    const counts = PIECE_1.map((name) => [name, INFO.split("\n").filter((line) => lineOf(name).test(line)).length] as const);
    expect(counts.filter(([, count]) => count !== 1)).toEqual([]);
  });
});
