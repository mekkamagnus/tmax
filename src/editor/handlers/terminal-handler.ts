/**
 * @file terminal-handler.ts
 * @description Terminal mode key handler — routes keystrokes to the PTY.
 * Activated when the editor mode is "terminal" (set by M-x shell).
 * C-\ exits terminal mode back to normal editor mode.
 * @see SPEC-097 RFC-014A
 */

import type { EditorDispatchPort } from "./editor-dispatch-port.ts";
import { keyToPtyBytes } from "./terminal-keys.ts";

// The table from a key to the bytes a terminal takes lives in terminal-keys.ts
// (#365: one table for the keyboard and for the primitive). It is exported
// from here too, where it was before: the test of #399 imports it from here.
export { keyToPtyBytes };

/**
 * Handle a key in terminal mode. Routes it to the active terminal's PTY.
 * C-\ exits terminal mode (back to normal editor mode).
 */
export async function handleTerminalMode(editor: EditorDispatchPort, key: string, normalizedKey: string): Promise<void> {
  const interp = editor.getInterpreter();

  // C-\ is the escape hatch — exit terminal mode
  if (normalizedKey === "C-\\") {
    // Clear the active terminal reference + return to normal mode
    interp.execute("(shell-exit)");
    return;
  }

  // Get the active terminal ID from shell.tlisp's exported getter
  // (#201: boundp is not a builtin — this lookup ALWAYS errored before, so
  // keys never reached the PTY).
  const result = interp.execute("(shell-active-terminal-id)") as any;
  const terminalId = result?._tag === "Right" && result.right?.type === "string" ? result.right.value : null;

  if (!terminalId || typeof terminalId !== "string") {
    // No active terminal — bail to normal mode
    editor.applyUpdate({ type: "SetMode", mode: "normal" });
    return;
  }

  // Map key to PTY bytes
  const bytes = keyToPtyBytes(normalizedKey, key);
  if (bytes === null) return;
  // Send to PTY via the shell-send primitive
  const escaped = bytes.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const sent = interp.execute(`(shell-send "${terminalId}" "${escaped}")`) as unknown as
    | { _tag: "Left"; left: { message: string } }
    | { _tag: "Right" };
  // #365: the primitive refused the key: the terminal was started from the
  // keyboard of a frame and this key comes from another connection. The
  // refusal is said in the window, and nothing is sent.
  if (sent._tag === "Left") {
    interp.execute(`(message ${JSON.stringify(sent.left.message)})`);
  }
}
