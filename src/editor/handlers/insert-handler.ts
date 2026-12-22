/**
 * @file insert-handler.ts
 * @description Insert mode key handler for the editor
 */

import type { EditorDispatchPort } from "./editor-dispatch-port.ts";
import { resolveMapping } from "../key-resolution.ts";
import { isTruthy } from "../../tlisp/values.ts";
import type { TLispValue } from "../../tlisp/types.ts";
import { log } from "../../utils/logger.ts";
import { isTextKey } from "./text-key.ts";

/**
 * #807 piece 2: the length of the buffer's text, read as a FACT for the
 * hook offer of the mapping path ("a mapping that inserted"). No decision
 * lives here: what a pause does with the fact is the module's.
 */
function insertHandlerTextLength(editor: EditorDispatchPort): number {
  try {
    const result = (editor as unknown as { getInterpreter?: () => { execute: (code: string) => { _tag?: string; right?: { type?: string; value?: unknown } } } }).getInterpreter?.()?.execute("(length (buffer-text))");
    if (result && result._tag === "Right" && result.right?.type === "number") return result.right.value as number;
  } catch (_) { /* no interpreter: no offer */ }
  return 0;
}

const isTruthyResult = (result: any): boolean => {
  if (!result || result._tag !== "Right") return false;
  return isTruthy(result.right);
};

/**
 * Handle key input in insert mode
 * @param editor - Editor instance
 * @param key - Raw key input
 * @param normalizedKey - Normalized key string
 * @returns Promise that resolves when key handling is complete
 */
export async function handleInsertMode(editor: EditorDispatchPort, key: string, normalizedKey: string): Promise<void> {
  const handlerLog = log.module('handlers').fn('handleInsertMode');

  // #278 (compose-then-commit, #277): a PENDING keymap prefix (the C-c of
  // C-c C-c / C-c C-k bound in the *Capture* buffer-local map) routes every
  // next key through the T-Lisp keymap chain — buffer-local first — before
  // any insert-mode behavior, so chords win over typing and a printable
  // continuation key never leaks into the buffer. No prefix pending → this
  // block is a no-op and insert-mode behavior is byte-identical.
  const pendingPrefix = (editor.getModel().whichKeyPrefix as string) || "";
  if (pendingPrefix) {
    const interp = editor.getInterpreter();
    const esc = (s: string) => editor.escapeKeyForTLisp(s);
    const lookupKey = `${pendingPrefix} ${normalizedKey}`;
    const isRightResult = (r: unknown): r is { _tag: "Right"; right: TLispValue } =>
      !!r && typeof r === "object" && (r as { _tag?: string })._tag === "Right";
    const prefixResult = interp.execute(`(keymap-prefix-p (current-keymap) "${esc(lookupKey)}")`);
    if (isRightResult(prefixResult) && isTruthy(prefixResult.right)) {
      editor.applyUpdate({ type: "SetWhichKeyPrefix", prefix: lookupKey });
      return;
    }
    const cmdResult = interp.execute(`(keymap-ref (current-keymap) "${esc(lookupKey)}")`);
    const cmdRight = isRightResult(cmdResult) ? (cmdResult.right as { type?: string; value?: string } | null) : null;
    // The chord is over either way — clear the prefix before dispatching so
    // the committed command starts from clean state.
    editor.applyUpdate({ type: "SetWhichKeyPrefix", prefix: "" });
    if (cmdRight && cmdRight.type === "string" && typeof cmdRight.value === "string") {
      try {
        await editor.executeCommandAsync(cmdRight.value);
      } catch (error) {
        if (error instanceof Error && (error.message === "EDITOR_QUIT_SIGNAL" || error.message.includes("EDITOR_QUIT_SIGNAL"))) {
          throw new Error("EDITOR_QUIT_SIGNAL");
        }
        const errorMsg = error instanceof Error ? error.message : String(error);
        editor.applyUpdate({ type: "SetStatusMessage", message: `Error: ${errorMsg}` });
      }
      return;
    }
    editor.applyUpdate({ type: "SetStatusMessage", message: `Unbound key: ${lookupKey}` });
    return;
  }

  // A major mode may own a special key normally handled by insert mode
  // itself (for example Enter). Printable input still follows insert-char.
  if (!isTextKey(key, normalizedKey)) {
    const mapping = resolveMapping(editor.getKeyMappings().get(normalizedKey) ?? [], "insert", editor.getCurrentMajorMode());
    if (mapping?.majorMode) {
      editor.executeCommand(mapping.command);
      return;
    }
  }

  // Log Escape key to return to normal mode
  if (normalizedKey === "Escape") {
    handlerLog.info('Returning to normal mode from insert mode', {
      data: { triggerKey: 'Escape', fromMode: 'insert' }
    });
  }

  // Handle text in insert mode (#142: any printable character, not ASCII
  // only; #381: not ONE UTF-16 code unit only — an emoji is two, and every
  // key of a joined sequence is text). isTextKey says what text is.
  if (isTextKey(key, normalizedKey)) {
    const escapedKey = editor.escapeKeyForTLisp(key);
    // #149: route through insert-char so overwrite-mode / electric-pair-mode
    // (minor modes) apply. With both off, insert-char is a plain buffer-insert,
    // so default insert behavior is unchanged.
    editor.executeCommand(`(insert-char "${escapedKey}")`);
    // §8.8: offer a ghost completion after the char lands (the source
    // decides; async — require-module needs the async loader).
    try { await editor.executeCommandAsync("(condition-case nil (progn (require-module \"fikra/ghost\") (fikra/ghost/fikra-ghost-maybe-trigger)) (error () nil))"); } catch (_) { /* optional */ }
    // #807 piece 2: the completion at point is offered the same way (its
    // source decides; the pause it arms is its own).
    try { await editor.executeCommandAsync("(condition-case nil (progn (require-module \"editor/completion/at-point\") (completion-at-point-maybe-trigger)) (error () nil))"); } catch (_) { /* optional */ }
  }
  // Handle Enter key in insert mode with proper escaping
  else if (normalizedKey === "Enter") {
    // CHORE-44 Change 6 (AC6.3): post-newline policy lives in the T-Lisp
    // post-newline hook. The handler contains no major-mode branching and
    // makes no post-newline decision itself.
    editor.executeCommand("(insert-newline)");
    editor.executeCommand("(post-newline-hook)");
    // §8.8: the newline moved the cursor — the ghost is stale.
    try { await editor.executeCommandAsync("(condition-case nil (progn (require-module \"fikra/ghost\") (fikra-ghost-dismiss)) (error () nil))"); } catch (_) { /* optional */ }
  }
  // Handle Backspace key in insert mode
  else if (normalizedKey === "Backspace") {
    handlerLog.debug('Deleting character in insert mode', {
      data: { key: 'Backspace' }
    });
    editor.executeCommand("(insert-backspace)");
    // §8.8: the deletion moved the column — stale ghost.
    try { await editor.executeCommandAsync("(condition-case nil (progn (require-module \"fikra/ghost\") (fikra-ghost-dismiss)) (error () nil))"); } catch (_) { /* optional */ }
  }
  // Handle Tab key in insert mode
  else if (normalizedKey === "Tab") {
    // #167: snippet-mode Tab hook. When snippet-mode is active:
    // 1. If a field IS active → advance to next field.
    // 2. If no field is active → try to expand the word before cursor as a snippet.
    //    If expansion fails → fall through to normal insert-tab.
    // When snippet-mode is NOT active → normal insert-tab.
    let tabHandled = false;
    try {
      // RFC-029 §8.8: an ACTIVE ghost accepts on Tab before snippet mode.
      const ghostActive = isTruthyResult(editor.executeCommand("(condition-case nil (progn (require-module \"fikra/ghost\") (fikra/ghost/fikra-ghost-active-p)) (error () nil))"));
      if (ghostActive) {
        editor.executeCommand("(fikra/ghost/fikra-ghost-accept)");
        tabHandled = true;
      }
    } catch (_) { /* ghost not loaded — fall through */ }
    if (!tabHandled) {
    try {
      const isSnippetMode = isTruthyResult(editor.executeCommand("(minor-mode-active-p \"snippet\")"));
      if (isSnippetMode) {
        const fieldActive = isTruthyResult(editor.executeCommand("(snippet-field-active-p)"));
        if (fieldActive) {
          editor.executeCommand("(snippet-next-field)");
          tabHandled = true;
        } else {
          const expanded = isTruthyResult(editor.executeCommand("(snippet-try-expand)"));
          tabHandled = expanded;
        }
      }
    } catch (_) { /* snippet not loaded — fall through */ }
    if (!tabHandled) {
      editor.executeCommand("(insert-tab)");
    }
    }
  }
  // Handle Escape key to return to normal mode
  else if (normalizedKey === "Escape") {
    // §8.8: dismiss through the MODULE (mirror + anchor + render — a bare
    // ghost-text-clear left the T-Lisp mirror live: re-entering insert and
    // pressing Tab could accept an invisible suggestion; codex r38).
    try { await editor.executeCommandAsync("(condition-case nil (progn (require-module \"fikra/ghost\") (fikra-ghost-dismiss)) (error () (ghost-text-clear)))"); } catch (_) { /* not loaded */ }
    // SPEC-067: record last insert position as the "^" mark for `gi`.
    // Done before SetMode while the cursor is still at the insert point.
    // Wrapped so a recording failure can never break the return to normal.
    try { editor.executeCommand("(vim-insert-remember-position)"); } catch (_) { /* mark recording is best-effort */ }
    // #452: the visit of the insert mode ends here (the mode is set below without `editor-set-mode`,
    // which closes the visit itself): what the visit made of the buffer is one edit of the undo history.
    editor.executeCommand("(undo-visit-end)");
    editor.applyUpdate({ type: "SetMode", mode: "normal" });
    // Reset count prefix when switching modes (US-1.3.1)
    editor.resetCount();
  }
  // For other keys in insert mode, treat as regular key mappings
  else {
    // #278: non-printable keys consult the T-Lisp keymap chain (buffer-local
    // → minor → mode, `current-keymap`) BEFORE the TS registry — this arms
    // buffer-local compose chords (C-c C-c / C-c C-k / C-g in *Capture*,
    // the #277 contract; no C-c chords exist in the default maps). A chain
    // miss falls through to the registry path below, so default insert-mode
    // behavior is unchanged.
    const interp = editor.getInterpreter();
    const esc = (s: string) => editor.escapeKeyForTLisp(s);
    const isRightResult = (r: unknown): r is { _tag: "Right"; right: TLispValue } =>
      !!r && typeof r === "object" && (r as { _tag?: string })._tag === "Right";
    const chainPrefix = interp.execute(`(keymap-prefix-p (current-keymap) "${esc(normalizedKey)}")`);
    if (isRightResult(chainPrefix) && isTruthy(chainPrefix.right)) {
      editor.applyUpdate({ type: "SetWhichKeyPrefix", prefix: normalizedKey });
      return;
    }
    const chainCmd = interp.execute(`(keymap-ref (current-keymap) "${esc(normalizedKey)}")`);
    const chainRight = isRightResult(chainCmd) ? (chainCmd.right as { type?: string; value?: string } | null) : null;
    if (chainRight && chainRight.type === "string" && typeof chainRight.value === "string") {
      try {
        await editor.executeCommandAsync(chainRight.value);
      } catch (error) {
        if (error instanceof Error && (error.message === "EDITOR_QUIT_SIGNAL" || error.message.includes("EDITOR_QUIT_SIGNAL"))) {
          throw new Error("EDITOR_QUIT_SIGNAL"); // Re-throw clean quit signal to main loop
        }
        const errorMsg = error instanceof Error ? error.message : String(error);
        editor.applyUpdate({ type: "SetStatusMessage", message: `Command error: ${errorMsg}` });
        editor.logMessage(`Command error: ${errorMsg}`, 'error');
      }
      return;
    }

    const mappings = editor.getKeyMappings().get(normalizedKey);

    if (!mappings) {
      editor.applyUpdate({ type: "SetStatusMessage", message: `Unbound key: ${normalizedKey}` });
      editor.logMessage(`Unbound key: ${normalizedKey}`, 'warn');
    } else {
      // Find mapping for insert mode
      const currentMajorMode = editor.getCurrentMajorMode();
      const mapping = resolveMapping(mappings, "insert", currentMajorMode);
      if (!mapping) {
        editor.applyUpdate({ type: "SetStatusMessage", message: `Unbound key in insert mode: ${normalizedKey}` });
        editor.logMessage(`Unbound key in insert mode: ${normalizedKey}`, 'warn');
      } else {
        // Execute the mapped command. The hook below is offered only when the
        // command INSERTED text (the criterion: "a mapping that inserted"); a
        // mapping that only moved or deleted arms nothing. The fact is read
        // before and after as the length of the buffer's text — TypeScript
        // reads the fact and offers or not; what the pause then does is the
        // module's (the fire re-checks the place and the mode).
        const textLengthBefore = insertHandlerTextLength(editor);
        try {
          editor.executeCommand(mapping.command);
          // §8.8: after a printable insert, offer a ghost completion (the
          // source decides; no-op when the ghost module or source is off).
          // ASYNC like the chain path — require-module needs the async file
          // loader (a sync exec failed the load and the condition-case
          // swallowed it; the ghost never fired live).
          try { await editor.executeCommandAsync("(condition-case nil (progn (require-module \"fikra/ghost\") (fikra/ghost/fikra-ghost-maybe-trigger)) (error () nil))"); } catch (_) { /* optional */ }
          // #807 piece 2: the completion at point is offered the same way
          // (its source decides; the pause it arms is its own), only when
          // the command of the mapping inserted text.
          if (insertHandlerTextLength(editor) > textLengthBefore) {
            try { await editor.executeCommandAsync("(condition-case nil (progn (require-module \"editor/completion/at-point\") (completion-at-point-maybe-trigger)) (error () nil))"); } catch (_) { /* optional */ }
          }
        } catch (error) {
          if (error instanceof Error && (error.message === "EDITOR_QUIT_SIGNAL" || error.message.includes("EDITOR_QUIT_SIGNAL"))) {
            throw new Error("EDITOR_QUIT_SIGNAL"); // Re-throw clean quit signal to main loop
          }
          const errorMsg = error instanceof Error ? error.message : String(error);
          editor.applyUpdate({ type: "SetStatusMessage", message: `Command error: ${errorMsg}` });
          editor.logMessage(`Command error: ${errorMsg}`, 'error');
        }
      }
    }
  }
}
