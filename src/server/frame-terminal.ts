import type { TerminalIO } from "../core/contracts/terminal.ts";
import type { TerminalSize } from "../core/contracts/primitives.ts";

/**
 * For the time of a command that runs in the scope of a frame, the terminal of the editor of the daemon is the
 * terminal of that frame (#449). Answers what puts it back.
 *
 * The editor of a daemon has no terminal of its own: it reads the columns and the rows of the process's `stdout`,
 * which has none, so it answered 80 by 24 to every command that asked. A frame has the size of the terminal its
 * client told the daemon. A scroll that takes half the width of the terminal (`z l`), a page that takes its height
 * (`C-f`, `z z`), the size of a pane of a split: for a command of a frame they are computed from the frame's
 * terminal, and after the command the editor answers for itself again. A command that starts work of its own (a
 * timer, the filter of a process) runs that work outside this time.
 *
 * `size` is the size the frame reported; a frame that reported none, and a terminal that cannot stand in for
 * another (no `setSizeOverride`), leave the editor's terminal as it is.
 */
export function editorTerminalOfFrame(
  editor: { getTerminal(): TerminalIO },
  size: TerminalSize | null | undefined,
): () => void {
  const terminal = editor.getTerminal();
  if (!size || !terminal.setSizeOverride) return () => undefined;
  terminal.setSizeOverride(size);
  return () => terminal.setSizeOverride?.(null);
}
