/**
 * @file terminal-owner.ts
 * @description The owner of a terminal, and who may send into it (#365;
 *   RFC-042 §6, the window policy of RFC-047 §4.9).
 *
 * A terminal is owned by the frame or by the calls that started it:
 *   - `"call"`: started by a call over the socket, by `eval`, or by a key
 *     with no frame (the one-process editor, a keypress that names no frame);
 *   - `{ frame }`: started by a key pressed in that frame by the connection
 *     of that frame (`SPC !` at a keyboard).
 *
 * The rule: a call does not send keys into a terminal of a frame and does
 * not close it. Keys pressed in a frame by the connection of that frame
 * feed and close any terminal: a frame belongs to its client, and any key
 * of the human takes the window back. Reading is free and is not decided
 * here.
 *
 * One function holds the rule. Every way bytes reach a terminal goes
 * through it: a key of a frame, `eval` of `(shell-send …)`, and the calls
 * of the daemon (`terminal-send`, `terminal-send-key`, `terminal-close`).
 * The day the permission of the window policy exists (RFC-047 §4.9 (3):
 * `agent-allow`, `request-frame`) and the mark `--as human` / `--as agent`
 * with it, this function is where they are read.
 */

/** Who started a terminal. */
export type TerminalOwner = "call" | { readonly frame: string };

/** The one fact about a caller that the rule needs. */
export interface TerminalCaller {
  /** True for a key pressed in a frame by the connection of that frame. False for every call. */
  readonly frameKey: boolean;
}

/** The caller of an evaluation: a key of a frame, or a call. */
export const CALLER_IS_A_CALL: TerminalCaller = { frameKey: false };

/**
 * May this caller send keys into the terminal, or close it?
 * @param owner - Who started the terminal
 * @param caller - Who asks
 * @returns True when the caller may; the caller is never asked who it is beyond `frameKey`
 */
export const mayControlTerminal = (owner: TerminalOwner, caller: TerminalCaller): boolean =>
  owner === "call" || caller.frameKey;

/**
 * The sentence a refusal says. It names the terminal and its owner.
 * @param id - The terminal
 * @param owner - Its owner (a terminal of the calls is never refused)
 * @returns The sentence
 */
export const refusalMessage = (id: string, owner: TerminalOwner): string =>
  `Terminal ${id} was started from a keyboard in frame ${typeof owner === "string" ? "?" : owner.frame}: a call may not send keys into it or close it`;
