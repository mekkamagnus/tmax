/**
 * @file tlisp-reference-473.test.ts
 * @description #473: the twelve special forms of the interpreter without an entry in the T-Lisp reference
 * (`and`, `or`, `when`, `unless`, `while`, `let*`, `dolist`, `condition-case`, `unwind-protect`,
 * `return-from`, `async-let`, `assert-type`) have one, and the manual cannot lose it quietly.
 *
 * The manual is read from its source, `docs/tmax/tlisp.texinfo` (its `.info` is the build of it, compared by
 * the files that read the `.info`). The names come from the table of the interpreter itself,
 * `SPECIAL_FORMS`: a name added there without an entry is seen here (the count of the names is pinned, and every
 * name of the table must have an entry, save the six that have one of the kind Function).
 *
 * Rows:
 * - Row 1: the table and the manual. The twelve have an entry `@deffn Special Form NAME`, and it stands in
 *   the node `Special Forms`; the fifteen that had one on `main` `19e14709` still have theirs. Each of the
 *   twelve has text before its example and at least one checked line.
 * - Row 2: the head of each of the twelve entries is the signature the table gives (what the page of the help shows).
 * - Row 3: every checked line of an example (`FORM  ; => VALUE`, or `; => error "MESSAGE"`) gives what the
 *   entry says, in a fresh editor for each entry, the statements of one example in order. A statement goes on
 *   while its parentheses are open outside strings; a line that begins with `;;` is prose and is not run. A
 *   statement with no checked value is run and must give a value, and only a `defvar` may be one: any other
 *   statement must carry its `; =>`. The NUMBER of checked lines of each entry is the table `CHECKED`: a line
 *   that loses its `; =>` is seen. The entry of `async-let` is run by the asynchronous evaluator: the other
 *   one has no such form. What is compared is the value as it prints and the message of an error; and,
 *   checked line by checked line, the TYPE of each answer: `value` with the type of the value (`nil`,
 *   `boolean`, `number`, …), or `error` with its variant (SyntaxError, TypeError, …). The types are pinned,
 *   by entry and in order, in `test/fixtures/tlisp-reference-473/answers.json`: false and nil print alike,
 *   and a change from one to the other, or of the variant of an error, is seen there. An entry that must
 *   TELL them apart to the reader shows them through `json-encode`.
 */

import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture } from "../helpers/editor-fixture.ts";
import { SPECIAL_FORMS } from "../../src/tlisp/evaluator/special-form-dispatch.ts";
import { valueToString } from "../../src/tlisp/values.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";

const REPO = join(import.meta.dir, "../..");
const TEXINFO = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8");

/** The twelve of the issue, in the order of its text. */
export const THE_TWELVE = ["and", "or", "when", "unless", "while", "let*", "dolist", "condition-case", "unwind-protect", "return-from", "async-let", "assert-type"];
/** The fifteen that had an entry of the kind Special Form before this issue (the table of `main` `19e14709`, read again). */
const THE_FIFTEEN = ["if", "let", "cond", "progn", "quote", "quasiquote", "unquote", "unquote-splicing", "defmacro", "lambda", "defun", "defvar", "set!", "defmodule", "require-module"];
/** The entry the asynchronous evaluator alone runs. */
const ASYNC_ONLY = ["async-let"];
/** The checked lines of each of the twelve entries, by name. */
const CHECKED: Record<string, number> = { "let*": 9, "async-let": 12, "when": 5, "unless": 3, "while": 4, "dolist": 15, "and": 7, "or": 5, "condition-case": 17, "unwind-protect": 7, "return-from": 9, "assert-type": 14 };

type Entry = { name: string; args: string; node: string; text: string[]; example: string[] };

/** What stands after the form of a text closes (outside its strings), the text beginning `open` parentheses deep: blank when nothing follows the form on its line. */
function restAfterFirstForm(code: string, open: number): string {
  let depth = open;
  let inString = false;
  for (let i = 0; i < code.length; i++) {
    const c = code[i]!;
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return code.slice(i + 1);
  }
  return "";
}

/** Every entry `@deffn Special Form NAME args…` of the manual, with the node it stands in, its lines of text and the lines of its examples. */
function specialFormEntries(): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  let node = "";
  let current: Entry | undefined;
  // the text of an entry is what stands BEFORE its first example: what follows the example is not collected
  let where: "text" | "example" | "after" = "text";
  for (const line of TEXINFO.split("\n")) {
    const n = /^@node (.+)$/.exec(line);
    if (n) node = n[1]!.trim();
    const h = /^@deffn Special Form ([^ ]+)(.*)$/.exec(line);
    if (h) {
      current = { name: h[1]!, args: h[2]!.trim(), node, text: [], example: [] };
      where = "text";
      continue;
    }
    if (/^@end deffn$/.test(line)) {
      if (current) entries.set(current.name, current);
      current = undefined;
      continue;
    }
    if (!current) continue;
    if (/^@example$/.test(line)) { where = "example"; continue; }
    if (/^@end example$/.test(line)) { where = "after"; continue; }
    if (where === "text") current.text.push(line);
    else if (where === "example") current.example.push(line);
  }
  return entries;
}
const ENTRIES = specialFormEntries();

type Answer = { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: TLispValue };
/** What the interpreter gave: a value as it prints (with its type), an error with its message (with its variant), or a throw. */
type Gave = { kind: "value"; text: string; type: string } | { kind: "error"; text: string; variant: string } | { kind: "throw"; text: string };
/** The type of an answer as it is pinned: `value:nil`, `value:boolean`, `error:SyntaxError`, `throw`. */
const typedOf = (g: Gave): string => (g.kind === "value" ? `value:${g.type}` : g.kind === "error" ? `error:${g.variant}` : "throw");
const ANSWERS_PATH = join(REPO, "test/fixtures/tlisp-reference-473/answers.json");
/** The pinned types of the answers, by entry, in the order of its checked lines. Absent until the first run writes it. */
const ANSWERS: Record<string, string[]> = existsSync(ANSWERS_PATH) ? (JSON.parse(readFileSync(ANSWERS_PATH, "utf8")) as Record<string, string[]>) : {};
/** Set to write the file of the pinned types instead of comparing with it (once, each time the examples change). */
const WRITE_ANSWERS = process.env.TMAX_473_WRITE_ANSWERS === "1";

/**
 * What a line of an example holds outside its strings: where its comment begins (the first `;`), and where
 * its checked value begins (the first `; =>`, when it is that first comment): each is `-1` when the line has none.
 */
function outsideStrings(line: string): { comment: number; checked: number } {
  let inString = false;
  let comment = -1;
  let checked = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; continue; }
    if (c === ";" && comment < 0) comment = i;
    if (c === ";" && line.startsWith("; =>", i) && checked < 0 && comment === i) checked = i;
  }
  return { comment, checked };
}
/** The depth of the parentheses of a text, outside its strings and its comments (a `;` to the end of its line). */
function depthOf(text: string): number {
  let depth = 0;
  let inString = false;
  for (const line of text.split("\n")) {
    const at = outsideStrings(line).comment;
    const code = at < 0 ? line : line.slice(0, at);
    for (let i = 0; i < code.length; i++) {
      const c = code[i]!;
      if (inString) {
        if (c === "\\") i++;
        else if (c === '"') inString = false;
        continue;
      }
      if (c === '"') inString = true;
      else if (c === "(") depth++;
      else if (c === ")") depth--;
    }
  }
  return depth;
}

describe("#473 — the T-Lisp reference: the twelve special forms without an entry", () => {
  test("the table of the interpreter has 33 special forms; the twelve have an entry of the kind Special Form in the node Special Forms, and the fifteen that had one keep it", () => {
    const names = Object.keys(SPECIAL_FORMS).sort();
    expect(names.length).toBe(33);
    expect(THE_TWELVE.filter((n) => !names.includes(n))).toEqual([]);
    expect(THE_FIFTEEN.filter((n) => !names.includes(n))).toEqual([]);
    // the twelve and the fifteen are the table whole, save the six that have an entry of another kind
    expect(names.filter((n) => !THE_TWELVE.includes(n) && !THE_FIFTEEN.includes(n)).sort()).toEqual(["assert-error", "current-module", "featurep", "provide", "require", "setq"]);
    const missing = THE_TWELVE.filter((n) => !ENTRIES.has(n));
    expect(missing, `no entry @deffn Special Form for: ${missing.join(", ")}`).toEqual([]);
    const elsewhere = THE_TWELVE.filter((n) => ENTRIES.get(n)?.node !== "Special Forms");
    expect(elsewhere, `an entry of the twelve outside the node Special Forms: ${elsewhere.join(", ")}`).toEqual([]);
    const lost = THE_FIFTEEN.filter((n) => !ENTRIES.has(n));
    expect(lost, `an entry that was on main is gone: ${lost.join(", ")}`).toEqual([]);
    // EVERY form of the table has an entry of the kind Special Form, save the six that have one of the kind Function
    // (Q-1 of the spec, decided): a form added to the table is seen by the count above, and then, without an entry, here
    const withoutEntry = names.filter((n) => !ENTRIES.has(n)).sort();
    expect(withoutEntry, `a form of the table without an entry of the kind Special Form: ${withoutEntry.join(", ")}`).toEqual(["assert-error", "current-module", "featurep", "provide", "require", "setq"]);
    // each of the twelve says something before its example, and has at least one checked line, as many as CHECKED says
    const noText = THE_TWELVE.filter((n) => !ENTRIES.get(n)!.text.some((l) => l.trim() !== ""));
    expect(noText, `an entry with no text before its example: ${noText.join(", ")}`).toEqual([]);
    expect(Object.keys(CHECKED).sort()).toEqual([...THE_TWELVE].sort());
    const counted = Object.fromEntries(THE_TWELVE.map((n) => [n, ENTRIES.get(n)!.example.filter((l) => outsideStrings(l).checked >= 0).length]));
    expect(counted).toEqual(CHECKED);
  });

  test("the head of each of the twelve entries is the signature the table gives", () => {
    const wrong: string[] = [];
    let compared = 0;
    for (const name of THE_TWELVE) {
      const entry = ENTRIES.get(name);
      if (!entry) continue;
      compared++;
      const ofTheTable = (SPECIAL_FORMS[name]?.description ?? "").split(" — ")[0]!.trim();
      const ofTheManual = `(${name}${entry.args === "" ? "" : ` ${entry.args}`})`;
      if (ofTheManual !== ofTheTable) wrong.push(`${name}: the manual says ${ofTheManual}, the table ${ofTheTable}`);
    }
    expect(compared, "the twelve heads were not all compared").toBe(THE_TWELVE.length);
    expect(wrong).toEqual([]);
  });

  test("every checked line of an example of the twelve gives what the entry says, in a fresh editor for each entry", async () => {
    const wrong: string[] = [];
    const counted: Record<string, number> = {};
    const typed: Record<string, string[]> = {};
    for (const name of THE_TWELVE) {
      const entry = ENTRIES.get(name);
      if (!entry) continue;
      const asynchronous = ASYNC_ONLY.includes(name);
      const fixture = await createEditorFixture();
      try {
        const evaluate = async (form: string): Promise<Gave> => {
          let answer: Answer;
          try {
            answer = (asynchronous ? await fixture.editor.getInterpreter().executeAsync(form) : fixture.editor.getInterpreter().execute(form)) as Answer;
          } catch (e) {
            return { kind: "throw", text: `${(e as Error).name}: ${(e as Error).message}` };
          }
          return answer._tag === "Left"
            ? { kind: "error", text: answer.left?.message ?? "", variant: answer.left?.variant ?? "?" }
            : { kind: "value", text: valueToString(answer.right as TLispValue), type: (answer.right as TLispValue).type };
        };
        // a statement goes on while its parentheses are open (a definition on several lines); a line whose
        // parentheses close ends one. The line that ends it may carry the checked value after `; =>`: the
        // statement is what stands before the mark; the said value, what stands after it
        let buffer: string[] = [];
        const run = async (): Promise<void> => {
          const last = buffer.at(-1)!;
          const { checked } = outsideStrings(last);
          const lines = checked >= 0 ? [...buffer.slice(0, -1), last.slice(0, checked)] : [...buffer];
          const statement = lines.join("\n").trim();
          const said = checked >= 0 ? last.slice(checked + 4).trim() : undefined;
          // two statements on one line are refused, on the last line of a statement on several lines too: the interpreter
          // would run both, and the second would escape its check
          const codeAt = outsideStrings(last).comment;
          const code = last.slice(0, codeAt < 0 ? last.length : codeAt);
          const rest = restAfterFirstForm(checked >= 0 ? code.slice(0, checked) : code, depthOf(buffer.slice(0, -1).join("\n")));
          if (rest.trim() !== "") wrong.push(`${name}: two statements on one line: ${last.trim().slice(0, 90)}`);
          const gave = await evaluate(statement);
          if (said === undefined) {
            // a statement with no checked value is run and must give a value; only a `defvar` may be one
            if (!/^\(defvar\b/.test(statement)) wrong.push(`${name}: a statement with no checked line: ${statement.replace(/\s+/g, " ").slice(0, 110)}`);
            else if (gave.kind !== "value") wrong.push(`${name}: ${statement.replace(/\s+/g, " ").slice(0, 110)} — the code gives ${gave.kind}: ${gave.text}`);
            return;
          }
          counted[name] = (counted[name] ?? 0) + 1;
          (typed[name] ??= []).push(typedOf(gave));
          const asWritten = gave.kind === "value" ? gave.text : `${gave.kind} "${gave.text}"`;
          if (asWritten !== said) wrong.push(`${name}: ${statement.replace(/\s+/g, " ").slice(0, 110)} — the entry says ${said}, the code gives ${asWritten}`);
        };
        for (const line of entry.example) {
          if (/^\s*;;/.test(line)) continue; // prose of the example
          buffer.push(line);
          if (depthOf(buffer.join("\n")) > 0) continue;
          await run();
          buffer = [];
        }
        if (buffer.length > 0) wrong.push(`${name}: a statement of the example does not close: ${buffer.join(" ").slice(0, 80)}`);
      } finally {
        fixture.dispose();
      }
    }
    expect(wrong).toEqual([]);
    expect(counted).toEqual(CHECKED);
    // the types of the answers, by entry, are those pinned (false and nil print alike; the variant of an error is not printed)
    const types = Object.fromEntries(THE_TWELVE.map((n) => [n, typed[n] ?? []]));
    if (WRITE_ANSWERS) {
      writeFileSync(ANSWERS_PATH, `${JSON.stringify(types, Object.keys(types).sort(), 1)}\n`);
      throw new Error(`the types of the answers were written to test/fixtures/tlisp-reference-473/answers.json: read them, commit them, then run without TMAX_473_WRITE_ANSWERS`);
    }
    expect(ANSWERS).toEqual(types);
    // named, as the coach of round 2 asked: the value that stops `and` is the Boolean false in one line and nil in another
    expect(typed["and"]?.[4]).toBe("value:boolean");
    expect(typed["and"]?.[2]).toBe("value:nil");
  }, 120_000);
});
