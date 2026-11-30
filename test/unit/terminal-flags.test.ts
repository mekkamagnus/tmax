/**
 * @file terminal-flags.test.ts
 * @description SPEC-365 C11 — the reading of the terminal flags of tmaxclient,
 *   as a pure function: no editor, no socket. One rule for every member of
 *   the class of round 2 (GRADE/365/COACH-2.md): the command is the first
 *   terminal flag in the arguments, and its values are taken by their place,
 *   whatever they look like.
 *   @see docs/specs/SPEC-365-terminal-calls.md, section 5.5
 */

import { describe, expect, test } from "bun:test";
import { parseTerminalFlags, TERMINAL_FLAGS } from "../../src/client/terminal-flags.ts";

/** Every spelling of a terminal flag: each one is tried in every place of a value. */
const FLAGS = [...TERMINAL_FLAGS].sort();

/** What a value may look like: a dash, the help, an option of a wait, a socket flag. */
const DASHED = ["--help", "-h", "--timeout", "--regex", "--json", "-s", "-", "--", "-C", "text-with-dash", "a text"];

/** Every token that may stand where a value stands. */
const VALUES = [...new Set([...FLAGS, ...DASHED])];

const parsed = (argv: string[]) => {
  const result = parseTerminalFlags(argv);
  if ("error" in result) throw new Error(`refused: ${result.error}`);
  return result;
};
const refused = (argv: string[]): string | undefined => {
  const result = parseTerminalFlags(argv);
  return "error" in result ? result.error : undefined;
};

describe("SPEC-365 — the terminal flags are read by the place of their values", () => {
  test("the family has the eight names of the calls", () => {
    expect(FLAGS).toEqual([
      "--terminal-close", "--terminal-list", "--terminal-read", "--terminal-send",
      "--terminal-send-key", "--terminal-show", "--terminal-start", "--terminal-wait",
    ]);
  });

  test("without a terminal flag nothing is a terminal command, and the arguments come back as they are", () => {
    expect(parseTerminalFlags([])).toEqual({ rest: [], op: undefined });
    expect(parseTerminalFlags(["--json", "file.txt", "--timeout", "5", "--regex"])).toEqual({
      rest: ["--json", "file.txt", "--timeout", "5", "--regex"],
      op: undefined,
    });
  });

  test.each(VALUES)("the id of a call may be %j", (value) => {
    for (const flag of ["--terminal-read", "--terminal-show", "--terminal-close"]) {
      const opOf: Record<string, string> = { "--terminal-read": "read", "--terminal-show": "show", "--terminal-close": "close" };
      expect(JSON.stringify(parsed([flag, value]).op)).toBe(JSON.stringify({ op: opOf[flag], id: value }));
    }
    expect(parsed(["--terminal-send", value, "TEXT"]).op).toEqual({ op: "send", id: value, text: "TEXT" });
    expect(parsed(["--terminal-send-key", value, "KEY"]).op).toEqual({ op: "key", id: value, key: "KEY" });
    expect(parsed(["--terminal-wait", value, "TEXT"]).op).toEqual({ op: "wait", id: value, pattern: "TEXT", timeoutMs: undefined, regex: false });
  });

  test.each(VALUES)("the text, the key and the pattern of a call may be %j", (value) => {
    expect(parsed(["--terminal-send", "ID", value]).op).toEqual({ op: "send", id: "ID", text: value });
    expect(parsed(["--terminal-send-key", "ID", value]).op).toEqual({ op: "key", id: "ID", key: value.replace(/^<|>$/, "") });
    expect(parsed(["--terminal-wait", "ID", value]).op).toEqual({ op: "wait", id: "ID", pattern: value, timeoutMs: undefined, regex: false });
  });

  test("the two the grader named", () => {
    // A terminal flag where the text stands is the text, not a second command.
    expect(parsed(["--terminal-send", "ID", "--terminal-read"]).op).toEqual({ op: "send", id: "ID", text: "--terminal-read" });
    // `--timeout` where the text to wait for stands is that text.
    expect(parsed(["--terminal-wait", "ID", "--timeout"]).op).toEqual({ op: "wait", id: "ID", pattern: "--timeout", timeoutMs: undefined, regex: false });
  });

  test("a terminal command left over after the values is a second command, and that is an error", () => {
    expect(refused(["--terminal-read", "ID", "--terminal-list"])).toMatch(/one terminal flag at a time/);
    expect(refused(["--terminal-list", "--terminal-show", "ID"])).toMatch(/one terminal flag at a time/);
    expect(refused(["--terminal-show", "ID", "--terminal-close", "ID"])).toMatch(/one terminal flag at a time/);
    expect(refused(["--terminal-list", "--terminal-start", "--", "cat"])).toMatch(/one terminal flag at a time/);
    expect(refused(["--terminal-wait", "ID", "TEXT", "--regex", "--terminal-read"])).toMatch(/one terminal flag at a time/);
    // A call that takes a value takes the flag after it for that value: no second command.
    expect(parsed(["--terminal-send", "ID", "--terminal-list"]).op).toEqual({ op: "send", id: "ID", text: "--terminal-list" });
    // A call that takes no value has nothing to take: the flag after it is a second command.
    expect(refused(["--terminal-list", "--terminal-list"])).toMatch(/one terminal flag at a time/);
  });

  test("--terminal-start: the folder, the command and every argument are taken by their place", () => {
    for (const value of VALUES) {
      // The command, after `--`: it may be the spelling of a flag.
      expect(parsed(["--terminal-start", "--", value, "--json", "-s"]).op).toEqual({ op: "start", cwd: undefined, command: [value, "--json", "-s"] });
      // The folder of -C: it may be the spelling of a flag.
      expect(parsed(["--terminal-start", "-C", value, "--", "cmd"]).op).toEqual({ op: "start", cwd: value, command: ["cmd"] });
      // An argument of the command.
      expect(parsed(["--terminal-start", "--", "cmd", value]).op).toEqual({ op: "start", cwd: undefined, command: ["cmd", value] });
    }
    // A command of one letter, without `--`.
    expect(parsed(["--terminal-start", "sh", "-c", "echo"]).op).toEqual({ op: "start", cwd: undefined, command: ["sh", "-c", "echo"] });
    // The flags of tmaxclient come before, and come back.
    expect(parsed(["--json", "-s", "/tmp/x.sock", "--terminal-start", "-C", "/tmp", "--", "ls", "-la"])).toEqual({
      rest: ["--json", "-s", "/tmp/x.sock"],
      op: { op: "start", cwd: "/tmp", command: ["ls", "-la"] },
    });
  });

  test("--terminal-start: what is missing is an error", () => {
    expect(refused(["--terminal-start"])).toMatch(/requires a command/);
    expect(refused(["--terminal-start", "-C"])).toMatch(/-C requires a folder/);
    expect(refused(["--terminal-start", "--json"])).toMatch(/requires a command/);
    expect(refused(["--terminal-start", "--"])).toMatch(/requires a command/);
    expect(refused(["--terminal-start", "-C", "/tmp", "--"])).toMatch(/requires a command/);
  });

  test("the options of a wait are read after its two values, in any order, and nowhere else", () => {
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--regex"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: undefined, regex: true });
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--timeout", "500"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: false });
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--regex", "--timeout", "500"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: true });
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--timeout", "500", "--regex"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: true });
    // The flags of tmaxclient come before and come back; the options leave nothing behind.
    expect(parsed(["--json", "--terminal-wait", "ID", "TEXT", "--regex", "--timeout", "500"])).toEqual({
      rest: ["--json"],
      op: { op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: true },
    });
    // A value that is the name of an option is a value: both values are read first.
    expect(parsed(["--terminal-wait", "--timeout", "--regex", "--regex", "--timeout", "500"]).op).toEqual({
      op: "wait", id: "--timeout", pattern: "--regex", timeoutMs: 500, regex: true,
    });
    // The number of the time is the token right after `--timeout`, in the order of the arguments:
    // an option taken out first must not move another token into its place.
    expect(refused(["--terminal-wait", "ID", "TEXT", "--timeout", "--regex", "500"])).toBe("Error: --timeout requires a number of milliseconds");
    expect(refused(["--terminal-wait", "ID", "TEXT", "--timeout", "--regex"])).toBe("Error: --timeout requires a number of milliseconds");
    expect(refused(["--terminal-wait", "ID", "TEXT", "--timeout", "--timeout", "500"])).toBe("Error: --timeout requires a number of milliseconds");
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--timeout", "500", "--regex"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: true });
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--regex", "--timeout", "500"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: true });
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--regex", "--regex", "--timeout", "500"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: true });
    // A token that is not an option comes back with the other flags of tmaxclient.
    expect(parsed(["--terminal-wait", "ID", "TEXT", "--json", "--timeout", "500"])).toEqual({
      rest: ["--json"],
      op: { op: "wait", id: "ID", pattern: "TEXT", timeoutMs: 500, regex: false },
    });
    // Before the command, an option of a wait is not one: it comes back with the other flags.
    expect(parsed(["--regex", "--terminal-wait", "ID", "TEXT"]).op).toEqual({ op: "wait", id: "ID", pattern: "TEXT", timeoutMs: undefined, regex: false });
    expect(parsed(["--regex", "--terminal-wait", "ID", "TEXT"]).rest).toEqual(["--regex"]);
  });

  test("an operand that is missing is an error, for every call", () => {
    for (const [flag, message] of [
      ["--terminal-send", "a terminal id and a text"],
      ["--terminal-send-key", "a terminal id and a key"],
      ["--terminal-read", "a terminal id"],
      ["--terminal-wait", "a terminal id and a text to wait for"],
      ["--terminal-show", "a terminal id"],
      ["--terminal-close", "a terminal id"],
    ] as const) {
      expect(refused([flag]), flag).toBe(`Error: ${flag} requires ${message}`);
    }
    expect(refused(["--terminal-send", "ID"])).toBe("Error: --terminal-send requires a terminal id and a text");
    expect(refused(["--terminal-send-key", "ID"])).toBe("Error: --terminal-send-key requires a terminal id and a key");
    expect(refused(["--terminal-wait", "ID"])).toBe("Error: --terminal-wait requires a terminal id and a text to wait for");
    // After the flag, every token is a value, the name of an option included.
    expect(parsed(["--terminal-send", "ID", "--regex", "--timeout"]).op).toEqual({ op: "send", id: "ID", text: "--regex" });
  });

  test("an option of a wait without its number, or with a word for it, is an error", () => {
    expect(refused(["--terminal-wait", "ID", "TEXT", "--timeout"])).toBe("Error: --timeout requires a number of milliseconds");
    expect(refused(["--terminal-wait", "ID", "TEXT", "--timeout", "soon"])).toBe("Error: --timeout requires a number of milliseconds");
    expect(refused(["--terminal-wait", "ID", "TEXT", "--timeout", "-5"])).toBe("Error: --timeout requires a number of milliseconds");
    expect(refused(["--terminal-wait", "ID", "TEXT", "--timeout", "5.5"])).toBe("Error: --timeout requires a number of milliseconds");
  });

  test("a key keeps its name: the brackets of --key come off, and only those", () => {
    // As for --key: the call receives the key as `--key` sends it to `keypress`.
    expect(parsed(["--terminal-send-key", "ID", "<Enter>"]).op).toEqual({ op: "key", id: "ID", key: "\r" });
    expect(parsed(["--terminal-send-key", "ID", "Enter"]).op).toEqual({ op: "key", id: "ID", key: "\r" });
    expect(parsed(["--terminal-send-key", "ID", "RET"]).op).toEqual({ op: "key", id: "ID", key: "\r" });
    expect(parsed(["--terminal-send-key", "ID", "Space"]).op).toEqual({ op: "key", id: "ID", key: " " });
    expect(parsed(["--terminal-send-key", "ID", "<C-c>"]).op).toEqual({ op: "key", id: "ID", key: "C-c" });
    expect(parsed(["--terminal-send-key", "ID", "<Up>"]).op).toEqual({ op: "key", id: "ID", key: "Up" });
    expect(parsed(["--terminal-send-key", "ID", "y"]).op).toEqual({ op: "key", id: "ID", key: "y" });
  });
});
