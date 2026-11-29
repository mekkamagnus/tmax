/**
 * @file json-keeping-duplicates.test.ts
 * @description #298 — parseJsonKeepingDuplicates: JSON read whole, every member of an
 *   object kept. JSON.parse keeps the last member of a repeated key, so the plain reader
 *   cannot show a record with a field twice; the door of a thread record reads its text
 *   with this reader instead.
 *
 *   Two things have to hold, and each has its half of this file:
 *   - THE SAME READING AS JSON.parse where the text has no repeated key. A difference
 *     would make the door take a record for something it is not — or refuse a sound one.
 *     Every text of the corpus, and five hundred generated ones, are read both ways and
 *     compared member for member (keys sorted, so the order of keys cannot hide a
 *     difference).
 *   - EVERY MEMBER KEPT where a key is written twice, in the order of the text.
 */
import { describe, expect, test } from "bun:test";
import { JsonMembers, parseJsonKeepingDuplicates } from "../../src/core/json-keeping-duplicates.ts";

/** A value as JSON.parse gives it, as a text with its keys sorted at every level. */
const canonicalOfParsed = (value: unknown): string => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalOfParsed).join(",")}]`;
  const object = value as Record<string, unknown>;
  return `{${Object.keys(object).sort().map((key) => `${JSON.stringify(key)}:${canonicalOfParsed(object[key])}`).join(",")}}`;
};

/** A value read whole, as JSON.parse would read the same text: the last member of a
 *  repeated key is the one that counts. */
const canonicalOfWhole = (value: unknown): string => {
  if (value instanceof JsonMembers) {
    const last = new Map<string, unknown>();
    for (const [key, member] of value.members) last.set(key, member);
    return `{${[...last.keys()].sort().map((key) => `${JSON.stringify(key)}:${canonicalOfWhole(last.get(key))}`).join(",")}}`;
  }
  if (Array.isArray(value)) return `[${value.map(canonicalOfWhole).join(",")}]`;
  return JSON.stringify(value);
};

/** Whether the whole reader reads the text as JSON.parse does. */
const readsTheSame = (text: string): boolean => canonicalOfParsed(JSON.parse(text)) === canonicalOfWhole(parseJsonKeepingDuplicates(text));

/** A value read whole as plain data: an object is a list of its (key value) pairs. */
const toPlain = (value: unknown): unknown =>
  value instanceof JsonMembers ? value.members.map(([key, member]) => [key, toPlain(member)])
    : Array.isArray(value) ? value.map(toPlain)
      : value;

/** The members of an object read whole, each as "key=value" (a nested value as JSON). */
const membersOf = (text: string): string[] => {
  const whole = parseJsonKeepingDuplicates(text) as JsonMembers;
  return whole.members.map(([key, member]) => `${key}=${JSON.stringify(member)}`);
};

describe("#298: parseJsonKeepingDuplicates reads as JSON.parse does", () => {
  const corpus: string[] = [
    // scalars
    "null",
    "true",
    "false",
    "0",
    "-0",
    "1",
    "-1",
    "1.5",
    "-1.5e3",
    "1E+2",
    "1e-3",
    "0.0000000000000000000001",
    "123456789012345678901234567890",
    '""',
    '"a"',
    '"a b"',
    '"\\""',
    '"\\\\"',
    '"\\/"',
    '"\\b\\f\\n\\r\\t"',
    '"\\u0041\\u00e9\\u4e2d"',
    '"\\ud83d\\ude00"', // an emoji as a surrogate pair
    '"\\ud800"', // a lone surrogate
    '"\\\\\\""',
    '"\\u0022:\\u0022"',
    JSON.stringify('{"a":1,"a":2}'), // a string holding an object with a key twice
    '" \\n "',
    // empty containers
    "{}",
    "[]",
    '{"a":{}}',
    '{"a":[]}',
    "[{}]",
    "[[]]",
    '{"a":[{}],"b":[[]]}',
    // objects and arrays, nested
    '{"a":1}',
    '{"a":1,"b":2}',
    '{"b":2,"a":1}',
    '{"a":{"a":1}}',
    '{"a":{"b":{"c":{"d":[1,{"e":null}]}}}}',
    '{"a":[1,[2,[3,[4]]]]}',
    '[{"a":1},{"a":2}]',
    '{"a":[{"x":1},{"y":[{"z":[true,false]}]}]}',
    // keys that a plain object orders its own way
    '{"1":"one","b":2,"-1":"minus","0":0,"a":1,"01":"zero one"}',
    '{"__proto__":{"x":1}}',
    '{"constructor":1,"toString":2,"hasOwnProperty":3}',
    '{"":1," ":2,"a b":3,"\\u0061":4}',
    '{"😀":"emoji","ä":"umlaut"}',
    // white space in every place it may be
    ' { \n\t"a"\r : 1 ,\n "b" : [ 1 , 2 ] } ',
    '[\n  1 ,\r\n  2\n]',
    '{ "a" : { "b" : { } } , "c" : [ ] }',
    // values that look like structure
    '{"url":"https://x.test/a:b","time":"12:30","re":"[a-z]{2,}"}',
    '{"a":",","b":":","c":"}","d":"{","e":"]","f":"["}',
    '{"text":"not a key: at all","x":"{\\"a\\":1,\\"a\\":2}"}',
    // repeated keys: the reading must still be that of JSON.parse (the last one)
    '{"a":1,"a":2}',
    '{"a":{"b":1,"b":2},"a":3}',
    '{"backend":42,"backend":"claude"}',
    '{"approval-allow-list":[{"tool":"t","tool":"u","scope":"s"}]}',
  ];

  test("every text of the corpus is JSON (a text that is not would prove nothing)", () => {
    const notJson = corpus.filter((text) => {
      try {
        JSON.parse(text);
        return false;
      } catch {
        return true;
      }
    });
    expect(notJson).toEqual([]);
  });

  test("the corpus, both ways", () => {
    for (const text of corpus) {
      expect(readsTheSame(text), text).toBe(true);
    }
  });

  test("five hundred generated texts, both ways", () => {
    // A small deterministic generator: the same five hundred texts every time.
    let seed = 298;
    const next = (bound: number): number => {
      seed = (seed * 48271) % 2147483647;
      return Math.floor(seed / 2147483647 * bound);
    };
    const scalars = (): unknown => {
      const which = next(8);
      if (which === 0) return null;
      if (which === 1) return true;
      if (which === 2) return false;
      if (which === 3) return next(1000) - 500;
      if (which === 4) return (next(1000) - 500) / (next(9) + 1);
      if (which === 5) return `s${next(100)} "q" \\ / \n \u4e2d \ud83d\ude00`;
      if (which === 6) return ["a", "b\\\"c", "\u0000"][next(3)];
      return next(2) === 0 ? "" : "x".repeat(next(5));
    };
    const keys = ["a", "b", "1", "10", "", " ", "\\u0041", '"', "__proto__", "k l", "\u00e9", "01"];
    const value = (depth: number): unknown => {
      if (depth <= 0 || next(3) === 0) return scalars();
      if (next(2) === 0) {
        const items: unknown[] = [];
        for (let k = next(4); k > 0; k -= 1) items.push(value(depth - 1));
        return items;
      }
      const object: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
      for (let k = next(5); k > 0; k -= 1) object[keys[next(keys.length)]!] = value(depth - 1);
      return object;
    };
    for (let n = 0; n < 500; n += 1) {
      const text = JSON.stringify(value(4));
      expect(readsTheSame(text), text).toBe(true);
    }
  });

  test("a value is the one JSON.parse gives: numbers of every form, strings with escapes", () => {
    expect(parseJsonKeepingDuplicates("-0")).toBe(JSON.parse("-0"));
    expect(Object.is(parseJsonKeepingDuplicates("-0"), -0)).toBe(true);
    expect(parseJsonKeepingDuplicates("1e400")).toBe(JSON.parse("1e400"));
    expect(parseJsonKeepingDuplicates('"\\ud83d\\ude00"')).toBe("😀");
    expect(parseJsonKeepingDuplicates('"\\ud800"')).toBe(JSON.parse('"\\ud800"'));
    expect(parseJsonKeepingDuplicates('"\\u0041\\u00e9\\u4e2d"')).toBe("Aé中");
  });
});

describe("#298: parseJsonKeepingDuplicates keeps every member", () => {
  test("a key written twice is two members, in the order of the text", () => {
    expect(membersOf('{"a":1,"a":2}')).toEqual(["a=1", "a=2"]);
    expect(membersOf('{"backend":42,"backend":"claude"}')).toEqual(['backend=42', 'backend="claude"']);
    expect(membersOf('{"backend":"claude","backend":42}')).toEqual(['backend="claude"', "backend=42"]);
    expect(membersOf('{"a":1,"b":2,"a":3,"a":4}')).toEqual(["a=1", "b=2", "a=3", "a=4"]);
    expect(membersOf('{"a":null,"a":"x"}')).toEqual(["a=null", 'a="x"']);
    expect(membersOf('{"a":false,"a":true}')).toEqual(["a=false", "a=true"]);
  });

  test("the same key written with an escape", () => {
    expect(membersOf('{"a":1,"\\u0061":2}')).toEqual(["a=1", "a=2"]);
    expect(membersOf('{"a b":1,"a\\u0020b":2}')).toEqual(["a b=1", "a b=2"]);
  });

  test("inside a nested object, inside an array, and with white space", () => {
    expect(toPlain(parseJsonKeepingDuplicates('{"x":{"a":1,"a":2}}'))).toEqual([["x", [["a", 1], ["a", 2]]]]);
    expect(toPlain(parseJsonKeepingDuplicates('{"x":[{"b":1,"b":2}]}'))).toEqual([["x", [[["b", 1], ["b", 2]]]]]);
    expect(membersOf('{\n  "a" : 1,\n\t"a"\t:\r2\n}')).toEqual(["a=1", "a=2"]);
    expect(toPlain(parseJsonKeepingDuplicates('{"approval-allow-list":[{"tool":"t","tool":"u","scope":"s"}]}')))
      .toEqual([["approval-allow-list", [[["tool", "t"], ["tool", "u"], ["scope", "s"]]]]]);
  });

  test("an object is its members; an array is an array — the two are not confused", () => {
    expect(parseJsonKeepingDuplicates("{}") instanceof JsonMembers).toBe(true);
    expect((parseJsonKeepingDuplicates("{}") as JsonMembers).members).toEqual([]);
    expect(parseJsonKeepingDuplicates("[]")).toEqual([]);
    expect(parseJsonKeepingDuplicates('[["a",1]]')).toEqual([["a", 1]]);
    expect(parseJsonKeepingDuplicates('[["a",1]]') instanceof JsonMembers).toBe(false);
    expect(toPlain(parseJsonKeepingDuplicates('{"a":[["x",1]],"b":{"x":1}}'))).toEqual([["a", [["x", 1]]], ["b", [["x", 1]]]]);
    const inner = parseJsonKeepingDuplicates('{"b":{"x":1}}') as JsonMembers;
    expect(inner.members[0]![1] instanceof JsonMembers).toBe(true);
    expect((inner.members[0]![1] as JsonMembers).members).toEqual([["x", 1]]);
    // …and an array of pairs under the top is an array, not an object.
    expect(toPlain(parseJsonKeepingDuplicates('[["id","main"],["backend","claude"]]'))).toEqual([["id", "main"], ["backend", "claude"]]);
  });

  test("a value nested deeper than a conversion can walk throws (the primitive answers a marker for it); a depth it can walk reads like JSON.parse", () => {
    const within = `${"[".repeat(200)}${"]".repeat(200)}`;
    expect(readsTheSame(within)).toBe(true);
    expect(readsTheSame(`{"a":${within}}`)).toBe(true);
    const beyond = `${"[".repeat(100_000)}${"]".repeat(100_000)}`;
    JSON.parse(beyond); // the parser accepts it
    expect(() => parseJsonKeepingDuplicates(beyond)).toThrow();
  });

  test("the order of the text is kept", () => {
    expect(membersOf('{"z":1,"a":2,"m":3}')).toEqual(["z=1", "a=2", "m=3"]);
  });
});
