/**
 * @file terminal-owner.test.ts
 * @description SPEC-365 C9 — who may feed a terminal and who may close it.
 *   One function holds the rule; every pair of owner and caller is here.
 *   @see docs/specs/SPEC-365-terminal-calls.md
 */

import { describe, expect, test } from "bun:test";
import { mayControlTerminal, refusalMessage, type TerminalOwner } from "../../src/core/terminal-owner.ts";

describe("SPEC-365 — the owner of a terminal", () => {
  const owners: TerminalOwner[] = ["call", { frame: "frame-1" }];

  const callers = {
    /** A key pressed in a frame by the connection of that frame. */
    frameKey: { frameKey: true },
    /** A call over the socket, an eval, a key with no frame, a keypress that names the frame of another. */
    call: { frameKey: false },
  };

  test.each(owners)("a terminal owned by %j takes the keys of a frame", (owner) => {
    expect(mayControlTerminal(owner, callers.frameKey)).toBe(true);
  });

  test("a terminal owned by the calls takes a call", () => {
    expect(mayControlTerminal("call", callers.call)).toBe(true);
  });

  test("a terminal owned by a frame refuses a call", () => {
    expect(mayControlTerminal({ frame: "frame-1" }, callers.call)).toBe(false);
  });

  test("the refusal names the terminal and its owner", () => {
    const message = refusalMessage("term-abcdef12", { frame: "frame-1" });
    expect(message).toContain("term-abcdef12");
    expect(message).toContain("frame-1");
    expect(message).toMatch(/frame/);
  });

  test("a terminal of the calls is never refused, so it has no refusal", () => {
    expect(mayControlTerminal("call", callers.call)).toBe(true);
    expect(mayControlTerminal("call", callers.frameKey)).toBe(true);
  });
});
