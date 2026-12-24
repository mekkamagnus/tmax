/**
 * @file json-file-edit.ts
 * @description Edits a JSON file by structural edits and writes it back with every other value as it was. The
 * reader of T-Lisp (`json-read-from-string`) makes `{}` and `[]` one empty list, and an array of pairs an object
 * on the way back through `json-encode`: a file of a person is never written again through it. WHICH edits are
 * made is decided in T-Lisp; this applies them. Mechanism only: nothing here knows a hook, an agent or an event.
 *
 * Provides: applyJsonEdits (pure: a text in, a text out), readJsonEdits (the edits as T-Lisp hands them).
 */

import type { TLispValue } from "../../tlisp/types.ts";

/** One structural edit. `at` is the path of an ARRAY in the document: a string is a key of an object, a number an index of an array. */
export type JsonEdit =
  | { op: "append"; at: (string | number)[]; value: unknown }
  | { op: "remove"; at: (string | number)[]; index: number };

export type JsonEditAnswer = { ok: true; text: string; changed: boolean } | { ok: false; reason: string };

/** What a value is, for a refusal. */
const kindOf = (value: unknown): string => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  return `a ${typeof value}`;
};

/** The text of a JSON document as a value. A blank text is an empty document. */
const documentOf = (text: string): { ok: true; doc: unknown } | { ok: false; reason: string } => {
  if (text.trim() === "") return { ok: true, doc: {} };
  try {
    return { ok: true, doc: JSON.parse(text) };
  } catch (error) {
    return { ok: false, reason: `is not JSON (${error instanceof Error ? error.message : String(error)})` };
  }
};

/**
 * The array of DOC at PATH. When `make` is true, an object or an array that is missing on the way is made; when it
 * is false, a missing one is a refusal. A value of another kind on the way is always a refusal.
 */
const arrayAt = (doc: unknown, path: (string | number)[], make: boolean): { ok: true; array: unknown[] } | { ok: false; reason: string } => {
  if (path.length === 0) return { ok: false, reason: "names no path" };
  const shown = path.map((key) => (typeof key === "number" ? `[${key}]` : `"${String(key)}"`)).join(" ");
  let node: unknown = doc;
  for (let at = 0; at < path.length; at++) {
    const key = path[at]!;
    const last = at === path.length - 1;
    if (typeof key === "number") {
      if (!Array.isArray(node)) return { ok: false, reason: `the path ${shown} meets ${kindOf(node)} where an array was needed at [${key}]` };
      if (!Number.isInteger(key) || key < 0 || key >= node.length) return { ok: false, reason: `there is no element at [${key}] on the path ${shown}` };
      node = node[key];
    } else {
      if (node === null || typeof node !== "object" || Array.isArray(node)) return { ok: false, reason: `the path ${shown} meets ${kindOf(node)} where an object was needed at "${key}"` };
      const record = node as Record<string, unknown>;
      let next = record[key];
      if (next === undefined) {
        if (!make) return { ok: false, reason: `there is nothing at "${key}" on the path ${shown}` };
        // on the way an object is made; at the end of the path the array itself is
        next = last ? [] : {};
        record[key] = next;
      }
      node = next;
    }
    if (last) {
      if (!Array.isArray(node)) return { ok: false, reason: `the value at ${shown} is not an array: it is ${kindOf(node)}` };
      return { ok: true, array: node };
    }
  }
  return { ok: false, reason: `names no path` };
};

/**
 * The text of a JSON document with EDITS applied: every edit in its order, each to the array at its path. Nothing
 * is written here. A document that is not JSON, an edit that meets a value of another kind or an index that is not
 * there is a refusal: the text that came in is the text to keep.
 */
export const applyJsonEdits = (text: string, edits: readonly JsonEdit[]): JsonEditAnswer => {
  const read = documentOf(text);
  if (!read.ok) return { ok: false, reason: read.reason };
  const before = JSON.stringify(read.doc);
  for (const edit of edits) {
    const found = arrayAt(read.doc, edit.at, edit.op === "append");
    if (!found.ok) return { ok: false, reason: `an edit ${found.reason}` };
    if (edit.op === "append") found.array.push(edit.value);
    else {
      if (!Number.isInteger(edit.index) || edit.index < 0 || edit.index >= found.array.length) return { ok: false, reason: `an edit would remove the element at index ${edit.index} of ${edit.at.map(String).join(".")} and there is none` };
      found.array.splice(edit.index, 1);
    }
  }
  const after = JSON.stringify(read.doc);
  // the indentation of the file itself (two spaces when it has none): a file a person wrote with four spaces or
  // with tabs keeps them, and its lines outside the arrays that changed keep their bytes
  return { ok: true, text: `${JSON.stringify(read.doc, null, indentOf(text))}\n`, changed: before !== after };
};

/**
 * The indentation of a JSON text: the blanks that begin its first indented line. Two spaces when no line is
 * indented (a file on one line, or empty) or when the blanks are longer than a writer of JSON repeats (ten).
 */
const indentOf = (text: string): string => {
  const blanks = /^([ \t]+)\S/m.exec(text)?.[1] ?? "";
  return blanks.length === 0 || blanks.length > 10 ? "  " : blanks;
};

/** What an edit says of KEY: the values that follow its name in the edit, or undefined when it says nothing. */
const saidOf = (edit: TLispValue, key: string): TLispValue[] | undefined => {
  if (edit.type !== "list" || !Array.isArray(edit.value)) return undefined;
  for (const entry of edit.value) {
    const items = entry.type === "list" ? (entry.value as TLispValue[]) : [];
    if (items[0]?.type === "string" && items[0].value === key) return items.slice(1);
  }
  return undefined;
};

const refused = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

/**
 * The edits as T-Lisp hands them: a list of alists. An edit `(("op" "append") ("at" KEYS…) ("value" V))` appends V
 * (a value of T-Lisp, turned to JSON as `json-encode` does) to the array at KEYS; an edit
 * `(("op" "remove") ("at" KEYS…) ("index" N))` removes the element at N of the array at KEYS. A key of KEYS is a
 * string (a key of an object) or a whole number (an index of an array). Answers the edits, or the reason they are
 * refused.
 */
export const readJsonEdits = (value: TLispValue, toJson: (value: TLispValue) => unknown): { ok: true; edits: JsonEdit[] } | { ok: false; reason: string } => {
  if (value.type !== "list") return refused("the edits are no list");
  const edits: JsonEdit[] = [];
  for (const raw of value.value as TLispValue[]) {
    const op = saidOf(raw, "op")?.[0];
    const named = op?.type === "string" ? String(op.value) : "";
    if (named !== "append" && named !== "remove") return refused(`an edit names no op that is known ("append" or "remove"): ${named === "" ? "none" : named}`);
    const keys = saidOf(raw, "at") ?? [];
    if (keys.length === 0) return refused(`an edit of "${named}" names no path ("at")`);
    const path: (string | number)[] = [];
    for (const key of keys) {
      if (key.type === "string") path.push(String(key.value));
      else if (key.type === "number" && Number.isInteger(Number(key.value))) path.push(Number(key.value));
      else return refused("an edit names a path by something else than a string or a whole number");
    }
    if (named === "append") {
      const entry = saidOf(raw, "value")?.[0];
      if (entry === undefined) return refused(`an edit of "append" carries no value`);
      edits.push({ op: "append", at: path, value: toJson(entry) });
    } else {
      const index = saidOf(raw, "index")?.[0];
      if (index?.type !== "number" || !Number.isInteger(Number(index.value))) return refused(`an edit of "remove" carries no whole number as its index`);
      edits.push({ op: "remove", at: path, index: Number(index.value) });
    }
  }
  return { ok: true, edits };
};
