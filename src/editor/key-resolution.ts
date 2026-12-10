/** A single key→command mapping with optional mode/major-mode constraints. */
export interface KeyMapping {
  key: string;
  command: string;
  mode?: "normal" | "insert" | "visual" | "command" | "mx" | "replace" | "terminal";
  majorMode?: string;
}

/**
 * Resolve the best key mapping from candidates, considering editor mode
 * and major mode. Precedence: mode+majorMode > mode > majorMode > global.
 * (CHORE-44 Change 6: moved from editor.ts so handlers don't import editor.ts — AC6.1)
 */
export function resolveMapping(
  mappings: KeyMapping[],
  editorMode: string,
  currentMajorMode?: string,
): KeyMapping | undefined {
  if (currentMajorMode) {
    const exact = mappings.find(m => m.mode === editorMode && m.majorMode === currentMajorMode);
    if (exact) return exact;
  }
  const modeOnly = mappings.find(m => m.mode === editorMode && !m.majorMode);
  if (modeOnly) return modeOnly;
  if (currentMajorMode) {
    const majorOnly = mappings.find(m => !m.mode && m.majorMode === currentMajorMode);
    if (majorOnly) return majorOnly;
  }
  return mappings.find(m => !m.mode && !m.majorMode);
}

/**
 * The candidate forms a normalized lookup key can be stored under in keyMappings. key-bind stores
 * the key verbatim from the .tlisp source, which uses angle brackets for special keys ("<Tab>"),
 * while the handler normalizes the incoming byte to the bare name ("Tab"). Try both.
 */
export function majorModeLookupKeys(lookupKey: string): string[] {
  const forms = new Set<string>([lookupKey]);
  if (lookupKey.startsWith("<") && lookupKey.endsWith(">")) {
    forms.add(lookupKey.slice(1, -1)); // "<Tab>" → "Tab"
  } else if (/^[A-Z][a-zA-Z]+$/.test(lookupKey) || lookupKey === "SPC") {
    forms.add(`<${lookupKey}>`); // "Tab" → "<Tab>"
  }
  return [...forms];
}

/**
 * The command of the row the major mode ITSELF declares for `lookupKey` (a row whose
 * majorMode is `majorMode`, in the normal mode or in no editor mode). Returns the command, or
 * undefined when the mode does not bind this key.
 */
export function majorModeOwnBinding(
  keyMappings: ReadonlyMap<string, KeyMapping[]>, lookupKey: string, majorMode: string
): string | undefined {
  for (const form of majorModeLookupKeys(lookupKey)) {
    const mappings = keyMappings.get(form);
    const own = mappings?.find(m => m.majorMode === majorMode && (m.mode === "normal" || !m.mode));
    if (own) return own.command;
  }
  return undefined;
}

/**
 * Resolve a complete major-mode binding for `lookupKey`. Returns the command
 * (precedence via resolveMapping) or undefined.
 */
export function majorModeBinding(
  keyMappings: ReadonlyMap<string, KeyMapping[]>, lookupKey: string, majorMode: string
): string | undefined {
  for (const form of majorModeLookupKeys(lookupKey)) {
    const mappings = keyMappings.get(form);
    if (mappings && mappings.length > 0) {
      const mapping = resolveMapping(mappings, "normal", majorMode);
      if (mapping) return mapping.command;
    }
  }
  return undefined;
}

/**
 * True if `lookupKey` is a proper prefix of any multi-key major-mode binding
 * (e.g. "]" is a prefix of "] h"). A key that is itself a complete binding is
 * not a prefix — that case is handled by the binding lookup.
 */
export function majorModePrefixP(
  keyMappings: ReadonlyMap<string, KeyMapping[]>, lookupKey: string, majorMode: string
): boolean {
  // #157 gap 6: a key is a "complete major-mode binding" (not a prefix) only if
  // the major mode defines it SPECIFICALLY. A global/mode-only binding (e.g. ","
  // = vim-repeat-find-reverse) must NOT exclude the key from acting as a
  // major-mode prefix — otherwise it shadows the whole major-mode leader (the
  // comma-prefixed bindings never dispatched). majorModeBinding falls through to
  // global via resolveMapping, so it cannot be used for this check.
  const candidates = majorModeLookupKeys(lookupKey);
  const hasMajorModeSpecific = candidates.some(form => {
    const ms = keyMappings.get(form);
    return !!ms && ms.some(m => m.majorMode === majorMode);
  });
  if (hasMajorModeSpecific) return false; // major mode defines this exact key → complete binding
  for (const [key, ms] of keyMappings) {
    if (!candidates.some(c => key.startsWith(`${c} `))) continue;
    if (ms.some(m => m.majorMode === majorMode && (m.mode === "normal" || !m.mode))) {
      return true;
    }
  }
  return false;
}

/** What the table of the key mappings answers for one key in one major mode. */
export interface KeyTableAnswer {
  /** The command of the row the major mode declares itself; undefined when there is none. */
  own?: string;
  /** The command of the best row for the key by the precedence of resolveMapping; undefined when the key has no row. */
  binding?: string;
  /** True when the key begins a sequence of the major mode and is not one of its complete bindings. */
  prefix: boolean;
}

/**
 * What the table of the key mappings (the rows `key-bind` fills) says about KEY in MAJOR-MODE
 * for the NORMAL state of the editor: the three lookups the normal handler made itself before
 * #445. A major mode that binds nothing (`fundamental`, or none) answers nothing: the table has
 * no row for it, and the rows of no major mode do not act there.
 */
export function keyTableAnswer(
  keyMappings: ReadonlyMap<string, KeyMapping[]>, lookupKey: string, majorMode: string
): KeyTableAnswer {
  if (!majorMode || majorMode === "fundamental") return { prefix: false };
  return {
    own: majorModeOwnBinding(keyMappings, lookupKey, majorMode),
    binding: majorModeBinding(keyMappings, lookupKey, majorMode),
    prefix: majorModePrefixP(keyMappings, lookupKey, majorMode),
  };
}

/**
 * The rows of the table whose major mode is another one than MAJOR-MODE. Each is
 * [key, command, majorMode], a row of the table: whether the key and the command also act
 * in a buffer of MAJOR-MODE (by a row of its own) is not asked here.
 */
export function keyTableOtherModes(
  keyMappings: ReadonlyMap<string, KeyMapping[]>, majorMode: string
): [string, string, string][] {
  const rows: [string, string, string][] = [];
  for (const [key, mappings] of keyMappings) {
    for (const mapping of mappings) {
      if (mapping.majorMode && mapping.majorMode !== majorMode) rows.push([key, mapping.command, mapping.majorMode]);
    }
  }
  return rows;
}

export interface KeyBindingCandidate {
  key: string;
  command: string;
  source: "modal" | "minor" | "major" | "mode" | "global";
  sourceMode?: string;
  documentation?: string;
}

export interface KeyResolutionContext {
  modalBindings?: KeyBindingCandidate[];
  activeMinorModes?: string[];
  minorModeBindings?: Record<string, Record<string, string>>;
  currentMajorMode?: string;
  majorModeBindings?: Record<string, Record<string, string>>;
  modeBindings?: Record<string, string>;
  globalBindings?: Record<string, string>;
}

export interface KeyResolutionResult {
  command: string;
  source: KeyBindingCandidate["source"];
  sourceMode?: string;
  documentation?: string;
}

export const resolveKeyBinding = (
  context: KeyResolutionContext,
  key: string
): KeyResolutionResult | null => {
  const modal = context.modalBindings?.find((binding) => binding.key === key);
  if (modal) {
    return {
      command: modal.command,
      source: modal.source,
      sourceMode: modal.sourceMode,
      documentation: modal.documentation,
    };
  }

  for (const mode of [...(context.activeMinorModes ?? [])].reverse()) {
    const command = context.minorModeBindings?.[mode]?.[key];
    if (command) return { command, source: "minor", sourceMode: mode };
  }

  const major = context.currentMajorMode
    ? context.majorModeBindings?.[context.currentMajorMode]?.[key]
    : undefined;
  if (major) {
    return { command: major, source: "major", sourceMode: context.currentMajorMode };
  }

  const modeCommand = context.modeBindings?.[key];
  if (modeCommand) return { command: modeCommand, source: "mode" };

  const globalCommand = context.globalBindings?.[key];
  if (globalCommand) return { command: globalCommand, source: "global" };

  return null;
};
