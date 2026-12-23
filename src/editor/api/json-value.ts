/**
 * @file json-value.ts
 * @description A value of T-Lisp as JSON, the way `json-encode` writes it. Read by `json-encode` and by
 * `json-edit-file` (the value an edit appends to a file). Mechanism only.
 */

import type { TLispValue } from "../../tlisp/types.ts";

/**
 * A value of T-Lisp as JSON: an alist of ("key" x) pairs is an object (and so is a hashmap with string keys); any
 * other list is an array. A list is an object iff it is non-empty and every element is a ("key" x) pair — so an
 * EMPTY list is an array, and a file of a person read back through the reader of T-Lisp does not come home: `{}`,
 * `[]` and an array of pairs change kind. (That is why a file is edited by `json-edit-file`, never rewritten from
 * what the reader answered.)
 */
export function tlispToJson(val: TLispValue): unknown {
  switch (val.type) {
    case 'nil':
      return null;
    case 'boolean':
      return val.value === true;
    case 'number':
      return Number(val.value);
    case 'string':
      return String(val.value);
    case 'symbol':
      // t / nil in symbol form map to JSON booleans; other symbols
      // encode as their name (a pragmatic choice for tag enums).
      if (val.value === 't') return true;
      if (val.value === 'nil') return false;
      return String(val.value);
    case 'hashmap': {
      const obj: Record<string, unknown> = {};
      for (const [k, v] of (val.value as Map<string, TLispValue>).entries()) {
        obj[String(k)] = tlispToJson(v);
      }
      return obj;
    }
    case 'list': {
      const items = val.value as TLispValue[];
      const isObject = items.length > 0 && items.every(
        (item) =>
          item.type === 'list' &&
          (item.value as TLispValue[]).length === 2 &&
          (item.value as TLispValue[])[0]!.type === 'string'
      );
      if (isObject) {
        const obj: Record<string, unknown> = {};
        for (const item of items) {
          const [k, v] = item.value as TLispValue[];
          obj[String(k!.value)] = tlispToJson(v!);
        }
        return obj;
      }
      return items.map(tlispToJson);
    }
    default:
      return null;
  }
}
