#!/usr/bin/env python3
"""r164: the transcript's hot walk gets native primitives.

The r162 review measured r162b's cost: the per-batch log walk
(fikra-thought-rebuild-line-ids — every rebuild, every rendered batch) is
15-30% slower (1,000 lines 260-298 -> 338-357 ms; 6,000 lines 2.22-2.34 ->
2.67-2.69 s): about two thirds the accessor's guards, a third the reader's
filter. Both were T-Lisp loops per event / per line.

Two native primitives beside their T-Lisp reference implementations (the
project's bulk-builtin recipe), with a parity test:
  alist-get              <- fikra-event-get-ref          (per field)
  json-read-event-lines  <- fikra-event-parse-lines-ref  (per line)

Run from the worktree root. Each file is read under its own name, written
the moment its edits are done, and read back with an assert. Parse the
.tlisp result with the REAL parser afterwards.
"""


def swap(text, old, new, label, count=1):
    n = text.count(old)
    assert n == count, "%s: anchor found %d times (expected %d)" % (label, n, count)
    return text.replace(old, new)


# ── 1) src/tlisp/stdlib.ts ────────────────────────────────────────────
STDLIB = "src/tlisp/stdlib.ts"
stdlib = open(STDLIB, encoding="utf-8").read()
stdlib = swap(stdlib, '''/** Wrap a raw TLispValue-returning function into a TLispFunctionImpl */
function raw(fn: (args: TLispValue[]) => TLispValue): (args: TLispValue[]) => Either<AppError, TLispValue> {
  return (args) => Either.right(fn(args));
}
''', '''/** Wrap a raw TLispValue-returning function into a TLispFunctionImpl */
function raw(fn: (args: TLispValue[]) => TLispValue): (args: TLispValue[]) => Either<AppError, TLispValue> {
  return (args) => Either.right(fn(args));
}

/**
 * r164: JSON -> a T-Lisp value, exactly as `json-read-from-string` does it
 * (an object becomes an alist of ("key" value) pairs). The same conversion
 * lives in src/editor/tlisp-api.ts; test/unit/event-bulk-builtins.test.ts
 * compares the two line by line, so they cannot drift unnoticed.
 */
function jsonToTlispValue(val: unknown): TLispValue {
  if (val === null || val === undefined) return createNil();
  if (typeof val === "boolean") return createBoolean(val);
  if (typeof val === "number") return createNumber(val);
  if (typeof val === "string") return createString(val);
  if (Array.isArray(val)) return createList(val.map(jsonToTlispValue));
  if (typeof val === "object") {
    const pairs = Object.entries(val).map(([k, v]) => createList([createString(k), jsonToTlispValue(v)]));
    return createList(pairs);
  }
  return createNil();
}
''', "stdlib converter")

stdlib = swap(stdlib, '''    return createNumber(Math.floor(Number(args[0].value)));
  }));
''', '''    return createNumber(Math.floor(Number(args[0].value)));
  }));

  // r164: a FIELD of an alist in one native call. The transcript walk reads
  // several fields per event, per rendered batch, and a T-Lisp loop per
  // field cost 15-30% of that walk on a long thread. TOTAL, like the
  // T-Lisp reference it replaces (fikra-event-get-ref in
  // src/tlisp/core/fikra/event.tlisp, which stays beside it for the parity
  // test): a non-list alist, a non-pair entry or a non-string key reads as
  // absent. The FIRST matching entry wins.
  interpreter.defineBuiltin("alist-get", raw((args: TLispValue[]) => {
    if (args.length !== 2) {
      throw new Error("alist-get requires exactly 2 arguments: an alist and a key");
    }
    const alist = args[0]!;
    const key = args[1]!;
    if (alist.type !== "list" || key.type !== "string") return createNil();
    const want = String(key.value);
    for (const entry of alist.value as TLispValue[]) {
      if (entry.type !== "list") continue;
      const pair = entry.value as TLispValue[];
      if (pair.length !== 2 || pair[0]!.type !== "string" || String(pair[0]!.value) !== want) continue;
      return pair[1]!;
    }
    return createNil();
  }));

  // r164: JSONL lines -> the events among them, in one native call — the
  // same lines fikra-event-parse-lines-ref keeps, in the same order: a line
  // that does not parse is skipped, and so is one that parses to something
  // other than an event (a non-empty list whose FIRST element is a
  // 2-element list with a string key — the protocol's definition). The
  // check runs on the CONVERTED value, so an array-wrapped object is kept
  // exactly when the reference keeps it.
  interpreter.defineBuiltin("json-read-event-lines", raw((args: TLispValue[]) => {
    if (args.length !== 1 || args[0]!.type !== "list") {
      throw new Error("json-read-event-lines requires exactly 1 argument: a list of strings");
    }
    const out: TLispValue[] = [];
    for (const line of args[0]!.value as TLispValue[]) {
      if (line.type !== "string") continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(line.value));
      } catch {
        continue;
      }
      const event = jsonToTlispValue(parsed);
      if (event.type !== "list") continue;
      const entries = event.value as TLispValue[];
      if (entries.length === 0) continue;
      const first = entries[0]!;
      if (first.type !== "list") continue;
      const pair = first.value as TLispValue[];
      if (pair.length !== 2 || pair[0]!.type !== "string") continue;
      out.push(event);
    }
    return createList(out);
  }));
''', "stdlib builtins")
open(STDLIB, "w", encoding="utf-8").write(stdlib)          # written at once
on_disk = open(STDLIB, encoding="utf-8").read()
assert 'defineBuiltin("alist-get"' in on_disk and 'defineBuiltin("json-read-event-lines"' in on_disk and "function jsonToTlispValue" in on_disk
print("stdlib.ts: written and read back")

# ── 2) src/tlisp/core/fikra/event.tlisp ───────────────────────────────
EVENT = "src/tlisp/core/fikra/event.tlisp"
event = open(EVENT, encoding="utf-8").read()
event = swap(event, '''(defun fikra-event-get (event key)
  "FIELD accessor for alist events — T-Lisp has no assoc builtin.''',
'''(defun fikra-event-get (event key)
  ;; r164: the NATIVE accessor — one call per field. The T-Lisp
  ;; definition below is its reference (test/unit/event-bulk-builtins).
  (alist-get event key))

;; The reference implementation of the accessor above: the same result,
;; field for field, on anything a log line can parse to.
(defun fikra-event-get-ref (event key)
  "FIELD accessor for alist events — T-Lisp has no assoc builtin.''', "accessor")

event = swap(event, '''(defun fikra-event-parse-lines (lines)
  (let ((out (list)))
    (dolist (line lines)
      (let ((e (condition-case nil (json-read-from-string line) (error nil))))
        (if (and (not (null e)) (fikra-event-shape-p e))
          (setq out (cons e out)))))
    (reverse out)))''',
'''(defun fikra-event-parse-lines (lines)
  ;; r164: the NATIVE reader — one call for the whole log. The T-Lisp
  ;; definition below is its reference (test/unit/event-bulk-builtins).
  (json-read-event-lines lines))

;; The reference implementation of the reader above: the same lines kept,
  ;; in the same order.
(defun fikra-event-parse-lines-ref (lines)
  (let ((out (list)))
    (dolist (line lines)
      (let ((e (condition-case nil (json-read-from-string line) (error nil))))
        (if (and (not (null e)) (fikra-event-shape-p e))
          (setq out (cons e out)))))
    (reverse out)))''', "reader")
event = swap(event, "fikra-event-debug-line fikra-event-parse-lines\n",
                    "fikra-event-debug-line fikra-event-parse-lines\n          fikra-event-get-ref fikra-event-parse-lines-ref\n", "exports")
open(EVENT, "w", encoding="utf-8").write(event)            # written at once
on_disk = open(EVENT, encoding="utf-8").read()
assert "(defun fikra-event-get (event key)\n  ;; r164: the NATIVE accessor" in on_disk
assert "(defun fikra-event-parse-lines (lines)\n  ;; r164: the NATIVE reader" in on_disk
assert "fikra-event-get-ref fikra-event-parse-lines-ref" in on_disk
print("event.tlisp: written and read back")

# ── 3) the parity test (a new file) ───────────────────────────────────
TEST = "test/unit/event-bulk-builtins.test.ts"
TEST_SOURCE = open("/tmp/r164-test-source.ts", encoding="utf-8").read()
open(TEST, "w", encoding="utf-8").write(TEST_SOURCE)
assert "json-read-event-lines" in open(TEST, encoding="utf-8").read()
print("event-bulk-builtins.test.ts: written and read back")
print("r164 applied")
