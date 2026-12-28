/** project-search-564.test.ts — #564: the project search takes the ignores list its command passes */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { TmaxServer } from "../../src/server/server.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { bufferText, createEditorFixture, executeTlisp, setupMdEditor } from "../helpers/editor-fixture.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";

// #564. `project-search-cmd` calls `(project-search *project-root* pattern *project-ignore-extra*)`
// with THREE arguments (#164 wrote it so, 2026-11); the primitive validates "exactly 2" while its
// body already reads a third (the list of names to ignore on top of the defaults). So every call of
// the command failed with "project-search requires exactly 2 arguments", and `SPC p s` with it.
// The primitive takes the third argument now; nothing else changes.

/**
 * A private project: a.txt holds "alpha has it", keep/b.txt "beta has it", skipme/c.txt "gamma has it", and
 * node_modules/d.txt "delta has it" (a folder the primitive already ignores by its name).
 * One line by file, with no end of line after it: an empty pattern is in every line, the empty one after an end of line too.
 */
function project(): string {
  const root = mkdtempSync(join(realpathSync(tmpdir()), "ps564-"));
  writeFileSync(join(root, "a.txt"), "alpha has it");
  mkdirSync(join(root, "keep"));
  writeFileSync(join(root, "keep", "b.txt"), "beta has it");
  mkdirSync(join(root, "skipme"));
  writeFileSync(join(root, "skipme", "c.txt"), "gamma has it");
  mkdirSync(join(root, "node_modules"));
  writeFileSync(join(root, "node_modules", "d.txt"), "delta has it");
  return root;
}

/** Removes a folder this file made, and only one: under the temp folder, its name begins with `ps564-`. */
function removeProject(root: string): void {
  if (!root.startsWith(realpathSync(tmpdir())) || !basename(root).startsWith("ps564-")) throw new Error(`not a project of this test: ${root}`);
  rmSync(root, { recursive: true, force: true });
}

/** The lines of the buffer shown, without the empty last one, in the order of the code points: the walk of the disk has no order promised. */
const lines = (ed: Editor): string[] => bufferText(ed).split("\n").filter((l) => l !== "").sort();
/** The lines a search gives, as arrays (the path, the number, the text), in the order of the code points. */
const rows = (v: TLispValue): (string | number)[][] =>
  (v.value as TLispValue[]).map((line) => (line.value as TLispValue[]).map((cell) => cell.value as string | number)).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
/** The lines of the files of the project that a search for "has" finds when nothing more is ignored. */
const allForHas = (root: string): (string | number)[][] =>
  [[join(root, "a.txt"), 1, "alpha has it"], [join(root, "keep", "b.txt"), 1, "beta has it"], [join(root, "skipme", "c.txt"), 1, "gamma has it"]].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
/** A row of the list of the search results (SPEC-863, piece 3: the buffer *Search Results* is a list of the rows of the engine, and its rows are in the line format — the amendment of the two rows below says why): the path of the file relative to the root of the project in its band (a path longer than the band is cut from its end, its start kept), the number of the line right-aligned in its band, the text on column 25, as the engine renders a title (a tab one blank, a run of blanks one). */
const pageRowOf = (root: string, match: (string | number)[]): string => {
  const rel = relative(realpathSync(root), String(match[0]));
  const band = ((rel.length > 14 ? rel.slice(0, 14) : rel) + ":").padEnd(15);
  return `  ${band} ${`${Number(match[1])}:`.padStart(6)} ${String(match[2]).replace(/\t/g, " ").replace(/ {2,}/g, " ")}`;
};
/** The page of the list for the matches of a search: its first line names the count, the pattern and the root, then one row by match; sorted, as `lines` sorts what the buffer holds (the walk of the disk has no order promised). */
const pageOf = (root: string, pattern: string, matches: (string | number)[][]): string[] =>
  [...matches.map((match) => pageRowOf(root, match)), `${matches.length} matches for "${pattern}" in ${root}:`].sort();
/** What the interpreter answers when an expression is refused; it throws when it is not. */
const leftOf = (ed: Editor, expression: string): { variant?: string; message?: string; field?: string; value?: unknown; constraint?: string } => {
  const r = ed.getInterpreter().execute(expression) as { _tag: string; left?: { variant?: string; message?: string; field?: string; value?: unknown; constraint?: string }; right?: unknown };
  if (r._tag !== "Left") throw new Error(`not refused: ${expression}`);
  return r.left ?? {};
};
/** The variant and the message of a refusal. */
const refusal = (ed: Editor, expression: string): string => {
  const { variant, message } = leftOf(ed, expression);
  return `${variant ?? "<no variant>"}: ${message ?? "<no message>"}`;
};
const ROOT = (root: string): string => JSON.stringify(root);

describe("#564 project-search takes the ignores list", () => {
  test("the third argument is the list of names to ignore on top of the defaults: a folder or a file of one of these names is not searched, and the names already ignored stay so", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      // two arguments: every file the primitive lists, as before (node_modules is ignored by its name)
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has")`))).toEqual(allForHas(root));
      // a folder of the list: not entered
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list "skipme"))`))).toEqual([[join(root, "a.txt"), 1, "alpha has it"], [join(root, "keep", "b.txt"), 1, "beta has it"]]);
      // a file of the list: not searched
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list "b.txt"))`))).toEqual([[join(root, "a.txt"), 1, "alpha has it"], [join(root, "skipme", "c.txt"), 1, "gamma has it"]]);
      // the list is added to the names already ignored, it does not replace them
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list))`))).toEqual(allForHas(root));
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "" (list "skipme"))`)).map((r) => r[0])).not.toContain(join(root, "node_modules", "d.txt"));
      // an element that is not a string is passed over: the others are taken
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" (list 1 "skipme"))`)).length).toBe(2);
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  test("two or three arguments are taken, and a third that is not a list ignores nothing; one and four are refused as the count was refused before, with a message that says how many are taken", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      const said = "project-search requires 2 or 3 arguments: root, pattern, [ignores]";
      // the refusal of the count keeps what the one it replaces carried: the variant, the field, what was given, what is looked for
      expect(leftOf(f.editor, `(project-search ${ROOT(root)})`)).toMatchObject({ variant: "ConstraintViolation", message: said, field: "args", value: 1, constraint: "2 or 3" });
      expect(leftOf(f.editor, `(project-search ${ROOT(root)} "has" (list) "one more")`)).toMatchObject({ variant: "ConstraintViolation", message: said, field: "args", value: 4, constraint: "2 or 3" });
      // a third argument that is not a list is passed over: every file, as with two arguments
      expect(rows(executeTlisp(f.editor, `(project-search ${ROOT(root)} "has" "skipme")`))).toEqual(allForHas(root));
      // a call refused by both is refused by the count first
      expect(leftOf(f.editor, `(project-search 1)`)).toMatchObject({ variant: "ConstraintViolation", field: "args", value: 1, constraint: "2 or 3" });
      // the two strings are still checked, after the count
      expect(refusal(f.editor, `(project-search ${ROOT(root)} 1 (list))`)).toBe("TypeError: project-search requires a string for argument at position 2");
      expect(refusal(f.editor, `(project-search 1 "a")`)).toBe("TypeError: project-search requires a string for argument at position 1");
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  test("project-search-cmd, with a root and a pattern, puts the matches in *Search Results* and shows that buffer", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, `(project-root-set ${ROOT(root)})`);
      executeTlisp(f.editor, '(project-search-cmd "has")');
      expect([executeTlisp(f.editor, "(buffer-current)").value, executeTlisp(f.editor, "(buffer-read-only-p)").value]).toEqual(["*Search Results*", true]);
      // SPEC-863, piece 3: the matches are listed as rows of the engine of the rows, in the line format (the loose
      // `path:line: text` of the command is gone); the rows are read by the helper pageOf above
      expect(lines(f.editor)).toEqual(pageOf(root, "has", allForHas(root)));
      // the root is kept: the search of another pattern goes on in the same buffer, which is written anew
      executeTlisp(f.editor, '(project-search-cmd "beta")');
      expect(lines(f.editor)).toEqual(pageOf(root, "beta", [[join(root, "keep", "b.txt"), 1, "beta has it"]]));
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  // #499. The row that held the stub said that `read-string` opens no prompt, so the key searched at once with the
  // empty pattern and every line of the project was listed. The key asks the pattern in the minibuffer now: the text
  // typed goes, on Enter, to `project-search-cmd`. On the head before #499 this row is red: after the three keys the
  // editor is in the state `normal`, the buffer shown is already *Search Results* and it holds every line.
  test("SPC p s asks for the pattern in the minibuffer; the pattern typed, then Enter, ends in *Search Results*, shown, with the lines that hold it alone", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, `(project-root-set ${ROOT(root)})`);
      await f.editor.handleKey(" ");
      await f.editor.handleKey("p");
      await f.editor.handleKey("s");
      // the question is open with its prompt, the buffer shown is still the one of the user, and nothing was searched
      expect([executeTlisp(f.editor, "(editor-mode)").value, f.editor.getState().minibufferView?.prompt]).toEqual(["mx", "Search: "]);
      expect([executeTlisp(f.editor, "(buffer-current)").value, bufferText(f.editor)]).toEqual(["a.txt", "one\n"]);
      for (const key of "beta") await f.editor.handleKey(key);
      expect(f.editor.getState().minibufferView?.input).toBe("beta");
      await f.editor.handleKey("Enter");
      // the question is closed, the editor is back in the normal state, and the buffer of the results holds the pattern typed
      expect([executeTlisp(f.editor, "(editor-mode)").value, executeTlisp(f.editor, "(buffer-current)").value, executeTlisp(f.editor, "(buffer-read-only-p)").value]).toEqual(["normal", "*Search Results*", true]);
      // SPEC-863, piece 3: the matches are rows of the engine of the rows, in the line format (see the row above)
      expect(lines(f.editor)).toEqual(pageOf(root, "beta", [[join(root, "keep", "b.txt"), 1, "beta has it"]]));
    } finally {
      f.dispose();
      removeProject(root);
    }
  });

  // #499. Escape closes the question and the accept function is not called: the buffer shown is the one of the user.
  test("SPC p s, then Escape, closes the question and searches nothing", async () => {
    const root = project();
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, `(project-root-set ${ROOT(root)})`);
      for (const key of [" ", "p", "s"]) await f.editor.handleKey(key);
      for (const key of "beta") await f.editor.handleKey(key);
      await f.editor.handleKey("Escape");
      expect([executeTlisp(f.editor, "(editor-mode)").value, executeTlisp(f.editor, "(buffer-current)").value, f.editor.getState().minibufferView ?? null]).toEqual(["normal", "a.txt", null]);
      expect(executeTlisp(f.editor, '(member "*Search Results*" (buffer-list))').type).toBe("nil");
    } finally {
      f.dispose();
      removeProject(root);
    }
  });
});

// #499. The primitive itself, which the two keys above go through. `read-string` wrote its prompt to the status line
// and gave the empty string. It opens the question now, the way every prompt of this editor opens (`read-from-minibuffer`),
// and the text typed goes, on Enter, to the function the caller names. The name still gives the empty string at once: a
// command that waited would hold the client, which sends one key and waits for its own answer.
// On the head before #499 every row is red: no question opens, so the editor is in the state `normal` with the buffer
// of the user shown, and the keys typed go to that buffer.
/** The value the interpreter gives for a form. */
const valueOf = (ed: Editor, form: string): unknown => executeTlisp(ed, form).value;
/** The question open: the state of the editor, the prompt of the question and its input; null when none is open. */
const question = (ed: Editor): [string, string, string] | null => {
  const { mode, minibufferView } = ed.getState();
  return minibufferView ? [mode, minibufferView.prompt, minibufferView.input] : null;
};
/** The texts a history of the minibuffer holds. */
const history = (ed: Editor, name: string): string[] =>
  (executeTlisp(ed, `(minibuffer-history-values ${JSON.stringify(name)})`).value as TLispValue[]).map((text) => String(text.value));
/** The text typed into the question that is open, key by key. */
async function typeInto(ed: Editor, text: string): Promise<void> {
  for (const key of text) await ed.handleKey(key);
}

describe("#499 read-string asks in the minibuffer", () => {
  test("the question opens with its prompt and the text given to stand in it; the name gives the empty string at once and the buffer of the user is not touched", async () => {
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      expect(valueOf(f.editor, '(read-string "Name: ")')).toBe("");
      expect(question(f.editor)).toEqual(["mx", "Name: ", ""]);
      // the second argument is the text that stands in the question before the first key
      expect(valueOf(f.editor, '(read-string "Name: " "typed before")')).toBe("");
      expect(question(f.editor)).toEqual(["mx", "Name: ", "typed before"]);
      // a quote in a text ends no string
      expect(valueOf(f.editor, '(read-string "Say \\"hi\\"" "a\\"b")')).toBe("");
      expect(question(f.editor)).toEqual(["mx", 'Say "hi"', 'a"b']);
      expect([executeTlisp(f.editor, "(buffer-current)").value, bufferText(f.editor)]).toEqual(["a.txt", "one\n"]);
    } finally {
      f.dispose();
    }
  });

  test("the text typed reaches the accept function the caller named, on Enter, once; the question is closed, the editor is back in the normal state and the history named keeps the text", async () => {
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, "(defvar rs499-got (list))");
      executeTlisp(f.editor, "(defun rs499-take (text) (setq rs499-got (append rs499-got (list text))))");
      executeTlisp(f.editor, '(read-string "Name: " "" "rs499-history" "rs499-take")');
      await typeInto(f.editor, "ab");
      // nothing reached the accept function before Enter
      expect([question(f.editor), valueOf(f.editor, "(length rs499-got)"), history(f.editor, "rs499-history")]).toEqual([["mx", "Name: ", "ab"], 0, []]);
      await f.editor.handleKey("Enter");
      expect([
        question(f.editor),
        executeTlisp(f.editor, "(buffer-current)").value,
        valueOf(f.editor, "(length rs499-got)"),
        valueOf(f.editor, "(nth 0 rs499-got)"),
        history(f.editor, "rs499-history"),
      ]).toEqual([null, "a.txt", 1, "ab", ["ab"]]);
    } finally {
      f.dispose();
    }
  });

  test("the accept function may be named by a symbol; Escape closes the question and nothing reaches it, neither is the text kept in the history", async () => {
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, "(defvar rs499-got (list))");
      executeTlisp(f.editor, "(defun rs499-take (text) (setq rs499-got (append rs499-got (list text))))");
      executeTlisp(f.editor, '(read-string "Name: " "" "rs499-history" (quote rs499-take))');
      await typeInto(f.editor, "cd");
      expect(question(f.editor)).toEqual(["mx", "Name: ", "cd"]);
      await f.editor.handleKey("Escape");
      expect([question(f.editor), valueOf(f.editor, "(length rs499-got)"), history(f.editor, "rs499-history")]).toEqual([null, 0, []]);
    } finally {
      f.dispose();
    }
  });

  test("with no accept function named, Enter closes the question, ends in no error and keeps the text in the history read-string-history", async () => {
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      executeTlisp(f.editor, '(read-string "Name: ")');
      await typeInto(f.editor, "x");
      await f.editor.handleKey("Enter");
      expect(question(f.editor)).toBeNull();
      expect(String(valueOf(f.editor, "(editor-status)"))).not.toContain("callable");
      expect(history(f.editor, "read-string-history")).toEqual(["x"]);
    } finally {
      f.dispose();
    }
  });

  test("a call that is refused opens nothing: no prompt, a prompt or a text that is not a string, an accept function that is not a name", async () => {
    const f = await createEditorFixture({ initialContent: "one\n", bufferName: "a.txt" });
    try {
      const refusal = (expression: string): string => {
        const r = f.editor.getInterpreter().execute(expression) as { _tag: string; left?: { message?: string } };
        if (r._tag !== "Left") throw new Error(`not refused: ${expression}`);
        return r.left?.message ?? "<no message>";
      };
      expect(refusal("(read-string)")).toBe("read-string requires 1 argument: prompt");
      expect(refusal("(read-string 1)")).toBe("read-string prompt must be a string");
      expect(refusal('(read-string "Name: " 1)')).toBe("read-string initial-input must be a string");
      expect(refusal('(read-string "Name: " "" 1)')).toBe("read-string history must be a string");
      expect(refusal('(read-string "Name: " "" "h" (list "rs499-take"))')).toBe("read-string accept-function must be a name: a string or a symbol");
      expect([question(f.editor), bufferText(f.editor)]).toEqual([null, "one\n"]);
    } finally {
      f.dispose();
    }
  });

  // the second key that goes through the name. On the head before #499 the key folded nothing in particular: the word
  // was the empty string, every heading holds it, and the heading `Other` is not collapsed.
  test(", f in a markdown buffer asks for the word; the word typed, then Enter, is the word the sparse tree is made with", async () => {
    const ed = await setupMdEditor("# Title\n## Important\ncontent\n## Other\nmore content");
    executeTlisp(ed, '(major-mode-set "markdown")');
    await ed.handleKey(",");
    await ed.handleKey("f");
    expect(question(ed)).toEqual(["mx", "Filter: ", ""]);
    await typeInto(ed, "Important");
    expect(question(ed)).toEqual(["mx", "Filter: ", "Important"]);
    await ed.handleKey("Enter");
    // the question is closed, the note names the word typed, and the heading that does not hold it is folded
    expect([question(ed), ed.getState().statusMessage, executeTlisp(ed, "(fold-is-collapsed 3)").value]).toEqual([null, "Sparse tree: matching Important", true]);
  });

  // #499. The three commands of the markdown that no key reaches. Each asked through `read-string` with no accept
  // function named, and went on with the empty string. Each is an opener and its accept function now.
  // On the head before #499 every row is red: no question opens, the command says Cancelled at once, and no link is
  // inserted and no file renamed.
  test("markdown-insert-link asks the URL and then the text of the link; each Enter hands the text typed to the function of that answer, and the two make the link", async () => {
    const ed = await setupMdEditor("one\n");
    // Enter on an empty URL closes the question and says Cancelled: the second question does not open
    executeTlisp(ed, "(markdown-insert-link)");
    await ed.handleKey("Enter");
    expect([question(ed), ed.getState().statusMessage, bufferText(ed)]).toEqual([null, "Cancelled", "one\n"]);
    // Escape on the second question inserts nothing
    executeTlisp(ed, "(markdown-insert-link)");
    await typeInto(ed, "https://example.org/old");
    await ed.handleKey("Enter");
    expect(question(ed)).toEqual(["mx", "Link text: ", ""]);
    await typeInto(ed, "not inserted");
    await ed.handleKey("Escape");
    expect([question(ed), bufferText(ed)]).toEqual([null, "one\n"]);
    // the two answers, each typed in its own question
    executeTlisp(ed, "(markdown-insert-link)");
    expect([question(ed), bufferText(ed)]).toEqual([["mx", "URL: ", ""], "one\n"]);
    await typeInto(ed, "https://example.org");
    expect(question(ed)).toEqual(["mx", "URL: ", "https://example.org"]);
    await ed.handleKey("Enter");
    // the first question is closed before its accept function opens the second: ONE question is open, for the text
    expect([question(ed), executeTlisp(ed, "(editor-mode)").value, bufferText(ed)]).toEqual([["mx", "Link text: ", ""], "mx", "one\n"]);
    await typeInto(ed, "the doc");
    await ed.handleKey("Enter");
    // no question is open, the editor is back in the normal state, and the link is made of the two texts typed (not
    // of the URL left by the Escape)
    const link = "[the doc](https://example.org)";
    expect([question(ed), executeTlisp(ed, "(editor-mode)").value, ed.getState().statusMessage, bufferText(ed).replace(link, "")]).toEqual([null, "normal", "Link inserted", "one\n"]);
  });

  test("markdown-insert-link-to-file asks the name; the name typed, then Enter, inserts the wiki link, and Escape inserts nothing", async () => {
    const ed = await setupMdEditor("one\n");
    executeTlisp(ed, "(markdown-insert-link-to-file)");
    expect([question(ed), bufferText(ed)]).toEqual([["mx", "Link to: ", ""], "one\n"]);
    await typeInto(ed, "note-b");
    await ed.handleKey("Escape");
    expect([question(ed), bufferText(ed)]).toEqual([null, "one\n"]);
    executeTlisp(ed, "(markdown-insert-link-to-file)");
    await typeInto(ed, "note-b");
    await ed.handleKey("Enter");
    expect([question(ed), executeTlisp(ed, "(editor-mode)").value, ed.getState().statusMessage, bufferText(ed).replace("[[note-b]]", "")]).toEqual([null, "normal", "Inserted link to note-b", "one\n"]);
  });

  // The command reads the notes of the working folder of the process (`*.md`) and renames to a path relative to it,
  // so the row works in a private folder of its own and never in the checkout.
  test("markdown-rename-note asks the new name; the name typed, then Enter, renames the file of the note and writes the new name in the links of the other notes, and Escape renames nothing", async () => {
    const root = mkdtempSync(join(realpathSync(tmpdir()), "ps564-"));
    writeFileSync(join(root, "note-a.md"), "# A\n");
    writeFileSync(join(root, "note-b.md"), "[[note-a]]\n");
    const a = join(root, "note-a.md"), renamed = join(root, "renamed.md");
    try {
      const ed = await setupMdEditor("# A\n", a);
      executeTlisp(ed, "(markdown-rename-note)");
      expect([question(ed), bufferText(ed)]).toEqual([["mx", "New name: ", ""], "# A\n"]);
      await typeInto(ed, "renamed");
      await ed.handleKey("Escape");
      expect([question(ed), existsSync(a), existsSync(renamed)]).toEqual([null, true, false]);
      executeTlisp(ed, "(markdown-rename-note)");
      await typeInto(ed, "renamed");
      const before = process.cwd();
      process.chdir(root);
      try {
        await ed.handleKey("Enter");
      } finally {
        process.chdir(before);
      }
      expect([question(ed), ed.getState().statusMessage, existsSync(a), existsSync(renamed)]).toEqual([null, "Renamed to renamed.md", false, true]);
      expect([readFileSync(renamed, "utf8"), readFileSync(join(root, "note-b.md"), "utf8")]).toEqual(["# A\n", "[[renamed]]\n"]);
    } finally {
      removeProject(root);
    }
  });
});

// #499, the question on the screen of a REAL client. The witness of the operator copies the files under test/ alone
// onto the code before the fix, so a row through the real client stands in this file, where that witness runs it.
// The model is client-input-order.test.ts: a daemon of the test on its own socket, a private HOME, the real client in
// a pseudo-terminal; the keys are written to the terminal and the screen is read from what the client writes (the
// terminal itself, not the session of the editor).
// On the head before #499 the screen shows *Search Results* at once and never the prompt: the row ends by its deadline.
describe("#499 a question of read-string on the screen of the real client", () => {
  const COLS = 140, ROWS = 30;
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(realpathSync(tmpdir()), "ps564-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("read-string-499"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });
  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    removeProject(isoHome);
  });

  test("SPC p s: the question is on the screen with what is typed in it; Enter shows the lines that hold the text typed alone", async () => {
    const root = project();
    try {
      const editor = (server as unknown as { editor: Editor }).editor;
      executeTlisp(editor, `(project-root-set ${ROOT(root)})`);
      // a buffer of three lines is on the screen when the client starts (the witness key of takeKeys moves on its first line)
      executeTlisp(editor, '(progn (buffer-create "notes.txt") (switch-to-buffer "notes.txt") (buffer-insert-at-position 0 0 "one two\\nthree\\nfour\\n") (cursor-move 0 0) nil)');
      client = startTuiInPty(sockPath, isoHome, COLS, ROWS);
      await client.waitForFrame(() => true, "the first frame of the client", client.mark());
      await client.takeKeys();
      // the three keys of a user: SPC, p, s
      let mark = client.mark();
      client.write(" ps");
      const asked = await client.waitForFrame((frame) => frame.text.includes("Search:"), "the question on the screen", mark);
      // the question is open on the screen and nothing was searched before the answer
      if (!/--M-X--/.test(asked.text)) throw new Error(`expected the state M-X on the mode line; the screen:\n${asked.text}`);
      if (asked.text.includes("has it")) throw new Error(`a search ran before the answer; the screen:\n${asked.text}`);
      mark = client.mark();
      client.write("beta");
      const typed = await client.waitForFrame((frame) => frame.text.includes("Search: beta"), "the text typed, in the question on the screen", mark);
      if (typed.text.includes("alpha has it")) throw new Error(`a search ran before Enter; the screen:\n${typed.text}`);
      mark = client.mark();
      client.write("\r");
      // the prompt and the input are one row of the screen (render/minibuffer.ts); after Enter the buffer of the results is on it
      const done = await client.waitForFrame((frame) => frame.text.includes("beta has it") && /--NORMAL--/.test(frame.text), "the lines that hold the text typed, on the screen", mark);
      if (done.text.includes("alpha has it")) throw new Error(`the results hold a line the text typed is not in; the screen:\n${done.text}`);
      expect(String(executeTlisp(editor, "(buffer-current)").value)).toBe("*Search Results*");
    } finally {
      removeProject(root);
    }
  }, 120_000);
});
