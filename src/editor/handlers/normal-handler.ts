/**
 * @file normal-handler.ts
 * @description Thin normal-mode key router — keymap-first dispatch.
 *
 * Dispatch order (each step returns early when it consumes the key):
 * 1. C-g/Escape — must run first so cancellation wins even when an operator
 *    or find is pending (otherwise the pending state's dispatch would swallow
 *    the key and the user couldn't bail out).
 * 2. Pending state (operator/find awaiting next key) → route to state machine.
 * 3. Digit 1-9 (or 0 when count active) → feed count state machine; must run
 *    before keymap lookup so count-building isn't shadowed by a binding.
 * 4. The lookup: ONE function, `key-binding-resolve` (keymaps.tlisp; #445,
 *    RFC-054 3.2), says what the key reaches in this buffer and at which
 *    level. It asks the levels in this order: the buffer-local keymap and the
 *    active minor-mode keymaps (#206; the first that knows the key decides),
 *    the binding the major mode declares itself (#368: a mode can bind a key
 *    that vim also uses), a prefix of the keymap chain, a prefix of the major
 *    mode, the editor-mode keymap, the wider rows of the major mode. The page
 *    of the mode (SPC h m) asks the same function.
 * 5. A prefix of the keymap chain (g/z/C-w/SPC/...) → schedule which-key, set
 *    prefix; a prefix of the major mode ("," of ", b") → the same, with the rows
 *    of the mode (#713).
 * 6. A command → execute it.
 * 7. Else → "Unbound key".
 *
 * Keys consumed BEFORE any lookup (a major mode cannot bind them):
 * macro record/play pending, register prefix pending, replace-char pending,
 * Escape / C-g, find / mark / text-object / operator pending, the `q` that
 * stops a running recording, digits 1-9 (and 0 inside a count).
 *
 * Operator-g sub-state (for `dgg`) is tracked inside the operator state
 * machine via `vim-operator-g-pending`.
 *
 * TypeScript only handles dispatch routing and timer scheduling.
 * All bindings, state machines, and logic live in T-Lisp.
 */

import type { EditorDispatchPort } from "./editor-dispatch-port.ts";
import { isTruthy } from "../../tlisp/values.ts";
import type { WhichKeyBinding } from "../../core/contracts/editor.ts";
import { computeWhichKeyPopup } from "../../frontend/render/which-key-overlay.ts";
import { isTextKey } from "./text-key.ts";

const DIGIT_KEYS = new Set(["1", "2", "3", "4", "5", "6", "7", "8", "9"]);

/** What the one function of the lookup answers for a key. */
interface KeyAct {
  /** The level that answers: the buffer's keymap, a minor mode, the major mode or the editor state. */
  where: string;
  kind: "command" | "prefix";
  /** What the binding holds, when the kind is a command. */
  action?: string;
}

/** The ONE function of the lookup (`key-binding-resolve`, keymaps.tlisp; #445, RFC-054 3.2):
 *  what a press of KEY reaches in this buffer, in the normal state, with nothing pending — the
 *  level and whether it is a command or a prefix — or null when no level answers it. The page of
 *  the mode asks the same function, so the page and the dispatch cannot disagree.
 *  PRESS is true for the lookup that dispatches the key: the chain of the keymaps is then linked
 *  where the handler of main linked it. The two questions asked before (is Escape bound, is C-g
 *  bound in the keymap of the buffer) pass false: they change nothing, as they did on main. */
function keyAct(exec: (cmd: string) => any, escape: (s: string) => string, key: string, press = false): KeyAct | null {
  const result = exec(`(key-binding-resolve "${escape(key)}"${press ? " t" : ""})`);
  const right = isRight(result) ? result.right : null;
  if (!right || right.type !== "list") return null;
  const cells = (right.value as { value?: unknown }[]).map((cell) => cell?.value);
  return { where: String(cells[0]), kind: cells[2] === "prefix" ? "prefix" : "command", action: typeof cells[3] === "string" ? cells[3] : undefined };
}

function isRight(r: any): r is { right: any } {
  return !!r && typeof r === "object" && r._tag === "Right";
}

/** The start of the status line the which-key popup writes while it shows. */
const WHICH_KEY_STATUS_PREFIX = "Which-key: ";

/** #377: per editor, the last line the which-key popup wrote on the status
 *  line. The status is taken off only when it is exactly that line. It is
 *  remembered, not rebuilt from the current prefix: while a sequence is
 *  typed, the status can still hold the line an EARLIER popup of the same
 *  sequence wrote (`SPC`'s line when `d` follows before the next popup
 *  fires). */
const whichKeyStatusWritten = new WeakMap<object, string>();

const PREFIX_LABELS: Record<string, string> = {
  "z": "z — scroll/viewport",
  "g": "g — goto",
  "C-w": "C-w — window",
  "SPC": "SPC — leader",
};

function prefixLabel(prefix: string): string {
  if (PREFIX_LABELS[prefix]) return PREFIX_LABELS[prefix]!;
  if (prefix.startsWith("SPC ")) return `${prefix} — leader`;
  return prefix;
}

export async function handleNormalMode(editor: EditorDispatchPort, key: string, normalizedKey: string): Promise<void> {
  const state = editor.getModel();
  const wk = editor.getWhichKeyHandle();
  const interp = editor.getInterpreter();
  const exec = (cmd: string): any => interp.execute(cmd);
  const escape = (s: string) => editor.escapeKeyForTLisp(s);

  const spaceActive = editor.spacePressed === true;
  const currentPrefix = state.whichKeyPrefix || "";

  // BUG-76: Clear splash screen on first keystroke in normal mode (like vim).
  // The logic lives in T-Lisp (buffers.tlisp::clear-splash-if-present) — the
  // handler is a thin router (no buffer mutation inline).
  exec("(clear-splash-if-present)");

  // #431: a search in progress takes EVERY key of the normal mode, before any binding is
  // asked — as a register prefix or an operator that waits for a key does. The key is routed
  // as the minibuffer routes it: a key of text as it is, any other key by its name; T-Lisp
  // (isearch-dispatch-key) runs the command of the search for it. A macro in progress keeps
  // the key, as it keeps the key of a find or of an operator.
  if (isTruthyResult(exec("(search-incremental-active-p)"))) {
    const routedKey = isTextKey(key, normalizedKey) ? key : normalizedKey;
    if (isTruthyResult(exec("(macro-record-active)"))) {
      try { exec(`(macro-record-key "${escape(routedKey)}")`); } catch {}
    }
    clearWhichKey(editor, wk);
    await executeCommand(editor, `(isearch-dispatch-key "${escape(routedKey)}")`);
    return;
  }

  // SPEC-044 Phase 1.F-1.H — macro pending states must be routed BEFORE the
  // generic Escape/C-g handler. q<Escape> is a quit command per spec MUST,
  // resolved by macro-dispatch-record calling editor-quit; if the generic
  // Escape branch ran first it would silently cancel the pending state and
  // swallow the quit. The dispatcher also handles @<Escape> as cancel.
  const macroRecordPending = isTruthyResult(exec("(macro-record-pending-p)"));
  if (macroRecordPending) {
    await executeCommand(editor, `(macro-dispatch-record "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }
  const macroPlayPending = isTruthyResult(exec("(macro-play-pending-p)"));
  if (macroPlayPending) {
    await executeCommand(editor, `(macro-dispatch-play "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }

  // SPEC-044 Phase 2.G — " register-prefix pending. Routed before Escape
  // so the dispatcher can interpret Escape/C-g as cancel; keymap and digit
  // branches would otherwise shadow the register letter (e.g. "a is a
  // valid register but also a binding).
  const registerPrefixPending = isTruthyResult(exec("(vim-register-prefix-pending-p)"));
  if (registerPrefixPending) {
    await executeCommand(editor, `(vim-dispatch-register "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }

  // SPEC-044 Phase 2.B — r{char} two-key replace. Routed before Escape so
  // r<Esc> cancels cleanly; keymap/digit branches would otherwise shadow the
  // replacement char.
  const replaceCharPending = isTruthyResult(exec("(vim-replace-char-pending-p)"));
  if (replaceCharPending) {
    const macroRecordingInit = isTruthyResult(exec("(macro-record-active)"));
    if (macroRecordingInit) {
      try { exec(`(macro-record-key "${escape(normalizedKey)}")`); } catch {}
    }
    await executeCommand(editor, `(vim-replace-apply "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }

  // HELP2 (the user's decision 1; #375, #372): with NOTHING pending,
  // Escape is a key of the mode when a mode — or the buffer's own keymap —
  // binds it. *Help*, *Info* and *Man* bind it to what q does (leave, back
  // to the buffer the reader was opened from) and the dired delete plan to
  // its cancel. Then Escape is NOT cancelled here: it goes on to the keymap
  // lookup below, like any other key of a mode. Anything pending — an
  // operator, a find, a mark, a text object, a prefix key, a count (a
  // register and a pending macro were routed above) — still takes Escape
  // first, exactly as before; so does C-g.
  // The decision sits ABOVE the cancel block and the block itself is not
  // touched: a pending-state interception put inside a generic cancel
  // block runs after that block has returned (#272's lesson).
  let escapeIsBound = false;
  if (normalizedKey === "Escape") {
    const nothingPending = currentPrefix === "" && !spaceActive
      && !isTruthyResult(exec("(vim-find-pending-p)"))
      && !isTruthyResult(exec("(vim-mark-pending-p)"))
      && !isTruthyResult(exec("(vim-text-object-pending-p)"))
      && !isTruthyResult(exec("(vim-operator-pending-p)"))
      && !isTruthyResult(exec("(vim-count-active-p)"));
    if (nothingPending) {
      // The one function of the lookup answers: a binding of the buffer's own
      // keymap, of a minor mode or of the major mode. The page of the mode
      // shows the same key.
      escapeIsBound = keyAct(exec, escape, "Escape") !== null;
    }
  }
  // C-g / Escape cancels any pending state and which-key. Recording itself
  // is NOT cancelled — only the stopping q ends a recording (vim semantics).
  // macro-record-pending was already handled above, so reaching here means
  // we are either idle or actively recording.
  if ((normalizedKey === "C-g" || normalizedKey === "Escape") && !escapeIsBound) {
    // A BUFFER-LOCAL C-g binding wins over the generic cancel (#206's
    // normative chain: buffer-local is the innermost tier — the fikra
    // chat binds C-g to gate-abort/turn-interrupt). Escape keeps its
    // global meaning everywhere; only C-g is overridable. The one
    // function reads C-g of the keymap of the buffer alone.
    if (normalizedKey === "C-g") {
      const own = keyAct(exec, escape, "C-g");
      if (own?.kind === "command") {
        clearWhichKey(editor, wk);
        await executeCommand(editor, own.action!);
        return;
      }
    }
    wk?.deactivate();
    editor.applyUpdate({ type: "SetWhichKeyActive", active: false });
    editor.applyUpdate({ type: "SetWhichKeyPrefix", prefix: "" });
    editor.applyUpdate({ type: "SetWhichKeyBindings", bindings: [] });
    editor.applyUpdate({ type: "SetWhichKeyPopup", popup: null });
    editor.applyUpdate({ type: "SetStatusMessage", message: "" });
    editor.spacePressed = false;
    try { exec("(vim-reset-pending)"); } catch {}
    return;
  }

  // Route to pending state machine (find/operator awaiting next key).
  // Order matters: find → text-object → operator (the operator-g sub-state
  // lives inside `vim-dispatch-operator-key` and tracks the second `g` of
  // `dgg` itself). These states can be active WHILE recording; the recording
  // hook below still captures their dispatch keys.
  const findPending = isTruthyResult(exec("(vim-find-pending-p)"));
  if (findPending) {
    const macroRecordingInit = isTruthyResult(exec("(macro-record-active)"));
    if (macroRecordingInit) {
      try { exec(`(macro-record-key "${escape(normalizedKey)}")`); } catch {}
    }
    await executeCommand(editor, `(vim-dispatch-find-target "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }
  const markPending = isTruthyResult(exec("(vim-mark-pending-p)"));
  if (markPending) {
    const macroRecordingInit = isTruthyResult(exec("(macro-record-active)"));
    if (macroRecordingInit) {
      try { exec(`(macro-record-key "${escape(normalizedKey)}")`); } catch {}
    }
    await executeCommand(editor, `(vim-dispatch-mark "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }
  const textObjectPending = isTruthyResult(exec("(vim-text-object-pending-p)"));
  if (textObjectPending) {
    const macroRecordingInit = isTruthyResult(exec("(macro-record-active)"));
    if (macroRecordingInit) {
      try { exec(`(macro-record-key "${escape(normalizedKey)}")`); } catch {}
    }
    await executeCommand(editor, `(vim-dispatch-text-object "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }
  const operatorPending = isTruthyResult(exec("(vim-operator-pending-p)"));
  if (operatorPending) {
    const macroRecordingInit = isTruthyResult(exec("(macro-record-active)"));
    if (macroRecordingInit) {
      try { exec(`(macro-record-key "${escape(normalizedKey)}")`); } catch {}
    }
    await executeCommand(editor, `(vim-dispatch-operator-key "${escape(normalizedKey)}")`);
    clearWhichKey(editor, wk);
    return;
  }

  // If recording is active and the user pressed q, route directly to stop so
  // the stopping q is NOT captured by the recording hook below (vim records
  // literal keys but not the q that ends the recording).
  const macroRecording = isTruthyResult(exec("(macro-record-active)"));
  if (macroRecording && normalizedKey === "q") {
    await executeCommand(editor, `(macro-record-stop)`);
    clearWhichKey(editor, wk);
    return;
  }

  // Build lookup key from current prefix context
  let lookupKey: string;
  if (currentPrefix) {
    lookupKey = `${currentPrefix} ${normalizedKey}`;
    // The SPC leader (spacePressed) is now tracked by whichKeyPrefix; clear the
    // transient flag so a completed SPC sequence does not re-trigger the SPC
    // popup via the post-command schedulePrefixPopup below (#125: stale popup
    // after completion). The legitimate bare-SPC path is unaffected: a command
    // that freshly sets spacePressed runs before whichKeyPrefix is set this
    // press, so the post-command check still sees it.
    editor.spacePressed = false;
    // #247: clear the transient "SPC-" status indicator with the leader
    // state — logic in T-Lisp (clear-leader-indicator guards to the bare
    // indicator so real status messages win).
    exec("(clear-leader-indicator)");
  } else if (spaceActive) {
    lookupKey = `SPC ${normalizedKey}`;
    editor.spacePressed = false;
    exec("(clear-leader-indicator)");
  } else {
    lookupKey = normalizedKey;
  }

  // Digits 1-9 always feed the count state machine (never bindings).
  // Digit 0 feeds the count ONLY when count is already active; otherwise it's
  // the "go to column 0" motion (handled by keymap below).
  if (!currentPrefix && !spaceActive) {
    if (DIGIT_KEYS.has(normalizedKey)) {
      feedDigit(editor, exec, normalizedKey);
      return;
    }
    if (normalizedKey === "0" && isTruthyResult(exec("(vim-count-active-p)"))) {
      feedDigit(editor, exec, normalizedKey);
      return;
    }
  }

  // What does a press of this key reach in THIS buffer, with nothing pending:
  // the ONE function of the lookup (keymaps.tlisp, key-binding-resolve; #445)
  // walks the levels in the order of this file's header and answers the level
  // that knows the key and whether it is a command or a prefix. The major mode
  // stands between the inner levels and the editor-mode keymap, as a minor
  // mode does in Emacs; it is not asked when an inner level knows the key.
  const act = keyAct(exec, escape, lookupKey, true);

  if (act?.kind === "prefix") {
    // A prefix of the major mode (a key that begins a sequence the mode binds,
    // as a comma is the beginning of a comma-and-a-letter): the rows of the
    // popup are those of the major mode (major-mode-prefix-bindings,
    // keymaps.tlisp; #713). A FULL binding of an inner level shadows this prefix
    // (the Emacs rule), like it shadows the global one — and so does a PREFIX of
    // an inner level: the first level that knows the key decides (grading round
    // L2: a buffer-local `n x` in *Info* could not be typed, because the mode's
    // `n` ran on the first key). Nothing is recorded here: a macro gets the whole
    // sequence when its binding runs (below).
    const ofMajorMode = act.where === "major";
    if (ofMajorMode) editor.applyUpdate({ type: "SetStatusMessage", message: "" });
    // A prefix of the keymap chain (the buffer's keymap, a minor mode, or the
    // editor-mode keymap): its rows are those of the chain. Either way: schedule
    // which-key and set the prefix.
    const bindings = ofMajorMode
      ? majorModePrefixBindings(exec, escape, lookupKey)
      : tLispPrefixBindings(exec, escape, lookupKey);
    editor.applyUpdate({ type: "SetWhichKeyPrefix", prefix: lookupKey });
    editor.applyUpdate({ type: "SetWhichKeyBindings", bindings });
    wk?.schedule(lookupKey, bindings, () => {
      if (editor.getModel().whichKeyPrefix !== lookupKey) return;
      const size = editor.getTerminal().getSize();
      editor.applyUpdate({ type: "SetWhichKeyActive", active: true });
      editor.applyUpdate({ type: "SetWhichKeyPopup", popup: computeWhichKeyPopup(bindings, lookupKey, size.width, Math.max(1, size.height - 4), prefixLabel(lookupKey)) });
      const line = whichKeyStatus(bindings, lookupKey);
      whichKeyStatusWritten.set(editor, line);
      editor.applyUpdate({ type: "SetStatusMessage", message: line });
    });
    return;
  }

  if (act?.kind === "command") {
    clearWhichKey(editor, wk);
    if (act.where === "major") {
      // A sequence of the mode is recorded in a macro WHEN IT COMPLETES,
      // whole: the keys of the pending prefix, then this one. Nothing is
      // recorded while the sequence is still incomplete, so one that is
      // abandoned (an unbound second key, Escape, the q that stops the
      // recording) leaves no dangling prefix key behind. Such a key made the
      // replay read the NEXT recorded key as the second key of the sequence
      // (`, z x` replayed as `, x`, which is a different command).
      if (macroRecording) recordSequence(exec, escape, currentPrefix, normalizedKey);
      await executeCommand(editor, act.action!);
      // A count typed before the key (`3` `n`) is discarded once the command
      // of the mode has run. No command of a mode reads the count; left
      // behind, it reached the next edit in the buffer the user went back
      // to (grading round 2: `3 n q x` deleted three characters). The rule
      // is in T-Lisp: it clears a message only when that is the count line.
      try { exec("(vim-count-discard)"); } catch {}
      return;
    }
    // A binding of the keymap chain (the buffer's keymap, a minor mode, or
    // the editor-mode keymap). SPEC-044 Phase 1.G — recording-capture hook.
    // Vim records literal keys, so we capture the keystroke BEFORE evaluating
    // its bound command. The stopping q is excluded by the
    // macroRecording && normalizedKey === "q" early-return above;
    // pending-register keys are excluded because their routing returns before
    // reaching this block.
    if (macroRecording) {
      try { exec(`(macro-record-key "${escape(normalizedKey)}")`); } catch {}
    }
    await executeCommand(editor, act.action!);

    // If the command activated the space prefix, schedule which-key for "SPC"
    if (editor.spacePressed === true) {
      schedulePrefixPopup(editor, wk, exec, escape, "SPC");
    }
    return;
  }

  // No prefix, no binding — report unbound. If we were in a prefix context,
  // clear which-key state so the abandoned prefix doesn't linger.
  if (currentPrefix || spaceActive) {
    clearWhichKey(editor, wk);
    editor.spacePressed = false;
  }
  editor.applyUpdate({ type: "SetStatusMessage", message: `Unbound key: ${lookupKey}` });
  // SPEC-055: log at 'warn' (elevated from SPEC-016's 'debug' for alpha
  // observability) so unbound keys mirror into *Messages*. This fills the
  // last-handler gap — the other three handlers already log unbound keys.
  editor.logMessage(`Unbound key: ${lookupKey}`, 'warn');
}

function isTruthyResult(result: any): boolean {
  if (!result || result._tag !== "Right") return false;
  return isTruthy(result.right);
}

function feedDigit(editor: EditorDispatchPort, exec: (cmd: string) => any, key: string): void {
  const digitResult = exec(`(vim-key-digit-value "${editor.escapeKeyForTLisp(key)}")`);
  if (digitResult && digitResult._tag === "Right" && digitResult.right?.type === "number") {
    exec(`(vim-count-add-digit ${digitResult.right.value})`);
  }
}

/**
 * Record a COMPLETED key sequence in the running macro: each key of the
 * pending PREFIX (space-separated key names, "" for a single key), then the
 * last key. Vim records literal keys; the keys of a prefix are not recorded
 * while the sequence is incomplete (see the mode binding above).
 */
function recordSequence(exec: (cmd: string) => any, escape: (s: string) => string, prefix: string, lastKey: string): void {
  try {
    for (const part of prefix.split(" ").filter(part => part.length > 0)) {
      exec(`(macro-record-key "${escape(part)}")`);
    }
    exec(`(macro-record-key "${escape(lastKey)}")`);
  } catch {}
}

function clearWhichKey(editor: EditorDispatchPort, wk: any): void {
  // #377: the status is cleared only when it is THE EXACT LINE THE POPUP
  // WROTE. It was cleared whenever it STARTED with "Which-key: ", which also
  // erased a real message that happens to start that way (a build that
  // finished, a command's report) — by any key that keeps a message.
  const written = whichKeyStatusWritten.get(editor);
  if (written !== undefined && editor.getModel().statusMessage === written) {
    editor.applyUpdate({ type: "SetStatusMessage", message: "" });
  }
  wk?.deactivate();
  editor.applyUpdate({ type: "SetWhichKeyActive", active: false });
  editor.applyUpdate({ type: "SetWhichKeyPrefix", prefix: "" });
  editor.applyUpdate({ type: "SetWhichKeyBindings", bindings: [] });
  editor.applyUpdate({ type: "SetWhichKeyPopup", popup: null });
}

async function executeCommand(editor: EditorDispatchPort, tLispCmd: string): Promise<void> {
  try {
    await editor.executeCommandAsync(tLispCmd);
  } catch (error) {
    if (error instanceof Error && error.message.includes("EDITOR_QUIT_SIGNAL")) {
      throw new Error("EDITOR_QUIT_SIGNAL");
    }
    const errorMsg = error instanceof Error ? error.message : String(error);
    editor.applyUpdate({ type: "SetStatusMessage", message: `Command error: ${errorMsg}` });
    // SPEC-055: command errors log at 'error' so they mirror into *Messages*.
    editor.logMessage(`Command error: ${errorMsg}`, 'error');
  }
}

function schedulePrefixPopup(
  editor: EditorDispatchPort, wk: any,
  exec: (cmd: string) => any, escape: (s: string) => string, prefix: string
): void {
  const bindings = tLispPrefixBindings(exec, escape, prefix);
  if (bindings.length === 0) return;
  editor.applyUpdate({ type: "SetWhichKeyPrefix", prefix });
  editor.applyUpdate({ type: "SetWhichKeyBindings", bindings });
  wk?.schedule(prefix, bindings, () => {
    if (editor.getModel().whichKeyPrefix !== prefix) return;
    const size = editor.getTerminal().getSize();
    editor.applyUpdate({ type: "SetWhichKeyActive", active: true });
    editor.applyUpdate({ type: "SetWhichKeyPopup", popup: computeWhichKeyPopup(bindings, prefix, size.width, Math.max(1, size.height - 4), prefixLabel(prefix)) });
    const line = whichKeyStatus(bindings, prefix);
    whichKeyStatusWritten.set(editor, line);
    editor.applyUpdate({ type: "SetStatusMessage", message: line });
  });
}

/** The one-line candidate list that replaces the status line while the popup shows. */
function whichKeyStatus(bindings: WhichKeyBinding[], prefix: string): string {
  return WHICH_KEY_STATUS_PREFIX + bindings.map(b => `${b.key.substring(prefix.length + 1)} : ${b.command}`).join(", ");
}

function tLispPrefixBindings(exec: (cmd: string) => any, escape: (s: string) => string, prefix: string): WhichKeyBinding[] {
  return rowsOfPrefix(exec, `(keymap-prefix-bindings (current-keymap) "${escape(prefix)}")`);
}

/** #713: the rows which-key lists after a prefix of the MAJOR mode of the buffer ((key command)
 *  ...), each what a press of the sequence reaches (`major-mode-prefix-bindings`, keymaps.tlisp). */
function majorModePrefixBindings(exec: (cmd: string) => any, escape: (s: string) => string, prefix: string): WhichKeyBinding[] {
  return rowsOfPrefix(exec, `(major-mode-prefix-bindings "${escape(prefix)}")`);
}

/** The ((key command) ...) a function of T-Lisp answers for a prefix, as the rows of which-key. */
function rowsOfPrefix(exec: (cmd: string) => any, form: string): WhichKeyBinding[] {
  const result = exec(form);
  if (!result || result._tag !== "Right" || !result.right || result.right.type !== "list") return [];
  return (result.right.value as { value: { value: string }[] }[]).map((entry) => {
    const items = entry.value;
    return { key: items[0]!.value, command: items[1]!.value as string, mode: "normal" };
  });
}
