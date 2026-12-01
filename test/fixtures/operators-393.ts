/**
 * @file operators-393.ts
 * @description #393, piece 1a — the operators of the editor that can change the text of a
 * buffer, as SCENARIOS: the keys, and what they need to do something where they are typed.
 *
 * Used by the test of the fixed lines. An operator is tried on a fixed line (the lines above
 * must stay whole) and on a free line (the same text and mode as in a buffer without fixed
 * lines). A cell proves nothing when the operator does nothing there — a paste with nothing
 * yanked, an undo with nothing to undo, a join on the last line. So:
 *
 * - `prepare` are keys typed at the target line BEFORE anything is fixed, in both editors
 *   of a pair: they give the operator something to work on (a yank, a history, a search).
 * - `source` replaces the five lines of the test when the operator needs other text
 *   (lines to sort, a quoted string); `column` is where the cursor starts (0 by default).
 * - `inert` names the target lines where the operator CANNOT act, and why: the test checks
 *   both ways — that every cell without an effect is declared here, and that every line
 *   declared here is indeed without one.
 *
 * A key is spelled as the key handler names it ("Enter"); every letter is its own key.
 */

/** What one operator needs. Only the fields that differ from the plain case are given. */
export interface OperatorScenario393 {
  /** The keys of the operator. Never empty. */
  readonly keys: readonly string[];
  /** Keys typed first, at the target line, with nothing fixed (the same in both editors of a pair). */
  readonly prepare?: readonly string[];
  /** The lines of the buffer instead of the five of the test. */
  readonly source?: readonly string[];
  /** The column the cursor starts at (0). */
  readonly column?: number;
  /** The target lines (0, 1, the first free line, the last line) where the operator cannot
   *  act, with the reason. */
  readonly inert?: readonly ["first-fixed" | "second-fixed" | "first-free" | "last", string][];
}

const k = (...keys: string[]): readonly string[] => keys;
const ex = (...chars: string[]): readonly string[] => [":", ...chars, "Enter"];
const normal = (...chars: string[]): readonly string[] => ex("n", "o", "r", "m", "a", "l", " ", ...chars);

const YANK_LINE: readonly string[] = k("y", "y"); // the line is in the register, linewise
const YANK_WORD: readonly string[] = k("y", "w"); // the first word is in the register, charwise
const ONE_CHANGE: readonly string[] = k("x", "0"); // a change to undo
const REDOABLE: readonly string[] = k("x", "u"); // a change to redo
const INDENTED: readonly string[] = k(">", ">"); // the line is indented
const TO_SORT = ["L4 five", "L3 four", "L2 three", "L1 two", "L0 one"];
const WITH_QUOTES = ['L0 "quoted" one', 'L1 "quoted" two', "L2 three", "L3 four", "L4 five"];

/** The lines of the test with no `o` after the column the cursor starts at. */
const NO_O: readonly ["first-free" | "last", string][] = [["first-free", "no o on this line after the cursor"], ["last", "no o on this line after the cursor"]];

/** The scenarios, by name. */
export const SCENARIOS_393: Readonly<Record<string, OperatorScenario393>> = {
  x: { keys: k("x") },
  X: { keys: k("X"), column: 3 },
  dd: { keys: k("d", "d") },
  "2dd": { keys: k("2", "d", "d") },
  D: { keys: k("D") },
  dw: { keys: k("d", "w") },
  "d$": { keys: k("d", "$") },
  dG: { keys: k("d", "G") },
  dgg: { keys: k("d", "g", "g") },
  dj: { keys: k("d", "j") },
  dk: { keys: k("d", "k") },
  d0: { keys: k("d", "0"), column: 3 },
  db: { keys: k("d", "b"), column: 3 },
  "2x": { keys: k("2", "x") },
  "3dw": { keys: k("3", "d", "w") },
  dl: { keys: k("d", "l") },
  dh: { keys: k("d", "h"), column: 3 },
  s: { keys: k("s", "z", "Escape") },
  S: { keys: k("S", "z", "Escape") },
  C: { keys: k("C", "z", "Escape") },
  cw: { keys: k("c", "w", "z", "Escape") },
  cc: { keys: k("c", "c", "z", "Escape") },
  "c$": { keys: k("c", "$", "z", "Escape") },
  "0c$": { keys: k("0", "c", "$", "z", "Escape") },
  cb: { keys: k("c", "b", "z", "Escape"), column: 3 },
  ciw: { keys: k("c", "i", "w", "z", "Escape") },
  diw: { keys: k("d", "i", "w") },
  'ci"': { keys: k("c", "i", '"', "z", "Escape"), source: WITH_QUOTES, column: 4, inert: [["first-free", "the quoted text is on the two first lines only"], ["last", "the quoted text is on the two first lines only"]] },
  rz: { keys: k("r", "z") },
  "3rz": { keys: k("3", "r", "z") },
  "~": { keys: k("~"), column: 3 },
  "g~~": { keys: k("g", "~", "~") },
  gUU: { keys: k("g", "U", "U") },
  guu: { keys: k("g", "u", "u"), column: 0 },
  J: { keys: k("J"), inert: [["last", "nothing follows the last line to join it with"]] },
  "2J": { keys: k("2", "J"), inert: [["last", "nothing follows the last line to join it with"]] },
  p: { keys: k("p"), prepare: YANK_LINE },
  P: { keys: k("P"), prepare: YANK_LINE },
  "2p": { keys: k("2", "p"), prepare: YANK_LINE },
  O: { keys: k("O", "z", "Escape") },
  o: { keys: k("o", "z", "Escape") },
  i: { keys: k("i", "z", "Escape") },
  a: { keys: k("a", "z", "Escape") },
  I: { keys: k("I", "z", "Escape") },
  A: { keys: k("A", "z", "Escape") },
  gi: { keys: k("g", "i", "z", "Escape") },
  R: { keys: k("R", "z", "z", "Escape") },
  "i Enter": { keys: k("i", "Enter", "Escape") },
  "i Backspace": { keys: k("i", "Backspace", "Escape"), column: 2 },
  "a Enter": { keys: k("a", "Enter", "Escape") },
  "I Backspace": { keys: k("I", "Backspace", "Escape"), inert: [["first-fixed", "the first column of the first line: nothing before it to erase"]] },
  "A Backspace": { keys: k("A", "Backspace", "Escape") },
  "x then i": { keys: k("x", "i", "z", "Escape") },
  ">>": { keys: k(">", ">") },
  "<<": { keys: k("<", "<"), prepare: INDENTED },
  "3>>": { keys: k("3", ">", ">") },
  ">>k": { keys: k(">", ">", "k") },
  "2>>": { keys: k("2", ">", ">") },
  vjd: { keys: k("v", "j", "d") },
  "vld": { keys: k("v", "l", "d") },
  vkd: { keys: k("v", "k", "d") },
  vjc: { keys: k("v", "j", "c", "z", "Escape") },
  Vd: { keys: k("V", "d") },
  Vc: { keys: k("V", "c", "z", "Escape") },
  Vx: { keys: k("V", "x") },
  Vkd: { keys: k("V", "k", "d") },
  "Vjd": { keys: k("V", "j", "d") },
  Vkc: { keys: k("V", "k", "c", "z", "Escape") },
  vggd: { keys: k("v", "g", "g", "d") },
  vGd: { keys: k("v", "G", "d") },
  vGc: { keys: k("v", "G", "c", "z", "Escape") },
  vU: { keys: k("v", "l", "U"), column: 3 },
  vu: { keys: k("v", "l", "u"), column: 0 },
  "vgg d": { keys: k("v", "g", "g", "d") },
  "v~": { keys: k("v", "l", "~"), column: 3 },
  "vy p": { keys: k("v", "l", "y", "p") },
  VGd: { keys: k("V", "G", "d") },
  VGc: { keys: k("V", "G", "c", "z", "Escape") },
  "vGy p": { keys: k("v", "G", "y", "p") },
  "vgg d 2": { keys: k("v", "k", "d") },
  "yy then p": { keys: k("y", "y", "p") },
  yyp: { keys: k("y", "y", "p") },
  yyP: { keys: k("y", "y", "P") },
  "yw then p": { keys: k("y", "w", "p") },
  "yiw p": { keys: k("y", "i", "w", "p") },
  "x then dot": { keys: k("x", ".") },
  "dd then dot": { keys: k("d", "d", ".") },
  "dw then dot": { keys: k("d", "w", ".") },
  u: { keys: k("u"), prepare: ONE_CHANGE },
  "C-r": { keys: k("\x12"), prepare: REDOABLE },
  ":s/L/K": { keys: ex("s", "/", "L", "/", "K") },
  ":%s/L/K/": { keys: ex("%", "s", "/", "L", "/", "K", "/") },
  ":%s/L/K/g": { keys: ex("%", "s", "/", "L", "/", "K", "/", "g") },
  // — keys with a count, a register, a macro, a motion after an operator, a text object —
  "3i z": { keys: k("3", "i", "z", "Escape") },
  "3o z": { keys: k("3", "o", "z", "Escape") },
  "5~": { keys: k("5", "~") },
  "i z then dot": { keys: k("i", "z", "Escape", ".") },
  "2x then dot": { keys: k("2", "x", ".") },
  "qa x q @a": { keys: k("q", "a", "x", "q", "@", "a") },
  "qadd q @a": { keys: k("q", "a", "d", "d", "q", "@", "a") },
  "\"a dd": { keys: k('"', "a", "d", "d") },
  "\"a yy then \"a p": { keys: k('"', "a", "y", "y", '"', "a", "p") },
  "dfo": { keys: k("d", "f", "o"), inert: NO_O },
  "dto": { keys: k("d", "t", "o"), column: 1, inert: NO_O },
  daw: { keys: k("d", "a", "w") },
  caw: { keys: k("c", "a", "w", "z", "Escape") },
  "dG from the end": { keys: k("G", "d", "g", "g") },
  "v >": { keys: k("v", ">", "Escape") },
  "vj >": { keys: k("v", "j", ">", "Escape") },
  "Vj >": { keys: k("V", "j", ">", "Escape") },
  "V >": { keys: k("V", ">", "Escape") },
  "v x": { keys: k("v", "l", "x") },
  "v c": { keys: k("v", "l", "c", "z", "Escape") },
  "v $ d": { keys: k("v", "$", "d") },
  "v 0 d": { keys: k("v", "$", "0", "d") },
  "v k d": { keys: k("v", "k", "d") },
  "V j c": { keys: k("V", "j", "c", "z", "Escape") },
  "V y p": { keys: k("V", "y", "p") },
  "v y P": { keys: k("v", "l", "y", "P") },
  "C-v j d": { keys: k("\x16", "j", "d", "Escape") },
  "C-v jl d": { keys: k("\x16", "j", "l", "d", "Escape") },
  "C-v j x": { keys: k("\x16", "j", "x", "Escape") },
  "C-v j c": { keys: k("\x16", "j", "c", "z", "Escape", "Escape") },
  "a C-u": { keys: k("a", "\x15", "Escape") },
  "cit z": { keys: k("c", "i", "t", "z", "Escape"), source: ["<b>L0 one</b>", "<b>L1 two</b>", "L2 three", "L3 four", "L4 five"], inert: [["first-free", "no tag on this line"], ["last", "no tag on this line"]] },
  "ci( z": { keys: k("c", "i", "(", "z", "Escape"), source: ["f(L0 one)", "f(L1 two)", "f(L2 three)", "f(L3 four)", "f(L4 five)"], column: 2 },
  "di{": { keys: k("d", "i", "{"), source: ["{L0 one}", "{L1 two}", "{L2 three}", "{L3 four}", "{L4 five}"], column: 1 },
  "V ~": { keys: k("V", "~", "Escape") },
  "V u": { keys: k("V", "u", "Escape") },
  "V >k": { keys: k("V", ">", "k") },
  "o C-j in insert": { keys: k("o", "\n", "z", "Escape") },
  "i Enter z": { keys: k("i", "Enter", "z", "Escape") },
  "A Enter z": { keys: k("A", "Enter", "z", "Escape") },
  "O Enter z": { keys: k("O", "Enter", "z", "Escape") },
  "2o z": { keys: k("2", "o", "z", "Escape") },
  "2O z": { keys: k("2", "O", "z", "Escape") },
  "yyp then dot": { keys: k("y", "y", "p", ".") },
  "x then 2.": { keys: k("x", "2", ".") },
  "ci' z": { keys: k("c", "i", "'", "z", "Escape"), source: ["f 'L0 one'", "f 'L1 two'", "L2 three", "L3 four", "L4 five"], column: 3, inert: [["first-free", "the quoted text is on the two first lines only"], ["last", "the quoted text is on the two first lines only"]] },
  "cto z": { keys: k("c", "t", "o", "z", "Escape"), inert: NO_O },
  "cf0 z": { keys: k("c", "f", "0", "z", "Escape"), source: ["f(L0 one)", "f(L0 two)", "f(L0 three)", "f(L0 four)", "f(L0 five)"], column: 2 },
  "df,": { keys: k("d", "f", ","), source: ["a, L0 one", "b, L1 two", "L2 three", "L3 four", "L4 five"], inert: [["first-free", "no comma on this line"], ["last", "no comma on this line"]] },
};

/** The names of the scenarios, in order. */
export const OPERATOR_NAMES_393: readonly string[] = Object.keys(SCENARIOS_393);
