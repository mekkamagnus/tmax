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

/** Names a raw key as the key handler does (`Editor.normalizeKey`). */
export type KeyNamer = (raw: string) => string;

/**
 * The names a press of ONE key can carry to the key handler (#448; RFC-054, R6).
 *
 * The names are DERIVED from the handler and the front-ends, never copied: every control character,
 * and every escape sequence the tables of the front-ends know (SEQUENCES), as each tokenizer of
 * TOKENIZERS splits it and as NORMALIZE names each key that comes out. What a tokenizer splits into
 * several keys adds nothing there (the Alt chord `\x1bx` is one key; it is not in the set: it is
 * recognized when it is asked for, `isPressKeyName`). A character that is not a control character
 * is a name by itself; the set holds the names of several characters.
 */
export function pressKeyNames(
  normalize: KeyNamer,
  tokenizers: ReadonlyArray<(input: string) => readonly string[]>,
  sequences: Iterable<string>,
): ReadonlySet<string> {
  const names = new Set<string>();
  for (let code = 0; code < 0x20; code++) names.add(normalize(String.fromCharCode(code)));
  names.add(normalize("\x7f"));
  for (const sequence of sequences) {
    for (const tokenize of tokenizers) for (const key of tokenize(sequence)) names.add(normalize(key));
  }
  // The name of Emacs of each control byte: `C-` and its letter. Some bytes have another name from
  // the handler (`Backspace`, `Tab`, `Enter`), and the sources bind three of them under `C-h`,
  // `C-i` and `C-m` too: asked by that name, the handler answers.
  for (let code = 1; code <= 26; code++) names.add(`C-${String.fromCharCode(96 + code)}`);
  return names;
}

/**
 * t when a press of ONE key can be named NAME by the key handler (#448; RFC-054, R6): a name of
 * one character the handler keeps as it is (a control character the handler renames is not one:
 * `\r` is `Enter`), or a name of several characters that a single key gives (NAMES, `pressKeyNames`),
 * `C-` and a letter among them; and an escape sequence no table names (`M-[99~`, `M-é`, the Alt
 * chord), when a front-end delivers the sequence as ONE key and the handler names THAT key so
 * (DELIVERS): the language of the sequences is open, so it is recognized, never enumerated. The
 * name of a key a tokenizer delivers under another name (`ESC [ A` is `Up`) is not a name.
 * `RET`, `TAB` and `gt` are no names of the handler.
 *
 * The empty name and a name with a space at an end or two spaces beside each other are no names:
 * no level can hold them, as the lookup of `main` always answered. `M- ` is one of them: the
 * handler names so the Alt chord of Escape and the space bar, and asks it; nothing can be bound
 * under a name that ends in a space. The space bar alone is the one name of one space.
 */
export function isPressKeyName(
  name: string, normalize: KeyNamer, names: ReadonlySet<string>, delivers?: KeyDeliverer,
): boolean {
  if (name === " ") return true;
  if (name === "" || name.startsWith(" ") || name.endsWith(" ") || name.includes("  ")) return false;
  if (Array.from(name).length === 1) return normalize(name) === name;
  if (names.has(name)) return true;
  // an escape sequence no table names: the handler gives the one key a front-end delivers its
  // name, `M-` and the bytes of the sequence
  // only such a name can be named back by the handler: the question is asked for every beginning of
  // every sequence at each press, and this guard keeps the tokenizers from being asked for the others
  if (delivers === undefined || !name.startsWith("M-")) return false;
  return delivers(`\x1b${name.slice(2)}`) === name;
}

/** The name the handler gives to the ONE key a front-end delivers for RAW, undefined when no
 *  front-end delivers one key with nothing pending (`isPressKeyName`). */
export type KeyDeliverer = (raw: string) => string | undefined;

/** The names of Emacs under which a level holds keys that the handler names otherwise. Read by own
 *  property only: `constructor` and `__proto__` are no spellings. */
const SECOND_SPELLINGS: Readonly<Record<string, string>> = { RET: "Enter", TAB: "Tab" };

/**
 * The keys of KEY, each spelled as `isKey` spells it: a space separates two keys, unless the parts
 * on both sides of it are ONE key (`M-[1 $p`, an escape sequence with an intermediate byte). The
 * longest run of parts is tried first; undefined when some of KEY is no key.
 */
function spelledKeys(key: string, isKey: (candidate: string) => string | undefined): string[] | undefined {
  const parts = key.split(" ");
  const spelled: string[] = [];
  let start = 0;
  while (start < parts.length) {
    let name: string | undefined;
    for (let end = parts.length; end > start; end--) {
      name = isKey(parts.slice(start, end).join(" "));
      if (name !== undefined) { start = end; break; }
    }
    if (name === undefined) return undefined;
    spelled.push(name);
  }
  return spelled;
}

/**
 * The ONE name of a key on a help page (#448; RFC-054, R6): the name the key handler gives to the
 * key that KEY spells, or undefined when no press of one key gives a name of KEY.
 *
 * KEY is a key as a level holds it, or a sequence of keys separated by one space. Each key of it
 * is named: `Enter`, `Tab`, `C-a`, `M-x` and the other names of the handler keep theirs; `RET` is
 * `Enter` and `TAB` is `Tab`; a name in angle brackets (`<Tab>`) is the name in them; the space
 * bar alone, which the handler asks by one space, is `SPC`, the name it has in a sequence; `SPC`
 * in a sequence keeps its name; an escape sequence no table names is recognized through the
 * tokenizers (`isPressKeyName`), alone, in brackets and as a key of a sequence; a key that holds
 * a space inside it is one key (`spelledKeys`). `gt` (two keys spelled as one) and a key that is
 * no key (empty, a space at an end, two spaces beside each other: `M- `, the Alt chord of Escape
 * and the space bar, among them) answer undefined. `C-i` is a name of its own: the byte of `Tab`,
 * bound under that name in the sources. `constructor` and `__proto__` are no spellings: they are
 * no names.
 */
export function handlerKeyName(
  key: string, normalize: KeyNamer, names: ReadonlySet<string>, delivers?: KeyDeliverer,
): string | undefined {
  if (key === " ") return "SPC";
  const isKey = (candidate: string): string | undefined => {
    const bare = candidate.length > 2 && candidate.startsWith("<") && candidate.endsWith(">") ? candidate.slice(1, -1) : undefined;
    const aliased = Object.hasOwn(SECOND_SPELLINGS, candidate) ? SECOND_SPELLINGS[candidate] : undefined;
    const own = (name: string | undefined): string | undefined =>
      name !== undefined && isPressKeyName(name, normalize, names, delivers) ? name : undefined;
    return candidate === "SPC" ? candidate : aliased ?? own(candidate) ?? own(bare);
  };
  return spelledKeys(key, isKey)?.join(" ");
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
