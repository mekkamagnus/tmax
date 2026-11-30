/**
 * @file terminal-keys.test.ts
 * @description SPEC-365 C4 — the table from a key to the bytes a terminal
 *   takes. It was in the handler of the terminal mode only; it is now in one
 *   place, and the keyboard and `terminal-send-key` read the same one.
 *   @see docs/specs/SPEC-365-terminal-calls.md
 */

import { describe, expect, test } from "bun:test";
import { Either } from "../../src/utils/task-either.ts";
import { keyToPtyBytes } from "../../src/editor/handlers/terminal-keys.ts";
import { keyBytesOrError, keyName } from "../../src/editor/api/shell-ops.ts";

describe("SPEC-365 — the bytes of a key", () => {
  test("a named key gives the bytes a terminal expects", () => {
    expect(keyToPtyBytes("Enter", "\r")).toBe("\r");
    expect(keyToPtyBytes("Backspace", "\x7f")).toBe("\x7f");
    expect(keyToPtyBytes("Tab", "\t")).toBe("\t");
    expect(keyToPtyBytes("Escape", "\x1b")).toBe("\x1b");
    expect(keyToPtyBytes("Up", "\x1b[A")).toBe("\x1b[A");
    expect(keyToPtyBytes("Down", "\x1b[B")).toBe("\x1b[B");
    expect(keyToPtyBytes("Right", "\x1b[C")).toBe("\x1b[C");
    expect(keyToPtyBytes("Left", "\x1b[D")).toBe("\x1b[D");
    expect(keyToPtyBytes("Home", "\x1b[H")).toBe("\x1b[H");
    expect(keyToPtyBytes("End", "\x1b[F")).toBe("\x1b[F");
    expect(keyToPtyBytes("PageUp", "\x1b[5~")).toBe("\x1b[5~");
    expect(keyToPtyBytes("PageDown", "\x1b[6~")).toBe("\x1b[6~");
    expect(keyToPtyBytes("Delete", "\x1b[3~")).toBe("\x1b[3~");
  });

  test("a Ctrl chord gives its control byte", () => {
    expect(keyToPtyBytes("C-c", "\x03")).toBe("\x03");
    expect(keyToPtyBytes("C-d", "\x04")).toBe("\x04");
    expect(keyToPtyBytes("C-a", "\x01")).toBe("\x01");
    // A chord outside the list of the handler: a to z gives 1 to 26.
    expect(keyToPtyBytes("C-t", "")).toBe("\x14");
    // C-\\ is the key that leaves the terminal mode at the keyboard. It has
    // no byte in the table: a chord outside a to z gives null.
    expect(keyToPtyBytes("C-\\", "")).toBeNull();
  });

  test("a key of text is sent as it is, an emoji too", () => {
    expect(keyToPtyBytes("y", "y")).toBe("y");
    expect(keyToPtyBytes("é", "é")).toBe("é");
    expect(keyToPtyBytes("😀", "😀")).toBe("😀");
  });

  test("a key nobody knows gives null: nothing is sent, and no byte is invented", () => {
    expect(keyToPtyBytes("Not-A-Key", "Not-A-Key")).toBeNull();
    // Text is ONE character: a string of several is not a key.
    expect(keyToPtyBytes("ab", "ab")).toBeNull();
    expect(keyToPtyBytes("y ", "y ")).toBeNull();
    expect(keyToPtyBytes("F5", "\x1b[15~")).toBeNull();
    expect(keyToPtyBytes("S-Tab", "\x1b[Z")).toBeNull();
  });
});

describe("SPEC-365 — the bytes of a key for the primitive shell-send-key", () => {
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

  test("the primitive gives the bytes for every key the table knows, and an error for the others", () => {
    const bytes = (key: string): string | undefined => {
      const result = keyBytesOrError(key);
      return Either.isRight(result) ? result.right : undefined;
    };
    expect(bytes("Enter")).toBe("\r");
    expect(bytes("\r")).toBe("\r");
    expect(bytes("Escape")).toBe("\x1b");
    expect(bytes("Space")).toBeUndefined();
    expect(bytes(" ")).toBe(" ");
    expect(bytes("C-c")).toBe("\x03");
    expect(bytes("Up")).toBe("\x1b[A");
    expect(bytes("😀")).toBe("😀");
    // No key, no bytes: nothing is invented.
    expect(bytes("Not-A-Key")).toBeUndefined();
    expect(bytes("ab")).toBeUndefined();
    expect(bytes("")).toBeUndefined();
    expect(bytes("C-\\")).toBeUndefined();
  });
});
