/**
 * @file terminal-keys.test.ts
 * @description SPEC-365 (landing 1) C4 — the table from a key to the bytes a
 *   terminal takes. It was in the handler of the terminal mode only; it is in
 *   one place, and the keyboard and the primitive `shell-send-key` read it.
 *
 *   The expected bytes are written here as literals, and never taken from
 *   the table under test: a named key is asked with a raw key that is NOT
 *   its bytes, so an answer that returns what it was given fails.
 *   @see docs/specs/SPEC-365-terminal-calls.md, section 5.2
 */

import { describe, expect, test } from "bun:test";
import { Either } from "../../src/utils/task-either.ts";
import type { TerminalManager } from "../../src/core/terminal-manager.ts";
import { keyToPtyBytes } from "../../src/editor/handlers/terminal-keys.ts";
import { createShellOps, keyBytesOrError, keyName } from "../../src/editor/api/shell-ops.ts";
import { createString } from "../../src/tlisp/values.ts";

/** Every named key of the table and its bytes, as literals. */
const TABLE: ReadonlyArray<readonly [name: string, bytes: string]> = [
  ["Enter", "\r"],
  ["Backspace", "\x7f"],
  ["Tab", "\t"],
  ["Escape", "\x1b"],
  ["Up", "\x1b[A"],
  ["Down", "\x1b[B"],
  ["Right", "\x1b[C"],
  ["Left", "\x1b[D"],
  ["Home", "\x1b[H"],
  ["End", "\x1b[F"],
  ["PageUp", "\x1b[5~"],
  ["PageDown", "\x1b[6~"],
  ["Delete", "\x1b[3~"],
  ["C-c", "\x03"],
  ["C-d", "\x04"],
  ["C-z", "\x1a"],
  ["C-l", "\x0c"],
  ["C-a", "\x01"],
  ["C-e", "\x05"],
  ["C-k", "\x0b"],
  ["C-u", "\x15"],
  ["C-w", "\x17"],
  ["C-r", "\x12"],
  ["C-s", "\x13"],
  ["C-n", "\x0e"],
  ["C-p", "\x10"],
  ["C-f", "\x06"],
  ["C-b", "\x02"],
  ["C-g", "\x07"],
  ["C-v", "\x16"],
  // #399: an Alt key is Escape and the byte, as a terminal sends the chord.
  ["M-x", "\x1bx"],
  ["M-1", "\x1b1"],
];

/** The bytes the primitive `shell-send-key` writes, by a stub manager that writes nothing and remembers everything. */
function stubOf() {
  const written: Array<{ id: string; data: string }> = [];
  const manager = {
    get: (id: string) => (id === "term-aaaaaaaa" ? { owner: "call" } : id === "OF-THE-FRAME" ? { owner: { frame: "frame-1" } } : undefined),
    write: (id: string, data: string) => { written.push({ id, data }); },
  } as unknown as TerminalManager;
  return { written, ops: createShellOps(manager) };
}

const string = (value: string) => createString(value);

describe("SPEC-365 — the bytes of a key", () => {
  test.each(TABLE)("the keyboard sends %j as its bytes, asked with a raw key that is not those bytes", (name, bytes) => {
    expect(keyToPtyBytes(name, name)).toBe(bytes);
    expect(keyToPtyBytes(name, "not-the-bytes")).toBe(bytes);
    // A key also comes as `keypress` gives it (a control character): the name is found again.
    if (bytes.length === 1 && bytes.charCodeAt(0) < 32) {
      expect(keyToPtyBytes(keyName(bytes), bytes)).toBe(bytes);
    }
  });

  test("a chord outside the list, a to z, gives its control byte; C-\\ gives none", () => {
    expect(keyToPtyBytes("C-t", "C-t")).toBe("\x14");
    // C-\\ is the key that leaves the terminal mode at the keyboard: the table has no byte for it.
    expect(keyToPtyBytes("C-\\", "C-\\")).toBeNull();
  });

  test("a key of text is sent as it is, an emoji too", () => {
    expect(keyToPtyBytes("y", "y")).toBe("y");
    expect(keyToPtyBytes("é", "é")).toBe("é");
    expect(keyToPtyBytes("😀", "😀")).toBe("😀");
    expect(keyToPtyBytes(" ", " ")).toBe(" ");
  });

  test("a key nobody knows gives null: nothing is sent, and no byte is invented", () => {
    expect(keyToPtyBytes("Not-A-Key", "Not-A-Key")).toBeNull();
    expect(keyToPtyBytes("Space", "Space")).toBeNull();
    // Text is ONE character: a string of several is not a key.
    expect(keyToPtyBytes("ab", "ab")).toBeNull();
    expect(keyToPtyBytes("y ", "y ")).toBeNull();
    expect(keyToPtyBytes("", "")).toBeNull();
    expect(keyToPtyBytes("F5", "\x1b[15~")).toBeNull();
    expect(keyToPtyBytes("S-Tab", "\x1b[Z")).toBeNull();
  });
});

describe("SPEC-365 — the primitive shell-send-key", () => {
  test("a key comes by its name or as keypress gives it: a control character is a name", () => {
    expect(keyName("\r")).toBe("Enter");
    expect(keyName("\n")).toBe("Enter");
    expect(keyName("\x1b")).toBe("Escape");
    expect(keyName("\x7f")).toBe("Backspace");
    expect(keyName("\t")).toBe("Tab");
    expect(keyName("\x03")).toBe("C-c");
    expect(keyName("\x1a")).toBe("C-z");
    expect(keyName("y")).toBe("y");
    expect(keyName("Enter")).toBe("Enter");
    expect(keyName("C-c")).toBe("C-c");
  });

  test("the primitive writes the bytes of EVERY key of the table to the terminal of its id", () => {
    const { written, ops } = stubOf();
    for (const [name, bytes] of TABLE) {
      const result = ops.get("shell-send-key")!([string("term-aaaaaaaa"), string(name)]);
      expect(result._tag, name).toBe("Right");
      expect(written.pop(), name).toEqual({ id: "term-aaaaaaaa", data: bytes });
    }
    // A letter, the space, and a key that comes as `keypress` gives it.
    for (const [key, bytes] of [["y", "y"], [" ", " "], ["\r", "\r"], ["\x1b", "\x1b"], ["\x03", "\x03"]] as const) {
      expect(ops.get("shell-send-key")!([string("term-aaaaaaaa"), string(key)])._tag, key).toBe("Right");
      expect(written.pop(), key).toEqual({ id: "term-aaaaaaaa", data: bytes });
    }
  });

  test("a key nobody knows is an error, and NOTHING is written", () => {
    const { written, ops } = stubOf();
    for (const key of ["Not-A-Key", "ab", "", "Space", "F5", "C-\\"]) {
      const result = ops.get("shell-send-key")!([string("term-aaaaaaaa"), string(key)]);
      expect(result._tag, key).toBe("Left");
      expect((result as { left: { message: string } }).left.message, key).toContain("No bytes");
    }
    expect(written).toEqual([]);
    // And through the helper of the handler, the same answer.
    expect(Either.isLeft(keyBytesOrError("Not-A-Key"))).toBe(true);
    expect(Either.isRight(keyBytesOrError("Enter"))).toBe(true);
  });

  test("the terminal of its id: another id is another error", () => {
    const { written, ops } = stubOf();
    const missing = ops.get("shell-send-key")!([string("term-00000000"), string("Enter")]);
    expect(missing._tag).toBe("Left");
    expect((missing as { left: { message: string } }).left.message).toContain("No terminal term-00000000");
    expect(written).toEqual([]);
  });
});
