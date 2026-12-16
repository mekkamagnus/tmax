/**
 * @file tlisp-reference-473.test.ts
 * @description #473: the twelve special forms of the interpreter without an entry in the T-Lisp reference
 * (`and`, `or`, `when`, `unless`, `while`, `let*`, `dolist`, `condition-case`, `unwind-protect`,
 * `return-from`, `async-let`, `assert-type`) have one, and the manual cannot lose it quietly.
 *
 * The manual is read from its source, `docs/tmax/tlisp.texinfo` (its `.info` is the build of it, compared by
 * the files that read the `.info`). The names come from the table of the interpreter itself,
 * `SPECIAL_FORMS`: a name added there without an entry is seen here.
 *
 * Rows:
 * - Row 1: the table and the manual. The twelve have an entry `@deffn Special Form NAME`, and it stands in
 *   the node `Special Forms`; the fifteen that had one on `main` `19e14709` still have theirs.
 * - Row 2: the head of each of the twelve is the signature the table gives (what the page of the help shows).
 * - Row 3: every checked line of an example (`FORM  ; => VALUE`, or `; => error "MESSAGE"`) gives what the
 *   entry says, in a fresh editor for each entry, the lines of one example in order. The entry of `async-let`
 *   is run by the asynchronous evaluator: the other one has no such form.
 */

import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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

type Entry = { name: string; args: string; node: string; example: string[] };

/** Every entry `@deffn Special Form NAME args…` of the manual, with the node it stands in and the lines of its examples. */
function specialFormEntries(): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  let node = "";
  let current: Entry | undefined;
  let inExample = false;
  for (const line of TEXINFO.split("\n")) {
    const n = /^@node (.+)$/.exec(line);
    if (n) node = n[1]!.trim();
    const h = /^@deffn Special Form ([^ ]+)(.*)$/.exec(line);
    if (h) {
      current = { name: h[1]!, args: h[2]!.trim(), node, example: [] };
      continue;
    }
    if (/^@end deffn$/.test(line)) {
      if (current) entries.set(current.name, current);
      current = undefined;
      inExample = false;
      continue;
    }
    if (!current) continue;
    if (/^@example$/.test(line)) { inExample = true; continue; }
    if (/^@end example$/.test(line)) { inExample = false; continue; }
    if (inExample) current.example.push(line);
  }
  return entries;
}
const ENTRIES = specialFormEntries();

type Answer = { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: TLispValue };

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
    // each of the twelve says something before its example and has one
    for (const name of THE_TWELVE) expect(ENTRIES.get(name)!.example.filter((l) => l.includes("; =>")).length, `${name}: no checked line`).toBeGreaterThan(0);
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
    let checked = 0;
    for (const name of THE_TWELVE) {
      const entry = ENTRIES.get(name);
      if (!entry) continue;
      const asynchronous = ASYNC_ONLY.includes(name);
      const fixture = await createEditorFixture();
      try {
        const evaluate = async (form: string): Promise<string> => {
          let answer: Answer;
          try {
            answer = (asynchronous ? await fixture.editor.getInterpreter().executeAsync(form) : fixture.editor.getInterpreter().execute(form)) as Answer;
          } catch (e) {
            return `THROW ${(e as Error).name}: ${(e as Error).message}`;
          }
          return answer._tag === "Left" ? `error "${answer.left?.message ?? ""}"` : valueToString(answer.right as TLispValue);
        };
        // a statement goes on while its parentheses are open (a definition on several lines); a line whose
        // parentheses close ends one: with a checked value on that line, or without (a definition, a `defvar`)
        const codeOf = (s: string): string => {
          const at = s.indexOf(";");
          return at < 0 ? s : s.slice(0, at);
        };
        const depthOf = (s: string): number => [...s].reduce((d, c) => (c === "(" ? d + 1 : c === ")" ? d - 1 : d), 0);
        let buffer: string[] = [];
        const run = async (statement: string, said: string | undefined): Promise<void> => {
          const form = said === undefined ? statement : statement.slice(0, statement.lastIndexOf("; =>"));
          const gave = await evaluate(form.trim());
          if (said === undefined) {
            if (gave.startsWith("error") || gave.startsWith("THROW")) wrong.push(`${name}: ${form.replace(/\s+/g, " ")} — the code gives ${gave}`);
            return;
          }
          checked++;
          if (gave !== said) wrong.push(`${name}: ${form.replace(/\s+/g, " ")} — the entry says ${said}, the code gives ${gave}`);
        };
        for (const line of entry.example) {
          if (/^\s*;;/.test(line)) continue; // prose of the example
          buffer.push(line);
          const statement = buffer.join("\n");
          if (depthOf(codeOf(statement)) > 0) continue;
          buffer = [];
          const at = line.indexOf("; =>");
          await run(statement, at < 0 ? undefined : line.slice(at + "; =>".length).trim());
        }
        if (buffer.length > 0) wrong.push(`${name}: a statement of the example does not close: ${buffer.join(" ").slice(0, 80)}`);
      } finally {
        fixture.dispose();
      }
    }
    expect(wrong).toEqual([]);
    expect(checked).toBeGreaterThan(40);
  }, 120_000);
});
