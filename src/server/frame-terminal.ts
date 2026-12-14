import type { TerminalIO } from "../core/contracts/terminal.ts";
import type { TerminalSize } from "../core/contracts/primitives.ts";

/**
 * Runs `fn` with the terminal of the editor of the daemon standing in for the terminal of a frame (#449).
 *
 * The editor of a daemon has no terminal of its own: it reads the columns and the rows of the process's `stdout`,
 * which has none, so it answered 80 by 24 to every command that asked. A frame has the size of the terminal its
 * client told the daemon. A scroll that takes half the width of the terminal (`z l`), a page that takes its height
 * (`C-f`, `z z`), the size of a pane of a split: for a command of a frame they are computed from the frame's
 * terminal. The size is the one of the command that asks, and it holds for what the command awaits: two frames
 * can send a key in time together and each command reads the size of its own frame; before the command and
 * after it the editor answers for itself. The work a command starts (a timer, the callback of a process) keeps
 * the size of the frame of that command: the popup of which-key, drawn by a timer of the key, is laid out for
 * the client that pressed the key.
 *
 * `size` is the size the frame reported; a frame that reported none, and a terminal that cannot stand in for
 * another (no `runWithSize`), run `fn` as they are.
 */
export function withTerminalOfFrame<T>(
  editor: { getTerminal(): TerminalIO },
  size: TerminalSize | null | undefined,
  fn: () => T,
): T {
  const terminal = editor.getTerminal();
  if (!size || !terminal.runWithSize) return fn();
  return terminal.runWithSize(size, fn);
}
