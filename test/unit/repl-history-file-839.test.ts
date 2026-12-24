import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEditorFixture, executeTlisp, type EditorFixture } from "../helpers/editor-fixture.ts";
import { privateHomePerRow } from "../helpers/private-home.ts";
import { MockFileSystem } from "../mocks/filesystem.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { Either } from "../../src/utils/task-either.ts";

/**
 * #839, piece 3, item 3 — a history of the REPL kept across sessions, in an editor of the process: the file each
 * input goes to (C-1), what a new session reads (C-2), how the session goes on (C-3), what is kept and how many
 * (C-4), a damaged file (C-5), the length of the file (C-6), a file that cannot be written (C-7) and the two
 * settings (C-8). Every row has a HOME of its own: the file of the history is under it. A new session is a new
 * editor under the same HOME, where nothing is set by an eval. The history is private to the module of the REPL:
 * no row reads it through the registry of the modules; every row reads the prompt after a key, the list of the
 * search, the file on the disk and the status line. The keys in a real terminal are read by
 * `repl-history-file-client-839.test.ts`; the rows of the search itself are those of item 2.
 */

const plain = (value: unknown): unknown => {
  const v = value as { type?: string; value?: unknown } | null;
  if (!v || typeof v !== "object") return value;
  if (v.type === "list" && Array.isArray(v.value)) return v.value.map(plain);
  if (v.type === "hashmap" && v.value instanceof Map) return Object.fromEntries([...v.value.entries()].map(([k, x]) => [k, plain(x)]));
  return v.value;
};
const ev = (editor: Editor, code: string): unknown => plain(executeTlisp(editor, code));
const PROMPT = "TLISP> ";
const NL = String.fromCharCode(10);
/** Three inputs for most rows, named from the newest: H0 is the last evaluated, H2 the first. */
const H2 = "(+ 1 2)", H1 = "(buffer-name)", H0 = "(zz-last)";
const NO_HISTORY = "The history of the REPL is empty: evaluate a form at its prompt first";
const hex = (text: string): string => Buffer.from(text, "utf8").toString("hex");
/** A file of the history as the editor writes it: one line by input, the oldest first. */
const fileOf = (...inputs: string[]): string => inputs.map((input) => hex(input) + NL).join("");
const SET = "editor/commands/tlisp-repl/";

describe("#839 piece 3, item 3 — a history of the REPL kept across sessions", () => {
  const home = privateHomePerRow("rhf839-home-");
  let fixtures: EditorFixture[];
  let editors: Editor[];
  let file: string;
  beforeEach(() => {
    home.enter();
    fixtures = [];
    editors = [];
    file = join(home.path(), ".config", "tmax", "tlisp-repl-history");
  });
  afterEach(async () => {
    for (const fixture of fixtures) await fixture.dispose();
    home.leave();
  });

  /** A new editor under the HOME of the row, the REPL opened by its command: a session. With INIT, it is the init file of the editor, in the file system the editor is given (a test gives it one in memory: the editor reads no init file from the disk). */
  const session = async (init?: string): Promise<Editor> => {
    const filesystem = new MockFileSystem();
    if (init !== undefined) await filesystem.writeFile("/zz-init-839.tlisp", init);
    const fixture = await createEditorFixture({ initialContent: "", filesystem, ...(init !== undefined ? { initFilePath: "/zz-init-839.tlisp" } : {}) });
    fixtures.push(fixture);
    const editor = fixture.editor;
    editors.push(editor);
    executeTlisp(editor, "(require-module editor/commands/tlisp-repl)");
    executeTlisp(editor, "(require-module editor/completion/at-point)");
    executeTlisp(editor, "(completion-at-point-trigger-set nil)"); // the popup is not what these rows measure
    executeTlisp(editor, "(tlisp-repl)");
    return editor;
  };
  /** The first session (the one of the rows that need one editor alone). */
  const first = async (): Promise<Editor> => (await session()) as Editor;
  const key = (editor: Editor, name: string): Promise<void> => editor.handleKey(name);
  const type = async (editor: Editor, text: string): Promise<void> => { for (const ch of text) await key(editor, ch); };
  const lineCount = (editor: Editor): number => Number(ev(editor, "(buffer-line-count)"));
  const line = (editor: Editor, n: number): string => String(ev(editor, `(buffer-line ${n})`));
  const lastLine = (editor: Editor): string => line(editor, lineCount(editor) - 1);
  const mode = (editor: Editor): string => String(editor.getState().mode);
  const status = (editor: Editor): string => String(editor.getState().statusMessage ?? "");
  /** INPUT typed at an empty prompt and evaluated by Enter: its line and what the evaluation printed are under it. */
  const evaluate = async (editor: Editor, input: string): Promise<void> => {
    expect(lastLine(editor)).toBe(PROMPT); // the row proves its own setup: the prompt is empty
    await type(editor, input);
    await key(editor, "Enter");
    expect(lastLine(editor)).toBe(PROMPT);
  };
  /** The values of the list of the search, read while the search is open. */
  const list = (editor: Editor): string[] => {
    const sessionOfPrompt = ev(editor, "(minibuffer-state-get)") as { matches: { value: string }[] } | null;
    if (!sessionOfPrompt) throw new Error("no prompt of the search is open");
    return sessionOfPrompt.matches.map((match) => match.value);
  };
  /** M-r, what its list holds, then Escape: the draft is as it was. */
  const searchValues = async (editor: Editor): Promise<string[]> => {
    await key(editor, "M-r");
    const values = list(editor);
    await key(editor, "Escape");
    return values;
  };
  /** The file on the disk: its lines decoded, the oldest first; null when the file is not there. */
  const lines = (): string[] | null => {
    if (!existsSync(file)) return null;
    const text = readFileSync(file, "utf8");
    return text.split(NL).slice(0, -1).map((one) => Buffer.from(one, "hex").toString("utf8"));
  };
  const textOfFile = (): string | null => (existsSync(file) ? readFileSync(file, "utf8") : null);
  /** The file is written by hand, as the editor would have written it. Its folder is made. */
  const writeFile = (text: string): void => {
    mkdirSync(join(home.path(), ".config", "tmax"), { recursive: true });
    writeFileSync(file, text);
  };

  // ── C-1: the file ────────────────────────────────────────────────────────────────────────────────────

  test("C-1 each input evaluated at the prompt adds ONE line to ~/.config/tmax/tlisp-repl-history: the input in hexadecimal and a newline, the oldest first; the line is on the disk when Enter ends; the folder of the configuration, which this editor did not have, is made", async () => {
    const editor = await first();
    expect(existsSync(join(home.path(), ".config"))).toBe(false); // the row proves its own setup: no folder of configuration is there
    const inputs = [H2, H1, "(car 1)", "zz-typed-set"]; // a value, a string, an error, a bare symbol
    for (const input of inputs) await evaluate(editor, input);
    expect(textOfFile()).toBe(fileOf(...inputs));
    expect(lines()).toEqual(inputs);
  }, 60_000);

  test("C-1 with the folder of the configuration there (as a daemon makes it), an input at the prompt leaves the status line as it was before it: the folder is asked for at no other time", async () => {
    writeFile(fileOf(H2));
    const editor = await session();
    await key(editor, "Down"); // a key that says nothing: the status line is read as it is
    const before = status(editor);
    await evaluate(editor, H1);
    expect([lines(), status(editor)]).toEqual([[H2, H1], before]);
  }, 60_000);

  test("C-1 an input of several lines is one line of the file and comes back whole", async () => {
    const editor = await first();
    await type(editor, "(defun zz (x)");
    await key(editor, "Enter"); // the input is not complete: a line is added
    expect(lastLine(editor)).not.toBe(PROMPT + "(defun zz (x)"); // the row proves its own setup: the draft has two lines
    await type(editor, "  (+ x 1))");
    await key(editor, "Enter");
    const input = "(defun zz (x)" + NL + "  (+ x 1))";
    expect([textOfFile(), lines()]).toEqual([fileOf(input), [input]]);
    await fixtures[0]!.dispose();
    const two = await session();
    await key(two, "Up");
    // the input stands at the prompt on its two lines, whole
    expect([lineCount(two), line(two, 0), lastLine(two)]).toEqual([2, PROMPT + "(defun zz (x)", "  (+ x 1))"]);
  }, 60_000);

  test("C-1 an input recalled with Up and evaluated again is a second line of the file", async () => {
    const editor = await first();
    await evaluate(editor, H2);
    await evaluate(editor, H1);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H1); // the row proves its own setup: the input is at the prompt
    await key(editor, "Enter");
    expect(lines()).toEqual([H2, H1, H1]);
  }, 60_000);

  test("C-1 a form printed in the REPL by SPC l l adds no line", async () => {
    const editor = await first();
    await evaluate(editor, H2);
    executeTlisp(editor, '(progn (buffer-create "zz-hist-file.tlisp") (buffer-switch "zz-hist-file.tlisp") (major-mode-set "lisp") (buffer-insert-at-position 0 0 "(+ 20 20)") (cursor-move 0 4) (tlisp-repl-eval-at-point))');
    const replText = String(ev(editor, '(progn (buffer-switch "*tlisp-repl*") (buffer-text))'));
    expect(replText).toContain("TLISP> (+ 20 20)"); // the row proves its own setup: the form was printed in the REPL
    expect(replText).toContain("=> 40");
    expect(lines()).toEqual([H2]); // the input evaluated at the prompt alone
  }, 60_000);

  // ── C-2: a new session reads the file ────────────────────────────────────────────────────────────────

  test("C-2 a new editor under the same HOME has the inputs of the file: it reads the file when it starts. Up gives the newest input of the file, Up again the one before, and no further; Down past the newest gives the draft back", async () => {
    const one = await first();
    await evaluate(one, H2);
    await evaluate(one, H1);
    await evaluate(one, H0);
    await fixtures[0]!.dispose();
    expect(lines()).toEqual([H2, H1, H0]); // the row proves its own setup: the file holds the three inputs
    const two = await session();
    expect(lastLine(two)).toBe(PROMPT);
    await type(two, "dra");
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + H0);
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + H1);
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + H2);
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + H2); // there is no input before the first
    await key(two, "Down");
    await key(two, "Down");
    await key(two, "Down");
    expect(lastLine(two)).toBe(PROMPT + "dra"); // the draft typed before the first Up
  }, 60_000);

  test("C-2 M-p and M-n recall the inputs of the file as Up and Down do", async () => {
    const one = await first();
    await evaluate(one, H2);
    await evaluate(one, H1);
    await fixtures[0]!.dispose();
    const two = await session();
    await key(two, "M-p");
    expect(lastLine(two)).toBe(PROMPT + H1);
    await key(two, "M-p");
    expect(lastLine(two)).toBe(PROMPT + H2);
    await key(two, "M-n");
    expect(lastLine(two)).toBe(PROMPT + H1);
    await key(two, "M-n");
    expect(lastLine(two)).toBe(PROMPT);
  }, 60_000);

  test("C-2 M-r opens the search over the inputs of the file, the newest first; Enter in the search puts the input chosen at the prompt and evaluates nothing", async () => {
    const one = await first();
    await evaluate(one, H2);
    await evaluate(one, H1);
    await evaluate(one, H0);
    await fixtures[0]!.dispose();
    const two = await session();
    await key(two, "M-r");
    expect(mode(two)).toBe("mx"); // the row proves its own setup: the search is open
    expect(list(two)).toEqual([H0, H1, H2]);
    await type(two, "buf");
    expect(list(two)).toEqual([H1]);
    await key(two, "Enter");
    expect([mode(two), lineCount(two), lastLine(two)]).toEqual(["insert", 1, PROMPT + H1]);
  }, 60_000);

  test("C-2 the file is read ONCE by an editor, when it starts: a line another editor appends after that is in no list of this editor, and is met by the next editor (Q-R, built on the recommended option)", async () => {
    writeFile(fileOf(H2, H1, H0));
    const two = await session();
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + H0); // the file was read
    writeFile(fileOf(H2, H1, H0, "(zz-of-another-editor)"));
    expect(lines()).toHaveLength(4); // the row proves its own setup: the file holds a fourth line now
    await key(two, "Down");
    expect(await searchValues(two)).toEqual([H0, H1, H2]); // three, not four
    await fixtures[0]!.dispose();
    const three = await session();
    expect(await searchValues(three)).toEqual(["(zz-of-another-editor)", H0, H1, H2]);
  }, 60_000);

  // ── C-3: the session goes on ─────────────────────────────────────────────────────────────────────────

  test("C-3 an input evaluated in the new session stands before the inputs of the file in the history and after them in the file", async () => {
    const one = await first();
    await evaluate(one, H2);
    await evaluate(one, H1);
    await fixtures[0]!.dispose();
    const two = await session();
    await evaluate(two, "(zz-second-session)");
    expect(lines()).toEqual([H2, H1, "(zz-second-session)"]);
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + "(zz-second-session)");
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + H1);
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT + H2);
    expect(await searchValues(two)).toEqual(["(zz-second-session)", H1, H2]);
  }, 60_000);

  test("C-3 an input that both sessions evaluated is twice in the file and twice in the list", async () => {
    const one = await first();
    await evaluate(one, H2);
    await evaluate(one, H1);
    await fixtures[0]!.dispose();
    const two = await session();
    await evaluate(two, H1);
    expect(lines()).toEqual([H2, H1, H1]);
    expect(await searchValues(two)).toEqual([H1, H1, H2]);
  }, 60_000);

  // ── C-4: what is kept, and how many ───────────────────────────────────────────────────────────────────

  test("C-4 the defaults: tlisp-repl-history-size is 1000 and tlisp-repl-history-file names the file under the folder of the configuration; both are read from outside the module by their qualified names", async () => {
    const editor = await first();
    expect([ev(editor, SET + "tlisp-repl-history-size"), ev(editor, SET + "tlisp-repl-history-file")]).toEqual([1000, "~/.config/tmax/tlisp-repl-history"]);
  }, 60_000);

  test("C-4 the history of a session holds at most tlisp-repl-history-size inputs, the newest: a file of 1,500 lines gives 1,000, the newest line the first of them", async () => {
    const old = Array.from({ length: 1500 }, (_, i) => `(zz-old-${i})`);
    writeFile(fileOf(...old));
    const editor = await session();
    expect(await searchValues(editor)).toEqual([...old].reverse().slice(0, 1000));
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + "(zz-old-1499)");
  }, 60_000);

  // ── C-5: a damaged file ───────────────────────────────────────────────────────────────────────────────

  test("C-5 a last line cut before its newline is dropped, and the lines before it are kept", async () => {
    writeFile(fileOf(H2, H1) + "28636172");
    const editor = await session();
    expect(await searchValues(editor)).toEqual([H1, H2]);
  }, 60_000);

  test("C-5 a line a person wrote, between two good ones, is dropped alone", async () => {
    writeFile(fileOf(H2) + "this is not hex" + NL + fileOf(H0));
    const editor = await session();
    expect(await searchValues(editor)).toEqual([H0, H2]);
  }, 60_000);

  test("C-5 a line with an odd count of digits, a line in upper case and an empty line are each dropped alone", async () => {
    writeFile(fileOf(H2) + "616" + NL + hex(H1).toUpperCase() + NL + NL + fileOf(H0));
    expect(lines()).toEqual([H2, Buffer.from("616", "hex").toString("utf8"), H1, "", H0]); // what a reader that decodes everything would answer: four inputs more than the editor keeps
    const editor = await session();
    expect(await searchValues(editor)).toEqual([H0, H2]);
  }, 60_000);

  test("C-5 an empty file gives an empty history (as on main); the first input evaluated makes its line", async () => {
    writeFile("");
    const editor = await session();
    await key(editor, "M-r");
    expect([status(editor), ev(editor, "(minibuffer-active)")]).toEqual([NO_HISTORY, false]);
    await key(editor, "Up");
    expect([lastLine(editor), mode(editor)]).toEqual([PROMPT, "insert"]); // Up changes nothing (no prompt was opened: there is nothing to leave)
    await evaluate(editor, H2);
    expect(lines()).toEqual([H2]);
  }, 60_000);

  test("C-5 a file that is not text gives an empty history (as on main); an input evaluated is appended after it, as its own line", async () => {
    mkdirSync(join(home.path(), ".config", "tmax"), { recursive: true });
    writeFileSync(file, Buffer.from([0xff, 0xfe, 0x00, 0x81]));
    const editor = await session();
    await key(editor, "M-r");
    expect([status(editor), ev(editor, "(minibuffer-active)")]).toEqual([NO_HISTORY, false]);
    await key(editor, "Up");
    expect([lastLine(editor), mode(editor)]).toEqual([PROMPT, "insert"]); // Up changes nothing (no prompt was opened: there is nothing to leave)
    await evaluate(editor, H2);
    const text = readFileSync(file);
    expect(text.subarray(text.length - hex(H2).length - 1).toString("utf8")).toBe(hex(H2) + NL);
  }, 60_000);

  // ── C-6: the length of the file ───────────────────────────────────────────────────────────────────────

  test("C-6 after tlisp-repl-history-size inputs evaluated since the file was read, the file is written again with its own newest lines, each ended by a newline; the inputs after are appended as before", async () => {
    writeFile(fileOf("(zz-a)", "(zz-b)", "(zz-c)", "(zz-d)", "(zz-e)"));
    const editor = await session();
    executeTlisp(editor, `(${SET}tlisp-repl-set-history-size 5)`);
    const ofSession = ["(zz-1)", "(zz-2)", "(zz-3)", "(zz-4)", "(zz-5)", "(zz-6)"];
    for (const input of ofSession.slice(0, 4)) await evaluate(editor, input);
    expect(lines()).toEqual(["(zz-a)", "(zz-b)", "(zz-c)", "(zz-d)", "(zz-e)", ...ofSession.slice(0, 4)]); // nine lines: the cut did not come yet
    await evaluate(editor, ofSession[4]!);
    expect(textOfFile()).toBe(fileOf(...ofSession.slice(0, 5))); // the cut: the five of this session, the oldest first
    await evaluate(editor, ofSession[5]!);
    expect(lines()).toEqual(ofSession);
    // the history in memory holds at most the length: the newest five of the six inputs of the session
    expect(await searchValues(editor)).toEqual([...ofSession].reverse().slice(0, 5));
  }, 60_000);

  test("C-6 the cut keeps the newest lines OF THE FILE, read again at that moment: a line another editor appended is kept, as the file says (Q-R)", async () => {
    writeFile(fileOf("(zz-a)", "(zz-b)", "(zz-c)"));
    const editor = await session();
    executeTlisp(editor, `(${SET}tlisp-repl-set-history-size 4)`);
    await evaluate(editor, "(zz-1)");
    await evaluate(editor, "(zz-2)");
    await evaluate(editor, "(zz-3)");
    writeFile(textOfFile()! + fileOf("(zz-of-another-editor)")); // appended by hand, as another editor would
    expect(lines()).toHaveLength(7); // the row proves its own setup
    await evaluate(editor, "(zz-4)"); // the fourth since the read: the cut
    expect(lines()).toEqual(["(zz-2)", "(zz-3)", "(zz-of-another-editor)", "(zz-4)"]);
    // the history in memory is what the file kept then
    expect(await searchValues(editor)).toEqual(["(zz-4)", "(zz-of-another-editor)", "(zz-3)", "(zz-2)"]);
  }, 60_000);

  // ── C-10: the manual and the page of the mode ───────────────────────────────────────────────────────────

  test("C-10 the manual of the editor tells, in its section of the buffer of the REPL, that the history is kept from one session to the next: the file, the length and the two functions that set them; the built tmax.info says the same; the page of the mode says it too", async () => {
    const manual = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.texinfo"), "utf8");
    const start = manual.indexOf("@node The Buffer of the REPL");
    expect(start).toBeGreaterThan(0); // the row proves its own setup: the section is found
    const section = manual.slice(start, manual.indexOf("@node ", start + 1));
    const info = readFileSync(join(import.meta.dir, "../../docs/tmax/tmax.info"), "utf8");
    const said = ["The history is kept from one session to the next", "~/.config/tmax/tlisp-repl-history", "tlisp-repl-set-history-size", "tlisp-repl-set-history-file", "The newest 1,000 inputs are kept"];
    expect(said.map((text) => section.includes(text))).toEqual(said.map(() => true));
    // the built info breaks its lines and closes a path with an apostrophe: both sides are folded before they are compared
    const fold = (text: string): string => text.replace(/[\s'\u2018\u2019]+/g, " ");
    expect(said.map((text) => fold(info).includes(fold(text)))).toEqual(said.map(() => true));
    const module = readFileSync(join(import.meta.dir, "../../src/tlisp/core/commands/tlisp-repl.tlisp"), "utf8");
    const page = module.split("\n").filter((one) => one.includes('(major-mode-doc "tlisp-repl-mode"')).join("\n");
    expect(page.includes("The history is kept from one session to the next.")).toBe(true);
    await first(); // an editor is made, as in every row: the row reads no key
  }, 60_000);

  // ── C-7: a file that cannot be written ────────────────────────────────────────────────────────────────

  test("C-7 with a folder in the place of the file the input is evaluated and its value printed, the prompt is back in the insert state, Up recalls the input, and the status line says that the history was not written, with the message of the error; the next input does the same", async () => {
    mkdirSync(file, { recursive: true });
    const editor = await session();
    await type(editor, H2);
    await key(editor, "Enter");
    expect([line(editor, 0), line(editor, 1), lastLine(editor), mode(editor)]).toEqual([PROMPT + H2, "=> 3", PROMPT, "insert"]);
    expect(status(editor)).toContain("not written");
    expect(status(editor)).toContain("EISDIR");
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H2);
    await key(editor, "Down");
    expect(lastLine(editor)).toBe(PROMPT);
    await evaluate(editor, H1);
    expect([line(editor, 2), status(editor)]).toEqual([PROMPT + H1, expect.stringContaining("not written")]);
    expect(statSync(file).isDirectory()).toBe(true); // the folder is still a folder: nothing was written
  }, 60_000);

  test("C-7 with a folder of the configuration that cannot be made (the door mkdir answers an error): the input is evaluated and its value printed, the prompt is back in the insert state, Up recalls the input, and the status line says that the history was not written, with the message", async () => {
    const editor = await session();
    expect(existsSync(join(home.path(), ".config"))).toBe(false); // the row proves its own setup: the folder is not there, so it is asked for
    let asked = 0;
    // biome-ignore lint/suspicious/noExplicitAny: a row replaces a primitive in the editor of its own session, to prove the call
    (editor.getInterpreter() as any).defineBuiltin("mkdir", () => { asked++; return Either.left({ type: "EvalError", variant: "RuntimeError", message: "mkdir: ~/.config/tmax: not made" }); });
    await type(editor, H2);
    await key(editor, "Enter");
    expect([line(editor, 0), line(editor, 1), lastLine(editor), mode(editor)]).toEqual([PROMPT + H2, "=> 3", PROMPT, "insert"]);
    expect([asked, status(editor)]).toEqual([1, "The history of the REPL was not written: mkdir: ~/.config/tmax: not made"]);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H2);
    expect(existsSync(file)).toBe(false);
  }, 60_000);

  test("C-8 the module loaded again keeps the inputs of the session when the file is set to nil: they live in the memory alone", async () => {
    const editor = await session(`(${SET}tlisp-repl-set-history-file nil)`);
    await evaluate(editor, H2);
    await evaluate(editor, H1);
    expect(ev(editor, '(reload-module "editor/commands/tlisp-repl")')).toBe(true); // the row proves its own setup: the module was loaded again
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H1);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H2);
  }, 60_000);

  // ── C-8: the two settings ─────────────────────────────────────────────────────────────────────────────

  test("C-8 tlisp-repl-set-history-file and tlisp-repl-set-history-size are functions of the module of the REPL among the callables of the editor, and are no command", async () => {
    const editor = await first();
    const all = ev(editor, "(callable-command-details)") as Record<string, unknown>[];
    const names = all.map((entry) => entry.name);
    expect(names).toEqual(expect.arrayContaining(["tlisp-repl-set-history-file", "tlisp-repl-set-history-size"]));
    const commands = ev(editor, "(mapcar (lambda (d) (hashmap-get d \"name\")) (callable-command-details t))") as string[];
    expect(commands).not.toContain("tlisp-repl-set-history-file");
    expect(commands).not.toContain("tlisp-repl-set-history-size");
  }, 60_000);

  test("C-8 set in the init file: a file set to nil keeps the history in the memory of the session alone — nothing is read and nothing is written, and Up recalls the inputs of the session", async () => {
    writeFile(fileOf(H2));
    const editor = await session(`(${SET}tlisp-repl-set-history-file nil)`);
    expect(ev(editor, SET + "tlisp-repl-history-file")).toBeNull(); // the row proves its own setup: the init file set the file to nil
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT); // the file on the disk was not read
    await evaluate(editor, H1);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H1);
    expect(textOfFile()).toBe(fileOf(H2)); // the file on the disk is as it was
  }, 60_000);

  test("C-8 a file set to nil in the init file, where no file is there: an input evaluated makes no file and no folder of the configuration, and the next editor under the same HOME meets nothing", async () => {
    const one = await session(`(${SET}tlisp-repl-set-history-file nil)`);
    expect(ev(one, SET + "tlisp-repl-history-file")).toBeNull(); // the row proves its own setup: the init file set the file to nil
    expect(existsSync(join(home.path(), ".config"))).toBe(false); // and no folder of the configuration is there
    await evaluate(one, H2);
    expect(existsSync(join(home.path(), ".config"))).toBe(false); // nothing was written: no folder, so no file
    expect(status(one)).not.toContain("not written"); // and nothing was asked for: the status line does not say that a write failed
    await fixtures[0]!.dispose();
    const two = await session();
    await key(two, "Up");
    expect(lastLine(two)).toBe(PROMPT); // the next editor meets nothing of the first
  }, 60_000);

  test("C-8 set in the init file: another path makes that file the one read and the one written", async () => {
    const other = join(home.path(), "zz-elsewhere", "history");
    mkdirSync(join(home.path(), "zz-elsewhere"), { recursive: true });
    writeFileSync(other, fileOf(H2));
    const editor = await session(`(${SET}tlisp-repl-set-history-file "${other}")`);
    await evaluate(editor, H1);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H1);
    await key(editor, "Up");
    expect(lastLine(editor)).toBe(PROMPT + H2); // read from the other file
    expect(readFileSync(other, "utf8")).toBe(fileOf(H2, H1));
    expect(existsSync(file)).toBe(false); // the file by default is not made
    expect(existsSync(join(home.path(), ".config"))).toBe(false); // and neither is its folder: the folder of another file is the person's to make
  }, 60_000);

  test("C-8 set in the init file: another length is the length kept", async () => {
    writeFile(fileOf("(zz-a)", "(zz-b)", "(zz-c)"));
    const editor = await session(`(${SET}tlisp-repl-set-history-size 2)`);
    expect(await searchValues(editor)).toEqual(["(zz-c)", "(zz-b)"]);
    expect([ev(editor, SET + "tlisp-repl-history-size"), textOfFile()]).toEqual([2, fileOf("(zz-a)", "(zz-b)", "(zz-c)")]); // the file itself is not cut at the reading
  }, 60_000);

});
