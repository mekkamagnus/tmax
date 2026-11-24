// r164 — the transcript's hot walk reads events through two NATIVE
// primitives, each beside the T-Lisp implementation it replaced. This file
// keeps each pair honest: the same result, line for line and field for
// field, and the native one faster by a wide enough margin that the swap
// cannot have been for nothing. (The cost that motivated it: the walk ran
// 15-30% slower once the T-Lisp accessor and reader grew total — about two
// thirds the accessor, a third the reader.)
import { describe, expect, test } from "bun:test";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
const e = (editor: Editor, expr: string) => executeTlisp(editor, expr);
const hex = (s: string) => Buffer.from(s, "utf8").toString("hex");
// The lines go in through hex: the reader leaves backslash escapes intact
// in string literals, and a JSON line is made of them.
const L = (lines: string[]) => `(list ${lines.map((l) => `(hex-decode "${hex(l)}")`).join(" ")})`;

// A log's worth of shapes: real events, the malformed-later-entry forms
// the total accessor exists for, and what a line can parse to that is not
// an event.
const LINES: string[] = [
  JSON.stringify({ kind: "tool-call", tool: "buffer-edit", summary: "a.txt @3", act: "1-1", preview: "+ a\n- b" }),
  JSON.stringify({ kind: "checkpoint-ready", ref: "refs/fikra/main/1-a2", sha: "x", act: "1-1", stage: "post" }),
  JSON.stringify({ kind: "tool-result", ok: null, summary: "wrote a.txt" }),
  JSON.stringify({ kind: "text-delta", speaker: "assistant", text: "line1\nline2 \"quoted\" \\ back" }),
  JSON.stringify({ kind: "turn-start", turn: 3, backend: "ollama", mode: "" }),
  JSON.stringify({ kind: "turn-end", status: "completed", turn: 3 }),
  JSON.stringify({ kind: "x", nested: { a: [1, 2, { b: null }, [3, "x"]], c: true, d: -0 }, e: 1e400 }),
  JSON.stringify([["kind", "tool-call"], [3, "y"]]),
  JSON.stringify([["kind", "tool-call"], ["summary", null]]),
  '{"kind":"a","kind":"b"}',
  '{"kind":"tool-call","summary":"é ü \\u00e9 \\n \\t \\\\ \\""}',
  JSON.stringify({ kind: 42 }),
  JSON.stringify({ kind: null }),
  JSON.stringify({ kind: [1] }),
  JSON.stringify({ kind: { a: 1 } }),
  JSON.stringify({ kind: "tool-call", tool: "bash", summary: null, ok: false }),
  '[{"kind":"tool-call","tool":"bash"}]',
  '[{"kind":"tool-call"}]',
  '[["kind"],["x"]]',
  '[["kind","a"],["x","y"]]',
  '[[3,"x"]]',
  '[["kind",null]]',
  "42",
  '"hello"',
  "true",
  "false",
  "null",
  "-0",
  "1e400",
  "[]",
  "{}",
  "",
  " ",
  "\t",
  "[1,2,3]",
  "[[[1]]]",
  "not json at all",
  '{"kind":',
  '﻿{"kind":"tool-call"}',
];
const KEYS = ["kind", "tool", "summary", "act", "stage", "ref", "nope"];
const JUNK = ["42", '"hello"', "true", "null", "[]", "{}", "", " ", '[{"kind":"tool-call"}]', "[[3,\"x\"]]"];

const armedEditor = async (): Promise<Editor> => {
  const ed = await createStartedEditor("");
  e(ed, "(require-module fikra/event)");
  return ed;
};

describe("r164: the transcript's native primitives beside their T-Lisp references", () => {
  test("the reader keeps the same lines, in the same order", async () => {
    const ed = await armedEditor();
    const whole = String(e(ed, `(equal (fikra/event/fikra-event-parse-lines ${L(LINES)}) (fikra/event/fikra-event-parse-lines-ref ${L(LINES)}))`).value);
    expect(whole).toBe("t");
    // …and line by line: one difference anywhere in a long list is easy
    // to miss, and this names the line.
    for (const line of LINES) {
      expect(String(e(ed, `(equal (fikra/event/fikra-event-parse-lines ${L([line])}) (fikra/event/fikra-event-parse-lines-ref ${L([line])}))`).value)).toBe("t");
    }
  }, 60000);

  test("something is kept at all, and junk is not (the parity is not two empty lists)", async () => {
    const ed = await armedEditor();
    const kept = Number(e(ed, `(length (fikra/event/fikra-event-parse-lines ${L(LINES)}))`).value);
    expect(kept).toBeGreaterThan(10);
    for (const junk of JUNK) {
      expect(Number(e(ed, `(length (fikra/event/fikra-event-parse-lines ${L([junk])}))`).value)).toBe(0);
    }
  }, 60000);

  test("the accessor agrees with its reference on every field of every event", async () => {
    const ed = await armedEditor();
    // One `and` over every position x key (a position past the kept
    // events reads as absent in both).
    const forms: string[] = [];
    for (let i = 0; i < LINES.length; i++) {
      for (const key of KEYS) {
        forms.push(`(equal (alist-get (nth ${i} evs) "${key}") (fikra/event/fikra-event-get-ref (nth ${i} evs) "${key}"))`);
      }
    }
    expect(String(e(ed, `(let ((evs (fikra/event/fikra-event-parse-lines ${L(LINES)}))) (and ${forms.join(" ")}))`).value)).toBe("t");
  }, 60000);

  test("the stdlib's converter is json-read-from-string's, for every kept line", async () => {
    const ed = await armedEditor();
    // jsonToTlispValue (src/tlisp/stdlib.ts) is a copy of the conversion in
    // src/editor/tlisp-api.ts. A kept line converts through both here.
    const forms = LINES.map((line) => `(if (> (length (fikra/event/fikra-event-parse-lines-ref ${L([line])})) 0)
                                          (equal (car (json-read-event-lines ${L([line])})) (json-read-from-string ${L([line])}))
                                          t)`);
    expect(String(e(ed, `(and ${forms.join(" ")})`).value)).toBe("t");
  }, 60000);

  test("the accessor is total — nothing a line can parse to makes it throw; the first match wins", async () => {
    const ed = await armedEditor();
    for (const expr of [
      '(null (alist-get 42 "kind"))',
      '(null (alist-get "hello" "kind"))',
      '(null (alist-get t "kind"))',
      '(null (alist-get nil "kind"))',
      '(null (alist-get (list (list 3 "x")) "kind"))',
      '(null (alist-get (list (list "kind")) "kind"))',
      '(null (alist-get (list (list "kind" "x")) 42))', // a non-string key reads as absent (the reference throws for one)
    ]) {
      expect(String(e(ed, expr).value)).toBe("t");
    }
    expect(String(e(ed, '(alist-get (list (list "kind" "x") (list "kind" "y")) "kind")').value)).toBe("x");
    expect(String(e(ed, '(alist-get (list (list "a" 1) (list "b" 2) (list "c" 3)) "b")').value)).toBe("2");
  }, 60000);

  test("the native pair is far faster than its references (relative — the host's speed cancels)", async () => {
    const ed = await armedEditor();
    const bulk = LINES.filter((l) => l.startsWith("{") && l.includes('"kind":"') && !l.includes('42')).slice(0, 6);
    const many = Array.from({ length: 800 }, (_, i) => bulk[i % bulk.length]!);
    // Field reads through an accumulator (tail-recursive), one pass over
    // all events x three fields.
    for (const [name, fn] of [["native", "alist-get"], ["reference", "fikra/event/fikra-event-get-ref"]] as const) {
      e(ed, `(defun r164-sum-${name} (evs acc) (if (null evs) acc (r164-sum-${name} (cdr evs) (+ acc (length (${fn} (car evs) "kind")) (length (${fn} (car evs) "tool")) (length (${fn} (car evs) "summary"))))))`);
    }
    const time = (expr: string): number => {
      const t0 = performance.now();
      e(ed, expr);
      return performance.now() - t0;
    };
    const best = (expr: string): number => Math.min(time(expr), time(expr), time(expr));
    // Warm every path once; the expressions are built once so that their
    // parse cost is the same on both sides.
    const evsRef = `(fikra/event/fikra-event-parse-lines-ref ${L(many)})`;
    const evsNat = `(fikra/event/fikra-event-parse-lines ${L(many)})`;
    time(`(length ${evsRef})`);
    time(`(length ${evsNat})`);
    const readerRef = best(`(length ${evsRef})`);
    const readerNat = best(`(length ${evsNat})`);
    console.log(`R164-PERF reader   800 lines: reference ${readerRef.toFixed(1)} ms, native ${readerNat.toFixed(1)} ms`);
    expect(readerNat * 4).toBeLessThan(readerRef);
    const fieldsRef = best(`(r164-sum-reference ${evsRef} 0)`);
    const fieldsNat = best(`(r164-sum-native ${evsNat} 0)`);
    console.log(`R164-PERF accessor 800 events x 3 fields: reference ${fieldsRef.toFixed(1)} ms, native ${fieldsNat.toFixed(1)} ms`);
    expect(fieldsNat * 4).toBeLessThan(fieldsRef);
  }, 120000);
});
