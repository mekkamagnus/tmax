/**
 * @file json-duplicate-keys.test.ts
 * @description #298 — jsonDuplicateKeys: the keys a JSON text writes twice, each with the
 *   keys that lead to it. JSON.parse keeps the last value of a repeated key, so the reader
 *   built on it (json-read-from-string) cannot show the other; the door of a thread record
 *   asks the text first. A wrong answer here either makes the editor refuse a sound record
 *   (a path that is not there) or lets a record through that it should refuse (a path that
 *   is missed) — so every shape of a sound text is tried, strings with quotes, escapes
 *   and braces in them, and every place a repeated key can hide.
 */
import { describe, expect, test } from "bun:test";
import { jsonDuplicateKeys } from "../../src/core/json-duplicate-keys.ts";

/** Every text tried is JSON first: the function is only meaningful on text JSON.parse took. */
const pathsOf = (text: string): string[][] => {
  JSON.parse(text);
  return jsonDuplicateKeys(text);
};

describe("#298: jsonDuplicateKeys", () => {
  test("a key twice in the top object: its path is the key alone", () => {
    expect(pathsOf('{"a":1,"a":2}')).toEqual([["a"]]);
    expect(pathsOf('{"a":1,"b":2,"a":1}')).toEqual([["a"]]);
    expect(pathsOf('{"a":1,"a":1}')).toEqual([["a"]]);
    expect(pathsOf('{"":1,"":2}')).toEqual([[""]]);
    expect(pathsOf('{"a b":1,"a b":2}')).toEqual([["a b"]]);
    expect(pathsOf('{"backend":"claude","backend":42}')).toEqual([["backend"]]);
    expect(pathsOf('{"backend":42,"backend":"claude"}')).toEqual([["backend"]]);
  });

  test("white space between, and a key three times", () => {
    expect(pathsOf('{\n  "a" : 1,\n\t"a"\t:\r2\n}')).toEqual([["a"]]);
    expect(pathsOf('{"a":1,"b":0,"a":2,"c":3,"a":4}')).toEqual([["a"], ["a"]]);
  });

  test("the same key written with an escape", () => {
    expect(pathsOf('{"a":1,"\\u0061":2}')).toEqual([["a"]]);
    expect(pathsOf('{"a b":1,"a\\u0020b":2}')).toEqual([["a b"]]);
  });

  test("inside a nested value: the path is the keys that lead to it; an array adds nothing", () => {
    expect(pathsOf('{"x":{"a":1,"a":2}}')).toEqual([["x", "a"]]);
    expect(pathsOf('{"x":[{"a":1,"b":2},{"b":1,"b":2}]}')).toEqual([["x", "b"]]);
    expect(pathsOf('[[[{"a":1,"a":2}]]]')).toEqual([["a"]]);
    expect(pathsOf('{"approval-allow-list":[{"tool":"t","tool":"u","scope":"s"}]}')).toEqual([["approval-allow-list", "tool"]]);
    expect(pathsOf('{"a":{"b":{"c":{"d":1,"d":2}}}}')).toEqual([["a", "b", "c", "d"]]);
    expect(pathsOf('{"a":[[{"b":1,"b":2}]],"a":{"c":1}}')).toEqual([["a", "b"], ["a"]]);
  });

  test("sound texts: no key twice", () => {
    for (const text of [
      "{}",
      "[]",
      '{"a":1}',
      '{"a":1,"b":2}',
      '{"a":1,"A":2}',
      '{"a":1,"aa":2}',
      '{"a":{"a":1}}', // the same key in two different objects
      '{"x":{"a":1},"y":{"a":2}}',
      '[{"a":1},{"a":2}]',
      '[1,2,3]',
      '"a string"',
      '"a string: with a colon"',
      "42",
      "true",
      "null",
      '{"a":[]}',
      '{"a":{}}',
      '{"a":[{}],"b":[[]]}',
      '{"a":[[]],"a2":[{}]}',
      '{"k":"v","n":1.5e3,"t":true,"f":false,"z":null}',
      '{"a":[{"x":1},{"x":2}],"b":{"c":{"d":1},"e":{"d":2}}}',
    ]) {
      expect(pathsOf(text), text).toEqual([]);
    }
  });

  test("a string value that looks like JSON, quotes, escapes and backslashes", () => {
    for (const text of [
      '{"a":"{\\"a\\":1,\\"a\\":2}"}', // a string holding an object with a key twice
      '{"a":"\\"quoted\\"", "b":"x"}',
      '{"a":"\\\\", "b":"\\\\"}',
      '{"a":"it\'s \\"here\\"", "b":"and \\\\\\"there\\\\\\""}',
      '{"a":"\\\\\\"","\\\\\\"":"b"}',
      '{"a":"}","b":"{","c":"]","d":"["}',
      '{"a":"\\"","\\"":"b"}',
      '{"url":"https://x.test/a:b","time":"12:30"}',
      '{"emoji":"😀","😀":"emoji"}',
      '{"a":"line\\nbreak\\ttab"}',
      '{"a":"\\u0022:\\u0022","b":": "}',
      '{"a":[["x",1],["x",2]]}',
      '{"a":{"b":["{\\"c\\":1,\\"c\\":2}"]}}',
    ]) {
      expect(pathsOf(text), text).toEqual([]);
    }
    // …and the real thing next to such strings is still found, once per object.
    expect(pathsOf('{"a":"x","text":"not a key: at all","a":"y"}')).toEqual([["a"]]);
    expect(pathsOf('{"a":"{\\"a\\":1}","a":2}')).toEqual([["a"]]);
  });

  test("never throws: an unterminated string, a text that is not JSON, an empty text", () => {
    expect(() => jsonDuplicateKeys('{"a":1,"a":2')).not.toThrow();
    expect(() => jsonDuplicateKeys("")).not.toThrow();
    expect(() => jsonDuplicateKeys("not json at all {{{")).not.toThrow();
    expect(() => jsonDuplicateKeys('{"a":"\\')).not.toThrow();
    expect(jsonDuplicateKeys('{"a":1,"a":2')).toEqual([["a"]]);
  });
});
