import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, expectLeft, type EditorFixture } from "../helpers/editor-fixture.ts";
import type { Editor } from "../../src/editor/editor.ts";

/**
 * #931 — the word completion: outside the buffers of T-Lisp, `C-/` completes the word before the cursor with
 * the words already written in the buffer (the list form of the dynamic abbreviation of Emacs). In a buffer of
 * T-Lisp nothing changes: the callables and the names of the session. The rows through the real client are in
 * `word-completion-client-931.test.ts`.
 *
 * The module is `src/tlisp/core/completion/at-point.tlisp`: its source of the words answers in every buffer
 * whose major mode is not one of the buffers of T-Lisp; the one primitive the piece adds, `string-match-unique`,
 * reads the distinct matches of a pattern in one pass.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
/** The content of the buffer of the rows: five lines of prose, a word of every case that the rows name. */
const CONTENT = "gamma alpha\nbeta gamma\nalphabet length car\ntMax tmax TMAX\n#todo well-measured däreifrån\n";

describe("#931 — the word completion outside the buffers of T-Lisp, in an editor of the process", () => {
  let fixture: EditorFixture;
  let editor: Editor;

  beforeEach(async () => {
    fixture = await createEditorFixture({ initialContent: CONTENT });
    editor = fixture.editor;
    executeTlisp(editor, "(require-module editor/completion/at-point)");
    // the trigger is off in every row: only the KEY opens the popup
    executeTlisp(editor, "(completion-at-point-trigger-set nil)");
  });
  afterEach(async () => {
    await fixture?.dispose();
  });
  const ev = (editor: Editor, code: string): unknown => plain(executeTlisp(editor, code));
  const left = (code: string): unknown => expectLeft(editor.getInterpreter().execute(code), code);
  const popup = (): unknown => editor.getState().atPointPopup;
  const rows = (): string[] => ((editor.getState().atPointPopup?.rows ?? []) as { text: string }[]).map((row) => row.text);
  const status = (): string => String(ev(editor, "(editor-status)"));
  /** The buffer of MODE, its whole text replaced by TEXT (a popup of the case before is closed first: C-/ is a toggle; from the first line to the empty last line, the final newline given back), the cursor on LINE at COLUMN, in the insert state, the status line cleared. */
  const inMode = (mode: string, text: string, line: number, column: number): void => {
    executeTlisp(editor, `(progn (editor-set-mode "normal") (completion-at-point-hide) (major-mode-set ${JSON.stringify(mode)}) (buffer-replace-range 0 0 (- (buffer-line-count) 1) 0 ${JSON.stringify(`${text}\n`)}) (cursor-move ${line} ${column}) (editor-set-status "") (editor-set-mode "insert"))`);
  };
  /** The buffer of prose (the major mode markdown) with TEXT, the cursor after the last character of its last line. */
  const prose = (text: string): void => {
    const lines = text.split("\n");
    inMode("markdown", text, lines.length - 1, lines.at(-1)!.length);
  };
  const open = async (): Promise<void> => { await editor.handleKey("\x1f"); };

  // ── what a buffer of prose offers (C-1, C-2, C-3) ────────────────────────────────────────────────────
  test("W-1 in a buffer of markdown, `alph` then C-/ offers alpha, then alphabet: the words of the buffer, in the order of the buffer", async () => {
    prose("alpha beta alphabet\nalph");
    expect(popup()).toBeFalsy();
    await open();
    expect(rows()).toEqual(["alpha", "alphabet"]);
    expect(status()).toBe("");
    expect((popup() as { rows: { annotation?: string }[] }).rows.map((row) => row.annotation)).toEqual(["", ""]);
    expect(ev(editor, "(editor-mode)")).toBe("insert");
  });

  test("W-1 the order is that of the buffer from its first line down, and each word is once: a word written on a later line first in the reading comes after one written earlier", async () => {
    prose("alphabet alpha\nbeta alphabet\nalpha gamma\nalphabet\nal");
    await open();
    expect(rows()).toEqual(["alphabet", "alpha"]);
  });

  test("W-1 a word that holds the input in its middle is not offered, and a word equal to the input is not offered: nothing shows, and the status line says so", async () => {
    inMode("markdown", "alpha beta\net", 1, 2);
    await open();
    expect(popup()).toBeFalsy();
    expect(status()).toBe("Completion at point: nothing matches et");
    inMode("markdown", "alpha beta\nAlpha\nalpha", 2, 5);
    await open();
    expect(popup()).toBeFalsy(); // `alpha` is written on the line before: it is the input itself, not longer
    expect(status()).toBe("Completion at point: nothing matches alpha");
  });

  test("W-1 a word must BEGIN at the start of a word: a word that begins with the input only after other letters is not offered", async () => {
    prose("xalphabet betaalphabet\nalp");
    await open();
    expect(popup()).toBeFalsy();
    expect(status()).toBe("Completion at point: nothing matches alp");
  });

  test("W-2 no name of T-Lisp that is not written in the buffer: `length` and `car` written in the buffer are offered as words; `ma` (mapcar is a callable) offers nothing", async () => {
    prose("the length of a list\nand the car of it\nlen");
    await open();
    expect(rows()).toEqual(["length"]);
    prose("the length of a list\nand the car of it\nca");
    await open();
    expect(rows()).toEqual(["car"]);
    prose("the length of a list\nand the car of it\nma");
    await open();
    expect(popup()).toBeFalsy();
    expect(status()).toBe("Completion at point: nothing matches ma");
  });

  test("W-3 the case is ignored and the row shows the word as it is written the first time: `tma` offers tMax alone; a word in capitals is found for an input in capitals", async () => {
    prose("tMax tmax TMAX\ntma");
    await open();
    expect(rows()).toEqual(["tMax"]);
    prose("tMax tmax\nTM");
    await open();
    expect(rows()).toEqual(["tMax"]); // the input in capitals finds the word written in another case
  });

  test("W-3 Tab puts the word as it is shown: `tma` becomes tMax, the cursor stands after it, and one undo brings the input back", async () => {
    prose("tMax tmax\ntma");
    await open();
    await editor.handleKey("Tab");
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("tMax");
    expect([editor.getState().cursorPosition.line, editor.getState().cursorPosition.column]).toEqual([1, 4]);
    expect(popup()).toBeFalsy();
    executeTlisp(editor, "(undo)");
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("tma");
  });

  test("W-4 the input is read with the rule of prose: after `well-mea` the prefix is `mea` and the popup offers measured; after `#todo` it is `todo`; a word with letters of another script is one word", async () => {
    inMode("markdown", "well-measured\n#todo todos\nwell-mea", 2, 8);
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([5, "mea", 8]);
    await open();
    expect(rows()).toEqual(["measured"]);
    await editor.handleKey("Tab");
    expect(String(ev(editor, "(buffer-line 2)"))).toBe("well-measured");
    inMode("markdown", "#todo todos\ntodo", 1, 4);
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([0, "todo", 4]);
    await open();
    expect(rows()).toEqual(["todos"]);
    inMode("text", "däreifrån smörgås\nfr", 1, 2);
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([0, "fr", 2]);
    await open();
    expect(popup()).toBeFalsy(); // `fr` holds nothing that begins with it
    inMode("text", "däreifrån smörgås\nsmö", 1, 3);
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([0, "smö", 3]);
    await open();
    expect(rows()).toEqual(["smörgås"]); // ö and å are letters: the word is one
  });

  test("W-4 a digit and an underscore are characters of a word; a hyphen, a point, a slash and the marks of Markdown end it", async () => {
    inMode("markdown", "var_1 v2.3 a/b *bold* [link]\nvar", 1, 3);
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([0, "var", 3]);
    await open();
    expect(rows()).toEqual(["var_1"]);
    inMode("markdown", "var_1 v2.3 a/b *bold* [link]\nv2", 1, 2);
    expect(ev(editor, "(completion-at-point-prefix)")).toEqual([0, "v2", 2]);
    await open();
    expect(popup()).toBeFalsy(); // `3` is another word: v2 is not longer
    inMode("markdown", "var_1 v2.3 a/b *bold* [link]\nbol", 1, 3);
    await open();
    expect(rows()).toEqual(["bold"]); // `*bold*`: the marks of Markdown are not characters of the word
  });

  test("W-5 a new word: nothing is offered, and the popup closes on the next key; the completion asked again says nothing matches", async () => {
    prose("alpha beta\nalph");
    await open();
    expect(rows()).toEqual(["alpha"]);
    await editor.handleKey("q"); // a key that is not of the popup: the popup closes, the character is inserted
    expect(popup()).toBeFalsy();
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("alphq");
    await open();
    expect(popup()).toBeFalsy();
    expect(status()).toBe("Completion at point: nothing matches alphq");
  });

  test("W-6 with ONE character typed the popup shows the first ten words in the order of the buffer and the count of the others", async () => {
    const words = ["avocado", "apricot", "apple", "anchor", "arrow", "amber", "azure", "ash", "aspen", "aster", "almond", "anise"];
    prose(`${words.join(" ")}\na`);
    await open();
    expect(rows()).toEqual(words.slice(0, 10));
    expect((popup() as { count?: string }).count).toBe("2 more");
    await editor.handleKey("C-n");
    for (let i = 0; i < 11; i++) await editor.handleKey("C-n");
    expect(rows()).toEqual(words.slice(2, 12)); // the window scrolled to the end: the last ten words
    expect(String(ev(editor, "(editor-status)"))).toBe("");
  });

  test("W-7 the words are read from the current buffer alone, and from the whole buffer: a word of another buffer is not offered, a word of the first line is", async () => {
    prose("zebra zebra\nze");
    await open();
    expect(rows()).toEqual(["zebra"]);
    const here = String(ev(editor, "(buffer-current)"));
    executeTlisp(editor, `(progn (buffer-create "w931-other") (buffer-switch "w931-other") (buffer-insert "zephyr zebra"))`);
    expect(String(ev(editor, "(buffer-current)"))).toBe("w931-other");
    executeTlisp(editor, `(progn (buffer-switch ${JSON.stringify(here)}) (editor-set-mode "normal") (completion-at-point-hide) (cursor-move 1 2) (editor-set-mode "insert"))`); // the popup of the case before is closed: C-/ is a toggle
    expect(String(ev(editor, "(buffer-current)"))).toBe(here); // the row proves its own setup: the buffer of prose is back
    await open();
    expect(rows()).toEqual(["zebra"]); // `zephyr` is in the other buffer: not offered; `zebra` once
  });

  // ── what must not change: the buffers of T-Lisp (C-6) ──────────────────────────────────────────────────
  test("W-8 the functions answer the two sources as built, the source of the words first, and the list of the modes of the trigger is the one of the decisions before", () => {
    expect(ev(editor, "(completion-at-point-functions)")).toEqual(["cap-source-words", "cap-source-callables"]);
    expect(ev(editor, "(completion-at-point-modes)")).toEqual(["lisp", "lisp-interaction", "tlisp-repl-mode"]);
  });

  test("W-8 in a buffer of each mode of T-Lisp the table is the one of the callables: lisp, lisp-interaction and the mode of the REPL; the prefix is a name of T-Lisp there", async () => {
    for (const mode of ["lisp", "lisp-interaction", "tlisp-repl-mode"]) {
      inMode(mode, "(buffer-lin 0)\nalpha beta alphabet", 0, 11);
      expect(ev(editor, "(completion-at-point-prefix)"), mode).toEqual([1, "buffer-lin", 11]);
      expect(ev(editor, "(completion-at-point-run-sources (completion-at-point-functions) 1 11 \"buffer-lin\")"), mode).toEqual([1, 11, ev(editor, "(completion-at-point-table)")]);
      await open();
      expect((popup() as { rows: { text: string }[] }).rows.map((row) => row.text), mode).toEqual(["buffer-line", "buffer-line-count", "buffer-line-matches", "buffer-lines"]);
      executeTlisp(editor, "(completion-at-point-hide)");
    }
  });

  test("W-8 in a buffer of T-Lisp the source of the words answers nil; in a buffer of prose the source of the callables is not asked: a new word answers an EMPTY table, never the callables", () => {
    inMode("lisp", "alpha beta\nalp", 1, 3);
    expect(ev(editor, '(completion-at-point-run-sources (list "cap-source-words") 0 3 "alp")')).toBeFalsy(); // nil
    inMode("markdown", "alpha beta\nzzq", 1, 3);
    expect(ev(editor, '(completion-at-point-run-sources (completion-at-point-functions) 0 3 "zzq")')).toEqual([0, 3, { candidates: [] }]);
    expect(ev(editor, '(completion-at-point-run-sources (list "cap-source-words") 0 3 "al")')).toEqual([0, 3, { candidates: [{ value: "alpha", display: "alpha" }] }]); // `beta` does not begin with `al`
  });

  test("W-8 the table of the callables stays the one of T-Lisp after a buffer of prose was completed in the same session: a word accepted in markdown, then the callables in lisp, then the words again", async () => {
    prose("alpha alphabet\nalph");
    await open();
    await editor.handleKey("Tab");
    expect(String(ev(editor, "(buffer-line 1)"))).toBe("alpha");
    inMode("lisp", "(buffer-lin 0)", 0, 11);
    await open();
    expect(rows()[0]).toBe("buffer-line");
    executeTlisp(editor, "(completion-at-point-hide)");
    inMode("fundamental", "alpha alphabet\nalph", 1, 4);
    await open();
    expect(rows()).toEqual(["alpha", "alphabet"]);
  });

  test("W-8 the list of the modes of the trigger is the user's and decides where the trigger arms, not which buffers are of T-Lisp: markdown added to it, the trigger fires in markdown with the WORDS of the buffer and no name of T-Lisp", async () => {
    const before = ev(editor, "(completion-at-point-modes)") as string[];
    try {
      executeTlisp(editor, '(completion-at-point-modes-set (list "markdown"))');
      expect(ev(editor, "(completion-at-point-modes)")).toEqual(["markdown"]);
      executeTlisp(editor, "(completion-at-point-delay-set 40)");
      executeTlisp(editor, "(completion-at-point-trigger-set t)");
      // the buffer of markdown: `buf` then the character `q` makes `bufq`, a word that is nowhere longer: nothing opens
      prose("buffer-notes alpha\nbuf");
      await editor.handleKey("q");
      await sleep(300);
      expect(popup()).toBeFalsy();
      await editor.handleKey("Backspace"); // `buf` again (a deletion arms nothing)
      await editor.handleKey("f"); // `buff`: the word `buffer` begins with it, in the buffer
      await sleep(300);
      expect(popup(), "the trigger fired in markdown").toBeTruthy();
      expect(rows()).toEqual(["buffer"]); // the WORD of the buffer alone: no name of T-Lisp (buffer-line, …) begins with it here
      expect((popup() as { rows: { text: string }[] }).rows.some((row) => row.text.startsWith("buffer-"))).toBe(false);
      executeTlisp(editor, "(completion-at-point-hide)");
    } finally {
      executeTlisp(editor, "(completion-at-point-trigger-set nil)");
      executeTlisp(editor, "(completion-at-point-delay-set 200)");
      executeTlisp(editor, `(completion-at-point-modes-set (list ${before.map((mode) => JSON.stringify(mode)).join(" ")}))`);
    }
  });

  // ── the contract of a source (C-7) ─────────────────────────────────────────────────────────────────────
  test("W-9 a source may match its candidates itself: a table that is a hashmap with `candidates` is shown as it is, in its order, with no match by the command; a hashmap whose candidates are not a list is skipped and the next source is asked", async () => {
    executeTlisp(editor, `
      (defvar w931-asked nil)
      (defun w931-matched (start end text) (list start end (hashmap "candidates" (list (hashmap "value" "zz-one" "display" "anything one") (hashmap "value" "zz-two" "display" "anything two")))))
      (defun w931-no-candidates (start end text) (list start end (hashmap "rows" (list 1))))
      (defun w931-not-a-list (start end text) (list start end (hashmap "candidates" "zz-no")))
      (defun w931-after (start end text) (progn (set! w931-asked t) (list start end (list (hashmap "value" "zz-after" "display" "zz-after")))))`);
    expect(ev(editor, '(completion-at-point-run-sources (list "w931-no-candidates" "w931-after") 2 5 "abc")')).toEqual([2, 5, [{ value: "zz-after", display: "zz-after" }]]);
    expect(ev(editor, "w931-asked")).toBe(true); // the row proves its own setup: the second source WAS reached
    executeTlisp(editor, "(set! w931-asked nil)");
    expect(ev(editor, '(completion-at-point-run-sources (list "w931-not-a-list" "w931-after") 2 5 "abc")')).toEqual([2, 5, [{ value: "zz-after", display: "zz-after" }]]);
    const sources = ev(editor, "(completion-at-point-functions)") as string[];
    executeTlisp(editor, '(completion-at-point-sources-set (list "w931-matched"))');
    try {
      prose("nothing of it here\nabc");
      await open();
      expect(rows()).toEqual(["anything one", "anything two"]); // the input `abc` matches none: the source matched
      await editor.handleKey("C-p");
      await editor.handleKey("Tab");
      expect(String(ev(editor, "(buffer-line 1)"))).toBe("zz-one"); // the VALUE of the row, as for any table
    } finally {
      executeTlisp(editor, `(completion-at-point-sources-set (list ${sources.map((name) => JSON.stringify(name)).join(" ")}))`);
    }
  });

  test("W-9 a source of names that is set alone still offers its names in a buffer of prose: the sources are the user's", async () => {
    const sources = ev(editor, "(completion-at-point-functions)") as string[];
    executeTlisp(editor, '(completion-at-point-sources-set (list "cap-source-callables"))');
    try {
      prose("nothing of it here\nbuffer"); // a whole word, with no hyphen: the input is read with the rule of prose here too
      await open();
      expect(rows()[0]).toMatch(/^buffer/); // the names that begin with the word
      expect(rows().every((row) => row.startsWith("buffer"))).toBe(true); // the rows shown are ten: the names that begin with the word
    } finally {
      executeTlisp(editor, `(completion-at-point-sources-set (list ${sources.map((name) => JSON.stringify(name)).join(" ")}))`);
    }
  });

  // ── the primitive (C-8) ─────────────────────────────────────────────────────────────────────────────────
  test("W-10 string-match-unique answers the texts of the matches of a pattern, each once, in the order of the first; the flag false folds the case and makes two spellings one, with the text of the first (nil is no flag, as in string-match-spans: the case stands)", () => {
    expect(ev(editor, '(string-match-unique "[a-zA-Z]+" "b a b A a b")')).toEqual(["b", "a", "A"]);
    expect(ev(editor, '(string-match-unique "[a-zA-Z]+" "b a b A a b" t)')).toEqual(["b", "a", "A"]);
    expect(ev(editor, '(string-match-unique "[a-zA-Z]+" "b a b A a b" false)')).toEqual(["b", "a"]);
    expect(ev(editor, '(string-match-unique "[a-zA-Z]+" "b a b A a b" nil)')).toEqual(["b", "a", "A"]);
    expect(ev(editor, '(string-match-unique "x" "abc")')).toEqual([]);
    expect(ev(editor, '(string-match-unique "(?<![a-z])al[a-z]+" "alpha xalphabet Alphabetical alp 😀alphas" false)')).toEqual(["alpha", "Alphabetical", "alp", "alphas"]); // `alp` is a word that begins with `al` too; `xalphabet` begins in the middle of a word
  });

  test("W-10 string-match-unique refuses a pattern that does not parse, and a count or kinds of arguments that are not its own", () => {
    expect(JSON.stringify(left('(string-match-unique "(" "x")'))).toContain("string-match-unique: the pattern does not parse");
    expect(JSON.stringify(left('(string-match-unique "[a-z]+")'))).toContain("string-match-unique requires pattern, string, and optional case-sensitive flag");
    expect(JSON.stringify(left('(string-match-unique "[a-z]+" "x" t 1)'))).toContain("string-match-unique requires pattern, string, and optional case-sensitive flag");
    expect(JSON.stringify(left('(string-match-unique 5 "x")'))).toContain("string-match-unique requires pattern, string, and optional case-sensitive flag");
  });

  test("W-10 the cost: the words of a buffer of 5,000 lines that begin with one character, read in less than 150 ms (the least of five; a walk in T-Lisp took 186 ms there)", () => {
    const line = "the quick brown fox jumps over the lazy dog and then the fox theorises about things ";
    const text = Array.from({ length: 5000 }, (_, i) => `${line}${i} theoretical`).join("\n");
    executeTlisp(editor, `(progn (major-mode-set "markdown") (buffer-replace-range 0 0 (- (buffer-line-count) 1) 0 ${JSON.stringify(`${text}\n`)}) nil)`);
    const times: number[] = [];
    let answer: unknown;
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      answer = ev(editor, '(nth 2 (completion-at-point-run-sources (list "cap-source-words") 0 1 "t"))');
      times.push(performance.now() - t0);
    }
    console.log(`#931 COST the source of the words at 5,000 lines for one character: the least of five ${Math.min(...times).toFixed(1)} ms`);
    expect(answer).toEqual({ candidates: [{ value: "the", display: "the" }, { value: "then", display: "then" }, { value: "theorises", display: "theorises" }, { value: "things", display: "things" }, { value: "theoretical", display: "theoretical" }] });
    expect(Math.min(...times)).toBeLessThan(150);
  });

  // ── the texts (C-10) ─────────────────────────────────────────────────────────────────────────────────────
  test("W-11 the manual and the reference say what a buffer of prose offers, name the source of the words and the primitive, and their examples answer what the code answers", () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    const referenceLines = readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8").split("\n");
    const manualSection = manual.slice(manual.indexOf("@section Completion at Point"), manual.indexOf("@node Operators and Text Objects"));
    expect(manualSection).toContain("@code{cap-source-words}");
    expect(manualSection).toContain("words that are already written in the buffer");
    expect(referenceLines.some((line) => line === "@deffn Function string-match-unique pattern str @r{[}case-sensitive@r{]}")).toBe(true);
    expect(referenceLines).toContain('(completion-at-point-functions)   ; => ("cap-source-words" "cap-source-callables")');
    expect(ev(editor, "(completion-at-point-functions)")).toEqual(["cap-source-words", "cap-source-callables"]);
    for (const file of ["tmax.info", "tlisp.info"]) expect(readFileSync(join(import.meta.dir, "../../docs/tmax", file), "utf8"), file).toContain("cap-source-words");
    expect(readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.info"), "utf8")).toContain(" -- Function: string-match-unique pattern str ");
  });

  test("W-12 the entry of the command in the reference keeps its prose out of the example, and no line of it is doubled; the entry of the table says whose names it holds", () => {
    /** The lines of the entry of the function NAME in the reference, from its @deffn to its @end deffn. */
    const entry = (name: string): string[] => {
      const lines = referenceLines();
      // the entry of the command is written `@deffn Command`; the others `@deffn Function`
      const from = Math.max(lines.indexOf(`@deffn Command ${name}`), lines.indexOf(`@deffn Function ${name}`));
      expect(from, `the entry of ${name}`).toBeGreaterThanOrEqual(0);
      return lines.slice(from, lines.indexOf("@end deffn", from));
    };
    const command = entry("completion-at-point");
    // the example holds its line alone: the two rules (what a buffer of T-Lisp offers, what every other buffer
    // offers) are prose of the entry, before the example
    expect(command.slice(command.indexOf("@example") + 1, command.indexOf("@end example"))).toEqual(["(completion-at-point)   ; => the popup opens at the point, or a message on the status line"]);
    expect(command.filter((line) => line.startsWith("In a buffer of T-Lisp"))).toHaveLength(1);
    expect(command.filter((line) => line.startsWith("REPL) those names are what the popup offers"))).toHaveLength(1);
    expect(command.filter((line) => line.startsWith("of Markdown, a note, a file of text --- the symbol is a word of prose"))).toHaveLength(1);
    expect(command.filter((line, i) => i > 0 && line === command[i - 1])).toEqual([]); // no line is written twice
    expect(entry("completion-at-point-table").join("\n")).toContain("every callable of the\neditor and the names defined in the session that are not callables\n(@code{session-defined-names}), each once");
  });

  test("W-13 the examples of the entry of string-match-unique in the reference answer what they say: each line is read by the editor", () => {
    const lines = referenceLines();
    const from = lines.indexOf("@deffn Function string-match-unique pattern str @r{[}case-sensitive@r{]}");
    expect(from).toBeGreaterThanOrEqual(0);
    const examples = lines.slice(from, lines.indexOf("@end deffn", from)).filter((line) => line.startsWith("(string-match-unique "));
    // each line is read first (a line that answers something else is the finding); then the count
    for (const line of examples) {
      const cut = line.indexOf("   ; => ");
      expect(cut, line).toBeGreaterThan(0);
      const form = line.slice(0, cut);
      const said = line.slice(cut + "   ; => ".length);
      // what the line says is a list of strings: quoted, since a list whose first element is a string is read as a call
      expect(ev(editor, form), line).toEqual(ev(editor, `(quote ${said})`));
    }
    // no flag; a comparison that holds (the case stands); a comparison that does not hold (the case is folded)
    expect(examples.length).toBe(3);
  });
});

/** The lines of the reference of T-Lisp (docs/tmax/tlisp.texinfo), as the file holds them. */
const referenceLines = (): string[] => readFileSync(join(import.meta.dir, "../../docs/tmax/tlisp.texinfo"), "utf8").split("\n");

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
