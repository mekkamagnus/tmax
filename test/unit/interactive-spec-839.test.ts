/**
 * @file interactive-spec-839.test.ts
 * @description #839 (piece 2, SPEC-839-p2): the argument string of `(interactive)` is read. A command
 *   declared `(interactive "spec")` invoked from M-x asks its arguments in the minibuffer, one prompt
 *   per code, in order — for the codes tmax asks today: `s` (a string), `n` (a number), `f` (a file),
 *   `b` (a buffer). A code tmax cannot ask, or a spec that is a form, is a clear error at the call.
 *   A bare `(interactive)` behaves exactly as before.
 *
 * The observable effect of every command of the rows: it SETS the defvar `mxi-839-log` to a list
 * that names the command and the values it received. Nothing else is asserted about the command.
 *
 * Levels:
 * 1. THE FACT (C-1, C-2): the spec is on the function; the primitive answers it.
 * 2. THE ASKING (C-3, C-4, C-5): M-x opens the prompts and delivers the values.
 * 3. THE CLEAR ERROR (C-6): an unaskable code and a form spec error at the call; the bare path is unchanged.
 * 4. THE REAL PATH (C-7): the prompts in the terminal client.
 */

import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Editor } from "../../src/editor/editor.ts";
import type { TLispValue } from "../../src/tlisp/types.ts";
import { createEditorFixture, createStartedEditor, executeTlisp, expectRight } from "../helpers/editor-fixture.ts";
import { createFunction, createNil } from "../../src/tlisp/values.ts";
import { Either } from "../../src/utils/task-either.ts";
import type { EditorFixture } from "../helpers/editor-fixture.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { restoreClientEnv, startTuiInPty, type PtyTuiClient, type ScreenFrame } from "../helpers/tui-client-pty.ts";

/** A T-Lisp form evaluated as a program evaluates it; its answer, or `ERROR …`. */
const ev = (ed: Editor, form: string): unknown => {
  const r = ed.getInterpreter().execute(form) as { _tag: "Left" | "Right"; left?: { variant: string; message: string }; right?: { type: string; value?: unknown } };
  if (r._tag === "Left") return `ERROR ${r.left?.variant}: ${r.left?.message}`;
  const plain = (v: unknown): unknown => {
    if (v === null || v === undefined || typeof v !== "object") return v;
    const x = v as { type?: string; value?: unknown };
    if (x.type === "list" && Array.isArray(x.value)) return x.value.map(plain);
    if (x.type === "nil") return null;
    if ("value" in x) return plain(x.value);
    return v;
  };
  return plain(r.right);
};

/** Define the commands of the rows in the editor: every one logs the values it received. */
const defineCommands = (ed: Editor): void => {
  executeTlisp(ed, '(defvar mxi-839-log nil)');
  executeTlisp(ed, '(defun mxi-839-string (name) "doc" (interactive "sName: ") (setq mxi-839-log (list "string" name)))');
  executeTlisp(ed, '(defun mxi-839-two (name count) "doc" (interactive "sName: \\nnCount: ") (setq mxi-839-log (list "two" name count)))');
  executeTlisp(ed, '(defun mxi-839-number (count) "doc" (interactive "nCount: ") (setq mxi-839-log (list "number" count)))');
  executeTlisp(ed, '(defun mxi-839-file (path) "doc" (interactive "fFile: ") (setq mxi-839-log (list "file" path)))');
  executeTlisp(ed, '(defun mxi-839-buffer (name) "doc" (interactive "bBuffer: ") (setq mxi-839-log (list "buffer" name)))');
  executeTlisp(ed, '(defun mxi-839-prefix () "doc" (interactive "p") (setq mxi-839-log (list "prefix")))');
  executeTlisp(ed, '(defun mxi-839-form (v) "doc" (interactive (list 1)) (setq mxi-839-log (list "form" v)))');
  executeTlisp(ed, '(defun mxi-839-bare () "doc" (interactive) (setq mxi-839-log (list "bare")))');
};

/** Drive M-x in an editor of the process: the keys, the name, Enter; then every answer. */
const mx = async (ed: Editor, name: string, answers: string[]): Promise<void> => {
  await ed.handleKey(" ");
  await ed.handleKey(";");
  for (const ch of name) await ed.handleKey(ch);
  await ed.handleKey("Enter");
  for (const answer of answers) {
    for (const ch of answer) await ed.handleKey(ch);
    await ed.handleKey("Enter");
  }
};

/** The prompt the minibuffer shows now (its text, without the input), or "" when no prompt is open. */
const promptNow = (ed: Editor): string => {
  const view = ed.getEditorState().minibufferView as unknown as { prompt?: string; input?: string } | undefined;
  return view?.prompt ?? "";
};
/** Arm `debugger-on-error` with a function that records each report it receives (the frames, by name). */
const recordedReports: TLispValue[][] = [];
const armTheErrorHook = (ed: Editor): void => {
  recordedReports.length = 0;
  ed.getInterpreter().globalEnv.define("debugger-on-error", createFunction((args) => {
    if (args[0]) recordedReports.push(args);
    return Either.right(createNil());
  }));
};
/** The names of the frames of each report the hook received, oldest first. */
const frameNamesOfReports = (): string[][] => recordedReports.map(([report]) => {
  const frames = ((report!.value as Map<string, TLispValue>).get("frames")?.value as TLispValue[] | undefined) ?? [];
  return frames.map((frame) => (frame.value as Map<string, TLispValue>).get("name")?.value as string);
});
/** The log the commands write, read back. */
const logOf = (ed: Editor): unknown => ev(ed, "mxi-839-log");

describe("#839-p2 C-1, C-2: the spec is a fact of the function", () => {
  test("C-1, C-2 the primitive answers the spec string of a defun declared with one, nil for a bare defun, nil for a builtin, nil for a name that is no function", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    expect(ev(ed, '(function-interactive-spec "mxi-839-string")')).toBe("sName: ");
    expect(ev(ed, '(function-interactive-spec "mxi-839-two")')).toBe("sName: \nnCount: ");
    expect(ev(ed, '(function-interactive-spec "mxi-839-bare")')).toBe(null);
    expect(ev(ed, '(function-interactive-spec "undo")')).toBe(null);
    expect(ev(ed, '(function-interactive-spec "mxi-839-no-such")')).toBe(null);
    // the flag of piece 1 is unchanged: the command with a spec is an M-x command candidate
    const names = (ev(ed, '(mapcar (lambda (d) (hashmap-get d "name")) (callable-command-details t))') as string[]);
    expect(names).toContain("mxi-839-string");
  });
});

describe("#839-p2 C-3: M-x asks, in order, and delivers the values", () => {
  test("C-3 one string code: M-x opens a prompt with the text of the spec, the answer reaches the command, the command runs with it", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await mx(ed, "mxi-839-string", ["hello"]);
    expect(logOf(ed)).toEqual(["string", "hello"]);
    expect(ed.getEditorState().mode).toBe("normal");
  });

  test("C-3 two codes: two prompts in the order of the spec, the values in order", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await ed.handleKey(" ");
    await ed.handleKey(";");
    for (const ch of "mxi-839-two") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    expect(promptNow(ed)).toBe("Name: "); // the first prompt, with the text of the spec
    for (const ch of "alpha") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    expect(promptNow(ed)).toBe("Count: "); // the second prompt, after the first answer
    for (const ch of "7") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    expect(logOf(ed)).toEqual(["two", "alpha", 7]);
    expect(promptNow(ed)).toBe("");
  });

  test("C-3 a command invoked with its arguments walks the door every command walks: the last command is its form, and no error is reported", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await mx(ed, "mxi-839-string", ["hello"]);
    expect(logOf(ed)).toEqual(["string", "hello"]);
    expect(ev(ed, "(last-command)")).toBe("(mxi-839-string)");
    expect(String(ed.getState().statusMessage)).not.toMatch(/Error/);
  });

  test("C-3 a failing command invoked with its arguments makes its own report to debugger-on-error: the frames of the FIRST report begin at the command, not at the accept chain (an evaluation of its own)", async () => {
    const ed = await createStartedEditor("");
    executeTlisp(ed, '(defun mxi-839-boom (name) "doc" (interactive "sName: ") (car name))');
    armTheErrorHook(ed);
    await ed.handleKey(" ");
    await ed.handleKey(";");
    for (const ch of "mxi-839-boom") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    for (const ch of "x") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    const reports = frameNamesOfReports();
    // the error goes on up the accept chain, which reports it again with its own frames: the report OF THE
    // COMMAND is the first
    expect(reports.length).toBeGreaterThanOrEqual(1);
    expect(reports[0]).toEqual(["car"]);
    expect(String(ed.getState().statusMessage)).toBe("car requires a list argument");
  });

  test("C-3 the prompt row of a string prompt shows the text of the spec", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await ed.handleKey(" ");
    await ed.handleKey(";");
    for (const ch of "mxi-839-string") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    const view = ed.getEditorState().minibufferView;
    const row = view ? (view as unknown as { prompt?: string }).prompt ?? "" : "";
    expect(row).toBe("Name: ");
    await ed.handleKey("Escape"); // leave the prompt: the rows after this one need no open prompt
  });
});

describe("#839-p2 C-4: a number", () => {
  test("C-4 the answer that is all digits reaches the command as a number", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await mx(ed, "mxi-839-number", ["42"]);
    expect(logOf(ed)).toEqual(["number", 42]);
  });

  test("C-4 a negative number is a number", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await mx(ed, "mxi-839-number", ["-3"]);
    expect(logOf(ed)).toEqual(["number", -3]);
  });

  test("C-4 an answer that is not a number opens the same prompt again; the command runs on the answer that is", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await ed.handleKey(" ");
    await ed.handleKey(";");
    for (const ch of "mxi-839-number") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    expect(promptNow(ed)).toBe("Count: ");
    for (const ch of "abc") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    expect(promptNow(ed)).toBe("Count: "); // THE SAME prompt, with its text, is open again
    expect(logOf(ed)).toBe(null); // and the command has not run
    for (const ch of "42") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    expect(logOf(ed)).toEqual(["number", 42]);
    expect(ev(ed, "(minibuffer-active)")).toBe(false); // the prompt is closed: the answer that was a number ended the read
  });
});

describe("#839-p2 C-5: a file and a buffer", () => {
  test("C-5 code f completes over files: the candidates name a file of the buffer's folder, the answer is the absolute path", async () => {
    const home = mkdtempSync(join(tmpdir(), "i839f-"));
    // the files are on the REAL disk: the primitive of read-dir reads it (fs.readdirSync), and the
    // table reads the directory of the current buffer (the Emacs default-directory)
    writeFileSync(join(home, "a.txt"), "a\n");
    writeFileSync(join(home, "target.txt"), "x\n");
    let fixture: EditorFixture | undefined;
    try {
      fixture = await createEditorFixture({ initialContent: "" });
      const ed = fixture.editor;
      executeTlisp(ed, `(set-buffer-filename "${join(home, "a.txt")}")`);
      defineCommands(ed);
      await ed.handleKey(" ");
      await ed.handleKey(";");
      for (const ch of "mxi-839-file") await ed.handleKey(ch);
      await ed.handleKey("Enter");
      for (const ch of "tar") await ed.handleKey(ch); // the rows fill as the input narrows the candidates
      const view = ed.getEditorState().minibufferView as unknown as { rows?: { segments: { text: string }[] }[] } | undefined;
      const rows = (view?.rows ?? []).map((r) => r.segments.map((s) => s.text).join(""));
      expect(rows.some((r) => r.includes("target.txt"))).toBe(true);
      for (const ch of "get.txt") await ed.handleKey(ch);
      await ed.handleKey("Enter");
      const log = logOf(ed) as string[];
      expect(log[0]).toBe("file");
      expect(log[1]).toBe(join(home, "target.txt")); // the absolute path, not the bare name
    } finally {
      fixture?.dispose();
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("C-5 code f takes the name of a file that does not exist yet, as every file prompt of the editor does", async () => {
    const home = mkdtempSync(join(tmpdir(), "i839f-"));
    let fixture: EditorFixture | undefined;
    try {
      fixture = await createEditorFixture({ initialContent: "" });
      const ed = fixture.editor;
      executeTlisp(ed, `(set-buffer-filename "${join(home, "a.txt")}")`);
      defineCommands(ed);
      await mx(ed, "mxi-839-file", ["not-yet.txt"]);
      // the name comes back AS TYPED (a candidate's value is absolute; a name that matches none is the
      // input), as every file prompt of the editor receives it: the command makes it what it needs
      expect(logOf(ed)).toEqual(["file", "not-yet.txt"]);
      expect(ed.getEditorState().mode).toBe("normal"); // the prompt closed on Enter: it was not refused
    } finally {
      fixture?.dispose();
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("C-5 code b completes over buffers: the candidates are the buffer names, the answer is the name", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    executeTlisp(ed, '(buffer-create "mxi-target")');
    await ed.handleKey(" ");
    await ed.handleKey(";");
    for (const ch of "mxi-839-buffer") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    for (const ch of "mxi") await ed.handleKey(ch); // the rows fill as the input narrows the candidates
    const view = ed.getEditorState().minibufferView as unknown as { rows?: { segments: { text: string }[] }[] } | undefined;
    const rows = (view?.rows ?? []).map((r) => r.segments.map((s) => s.text).join(""));
    expect(rows.some((r) => r.includes("mxi-target"))).toBe(true);
    for (const ch of "-target") await ed.handleKey(ch);
    await ed.handleKey("Enter");
    expect(logOf(ed)).toEqual(["buffer", "mxi-target"]);
  });
});

describe("#839-p2 C-6: the clear error at the call; the bare path unchanged", () => {
  test("C-6 a code tmax cannot ask errors at the call: no prompt, the message names the command and the code, the command does not run", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await mx(ed, "mxi-839-prefix", []);
    expect(logOf(ed)).toBe(null);
    expect(String(ed.getState().statusMessage)).toContain("mxi-839-prefix");
    expect(String(ed.getState().statusMessage)).toContain("\"p\""); // the code, quoted: the name of the command holds a p too
    expect(ed.getEditorState().mode).toBe("normal");
  });

  test("C-6 a spec that is a form errors at the call the same way", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await mx(ed, "mxi-839-form", []);
    expect(logOf(ed)).toBe(null);
    expect(String(ed.getState().statusMessage)).toContain("mxi-839-form");
    expect(ed.getEditorState().mode).toBe("normal");
  });

  test("C-6 a bare (interactive) behaves as before: M-x runs it with no prompt", async () => {
    const ed = await createStartedEditor("");
    defineCommands(ed);
    await mx(ed, "mxi-839-bare", []);
    expect(logOf(ed)).toEqual(["bare"]);
    expect(ed.getEditorState().mode).toBe("normal");
  });

  test("C-6 editor-quit through M-x still quits: the signal crosses the accept", async () => {
    const ed = await createStartedEditor("");
    await expect((async () => {
      await ed.handleKey(" ");
      await ed.handleKey(";");
      for (const ch of "editor-quit") await ed.handleKey(ch);
      await ed.handleKey("Enter");
    })()).rejects.toThrow("EDITOR_QUIT_SIGNAL");
  });
});

/** The real path (the order: a measure names the key that arrived). */
describe("#839-p2 C-7 — the real path: the prompts in the terminal client, a pseudo-terminal of 80 by 24", () => {
  const lines = (f: ScreenFrame): string[] => f.text.split("\n").map((l) => l.replace(/^ *\d+ *│/, "").trimEnd());
  const shows = (f: ScreenFrame, word: string): boolean => lines(f).some((l) => l.includes(word));
  const promptRow = (f: ScreenFrame): string => lines(f).find((l) => l.startsWith("Name:")) ?? "";
  let server: TmaxServer | undefined;
  let sockPath: string;
  let isoHome: string;
  let previousHome: string | undefined;
  let previousAutosave: string | undefined;
  let client: PtyTuiClient | undefined;

  beforeEach(async () => {
    isoHome = mkdtempSync(join(tmpdir(), "i839p2-home-"));
    previousHome = process.env.HOME;
    previousAutosave = process.env.TMAX_WORKSPACE_AUTOSAVE_MS;
    process.env.HOME = isoHome;
    process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "2147483647";
    server = new TmaxServer(testSocketPath("interactive-spec-839-real"), true);
    await server.start();
    sockPath = (server as unknown as { socketPath: string }).socketPath;
  });

  afterEach(async () => {
    await client?.stop();
    client = undefined;
    if (server) { await (server as unknown as { shutdown: () => Promise<void> }).shutdown?.(); server = undefined; }
    restoreClientEnv(previousHome, previousAutosave);
    rmSync(isoHome, { recursive: true, force: true });
  });

  test("C-7 THE REAL PATH: M-x the string command, the prompt on the screen, the answer typed, Enter, the command ran with the value", async () => {
    const ed = (server as unknown as { editor: Editor }).editor;
    defineCommands(ed);
    // the cursor at the origin: the helper `takeKeys` presses `l` and reads L1 C2, and at a bare
    // start the cursor stands under the *scratch* message (line 2)
    executeTlisp(ed, '(progn (cursor-move 0 0) (message "") nil)');
    client = startTuiInPty(sockPath, isoHome, 80, 24);
    await client.waitForFrame(() => true, "the first frame of the client", client.mark());
    await client.takeKeys();
    const c = client;
    const press = async (keys: string, what: string, accepts: (f: ScreenFrame) => boolean): Promise<ScreenFrame> => {
      const mark = c.mark();
      c.write(keys);
      return c.waitForFrame(accepts, what, mark, 20_000);
    };
    await press(" ;", "the prompt of M-x", (f) => shows(f, "M-x"));
    await press("mxi-839-string", "the name typed", (f) => shows(f, "mxi-839-string"));
    const prompted = await press("\r", "the prompt of the spec", (f) => promptRow(f).startsWith("Name:"));
    expect(promptRow(prompted).startsWith("Name: ")).toBe(true); // the row carries the verdict of the completion beside the prompt
    await press("real-answer\r", "the command ran", (f) => !promptRow(f));
    expect(logOf(ed)).toEqual(["string", "real-answer"]);
    expect(ev(ed, "(editor-mode)")).toBe("normal");
  }, 120_000);
});
