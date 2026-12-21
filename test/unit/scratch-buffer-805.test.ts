import { describe, test, expect, afterEach } from "bun:test";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restoreClientEnv, startTuiInPty } from "../helpers/tui-client-pty.ts";
import { testSocketPath } from "../fixtures/server-test-helpers.ts";
import { TmaxServer } from "../../src/server/server.ts";
import { RemoteEditor } from "../../src/editor/remote-editor.ts";

/**
 * #805 — the scratch buffer follows the Emacs model: a T-Lisp interaction mode (C-j prints the value
 * into the buffer), the initial message, a command that opens it. The real path of the CLIENT: the
 * terminal client in a pseudo-terminal, on a daemon of this process and a private socket (never the
 * default socket of the machine); the keys are written to the terminal of the client; no binding is
 * made by hand; the screen is read cell by cell. The model: test/unit/terminal-view-tui-681.test.ts.
 *
 * Criteria of SPEC-805: C-1 (the command), C-2 (the mode), C-3 (the message, no splash), C-4 (the
 * mode keys), C-5 (C-j), C-6 (eval-defun), C-7 (the SPC e family), C-8 (not saved at exit).
 */

const MESSAGE =
  ";; This buffer is for text that is not saved, and for T-Lisp evaluation.\n" +
  ";; To create a file, visit it with :e FILE and enter text in its buffer.\n";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** The shared harness: a private HOME made BEFORE the editor, a daemon of the test's own process. */
async function makeEditor(label: string, autosaveMs = "2147483647") {
  const home = mkdtempSync(join(tmpdir(), `s805-${label}-home-`));
  const vault = mkdtempSync(join(tmpdir(), `s805-${label}-vault-`));
  const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS };
  const previousCwd = process.cwd();
  process.env.HOME = home;
  process.env.TMAX_WORKSPACE_AUTOSAVE_MS = autosaveMs;
  process.chdir(vault);
  const server = new TmaxServer(testSocketPath(`scratch-buffer-805-${label}`), true);
  await server.start();
  const sockPath = (server as unknown as { socketPath: string }).socketPath;
  const observer = new RemoteEditor(sockPath);
  await observer.start();
  const evalIn = async (code: string): Promise<unknown> =>
    (observer as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });
  const cleanup = async (): Promise<void> => {
    try {
      await (server as unknown as { shutdown?: () => Promise<void> } | undefined)?.shutdown?.();
    } finally {
      process.chdir(previousCwd);
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      rmSync(home, { recursive: true, force: true });
      rmSync(vault, { recursive: true, force: true });
    }
  };
  return { home, server, sockPath, evalIn, cleanup };
}

/** The client of a test took its keys, read from the place the cursor stands at a bare start (#805, Q-6): on
 * the EMPTY line under the message. The helper of the PTY proves it with `l` and `L1 C2`; `l` moves nothing on
 * an empty line, so `k` goes up one line and `j` comes back. The client attaches its key listener AFTER its
 * first frame: a key written in the milliseconds between is dropped (#422, #431). */
async function tookKeysFromUnderTheMessage(tui: ReturnType<typeof startTuiInPty>): Promise<void> {
  let taken = false;
  for (let attempt = 0; attempt < 20 && !taken; attempt++) {
    const mark = tui.mark();
    tui.write("k");
    taken = await tui.waitForFrame((f) => f.text.includes("L2 C1"), "the cursor one line up", mark, 1_500).then(() => true, () => false);
  }
  if (!taken) throw new Error("the client of the test never took a key");
  const mark = tui.mark();
  tui.write("j");
  await tui.waitForFrame((f) => f.text.includes("L3 C1"), "the cursor back under the message", mark, 10_000);
}

/** ONE printer for every key TYPED to the client (C-10; round 4, F-20). A line by key: the name of the key as the
 * keymaps spell it; how its bytes were WRITTEN — apart (25 ms between two, as a hand types a sequence) or in one
 * write (a Meta key: a terminal delivers ESC and its key in one read; written apart they arrive as Escape, then
 * the key, and ESC and q in one read arrive as M-q: both measured, #805); the bytes in hex; the buffer and the
 * major mode they were typed in; the BINDING OF THAT NAME read from the live editor before anything is written
 * (what would run if a key of that name arrived — the name the editor gives to what arrived is not read here);
 * the status line after; and the effect read back. No fixed sleep after the keys: the row waits for a frame the
 * client drew after them (under the load of a suite the frame of the last key came later than 800 ms once). */
async function typedKey(tui: ReturnType<typeof startTuiInPty>, ev: (code: string) => Promise<unknown>, key: string, bytes: string, effect: () => Promise<unknown>): Promise<unknown> {
  // a label may carry a note (after ": " or in parentheses): the NAME of the key is what stands before it
  const cut = key.search(/: | \(/);
  const name = cut < 0 ? key : key.slice(0, cut);
  const note = cut < 0 ? undefined : key.slice(cut + 2).replace(/^\(|\)$/g, "");
  const oneWrite = name.startsWith("M-");
  // a sequence under a prefix lives in the keymap of the state; a single key may live in the binding of the mode
  const binding = String(await ev(`(let ((own (keymap-ref-own normal-keymap ${JSON.stringify(name)})) (found (key-binding ${JSON.stringify(name)} "normal"))) (cond ((stringp own) own) (found (car found)) (t "bound to nothing")))`));
  const inBuffer = String(await ev('(concat (buffer-current) "/" (major-mode-get))'));
  const mark = tui.mark(); // before anything is written: the frame that proves the key was taken comes after it
  if (oneWrite) { tui.write(bytes); await sleep(25); }
  else for (const ch of bytes) { tui.write(ch); await sleep(25); }
  await tui.waitForFrame(() => true, "a frame drawn after the key", mark, 10_000);
  await sleep(300);
  const status = String(await ev("(editor-status)"));
  const result = await effect();
  console.log(`KEY805 key=${name}${note === undefined ? "" : ` — ${note}`} written=${oneWrite ? "in one write" : `apart, 25 ms between two (${bytes.length} keys)`} bytes=${Buffer.from(bytes, "utf8").toString("hex")} typed-in=${inBuffer} binding-of-the-name=${binding} status=${JSON.stringify(status)} effect=${JSON.stringify(result)}`);
  return result;
}

describe("#805 — the scratch buffer follows the Emacs model", () => {
  let harness: Awaited<ReturnType<typeof makeEditor>> | undefined;

  afterEach(async () => {
    if (harness) { const h = harness; harness = undefined; await h.cleanup(); }
  });

  test("C-1/C-2/C-3 the command: it opens *scratch*, makes it when gone, puts the message in an empty one, and sets the mode only when fresh; the message leaves no modified mark", { timeout: 120_000 }, async () => {
    harness = await makeEditor("cmd");
    const ev = harness.evalIn;

    // C-3: at a bare start the empty *scratch* holds the message, editable, not read-only
    expect(String(await ev("(buffer-current)"))).toBe("*scratch*");
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE);
    expect(String(await ev('(buffer-read-only-p "*scratch*")'))).not.toBe("true");
    // the message of the editor is no edit of the person: the buffer is not modified
    expect(String(await ev("(buffer-modified-p)"))).toBe("false");

    // C-2: the mode of a fresh *scratch* is the interaction mode
    expect(String(await ev("(major-mode-get)"))).toBe("lisp-interaction");

    // C-1: the command exists as an interactive command and opens the buffer
    expect(String(await ev('(member "scratch-buffer" (mapcar (lambda (d) (hashmap-get d "name")) (filter (lambda (d) (hashmap-get d "interactive")) (callable-command-details t))))'))).not.toBe("nil");
    await ev('(progn (buffer-create "other-805") (buffer-switch "other-805") nil)');
    expect(String(await ev("(scratch-buffer) (buffer-current)"))).toBe("*scratch*");

    // C-1: an existing buffer with the person's text keeps its text and its mode
    await ev('(progn (buffer-kill "*scratch*") nil)'); // gone
    expect(String(await ev("(scratch-buffer) (buffer-current)"))).toBe("*scratch*");
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE); // the message goes in when the buffer is made
    expect(String(await ev("(buffer-modified-p)"))).toBe("false");
    // an *scratch* that exists and is EMPTY (a restore, a new workspace, the fallback of a kill) takes the
    // message when the command opens it
    await ev('(progn (buffer-kill "*scratch*") (buffer-create "*scratch*") (buffer-switch "other-805") nil)');
    expect(String(await ev("(scratch-buffer) (buffer-text)"))).toBe(MESSAGE);
    expect(String(await ev("(buffer-modified-p)"))).toBe("false");

    await ev('(progn (buffer-kill "*scratch*") (buffer-create "*scratch*") (buffer-switch "*scratch*") (buffer-insert-at-position 0 0 "text of the person") (major-mode-set "fundamental") nil)');
    expect(String(await ev("(scratch-buffer) (major-mode-get)"))).toBe("fundamental"); // C-2: no mode change on text
    expect(String(await ev("(buffer-text)"))).toBe("text of the person"); // C-1: no message insert
  });

  test("Q-6 (the decision of the user of 2026-12-22: Under the message): at a bare start the cursor stands on the empty line UNDER the message, as Emacs does; a form typed at once lands there, and C-j prints its value under it", { timeout: 180_000 }, async () => {
    harness = await makeEditor("under");
    const ev = harness.evalIn;
    // the place of the cursor: the empty line under the two lines of the message
    expect(String(await ev("(buffer-line-count)"))).toBe("3");
    expect(String(await ev("(list (cursor-line) (cursor-column))"))).toBe("2,0");
    // the same place after the command opened a buffer that was gone, and after the adopter ran again
    await ev('(progn (buffer-create "other-805") (buffer-switch "other-805") (buffer-kill "*scratch*") nil)');
    await ev("(scratch-buffer)");
    expect(String(await ev("(list (cursor-line) (cursor-column))"))).toBe("2,0");
    await ev('(progn (buffer-kill "other-805") (switch-to-buffer "*scratch*") (cursor-move 2 0) nil)');

    // in the real client: a form typed at once lands on the empty line under the message
    const tui = startTuiInPty(harness.sockPath, harness.home, 100, 30);
    const type = async (text: string): Promise<void> => {
      const from = tui.mark();
      for (const ch of text) { tui.write(ch); await sleep(25); }
      await tui.waitForFrame(() => true, "a frame drawn after the keys typed", from, 10_000);
      await sleep(300);
    };
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("L3 C1"), "the cursor under the message on the screen", tui.mark(), 40_000);
    await tookKeysFromUnderTheMessage(tui);
    await type("i(+ 1 2)\x1b");
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE + "(+ 1 2)"); // the form took the place of the empty line
    // and C-j, the cursor after the form, prints its value under it
    await ev("(cursor-move 2 7)");
    const mark = tui.mark();
    await typedKey(tui, ev, "C-j", "\n", () => ev("(buffer-text)"));
    await tui.waitForFrame((f) => f.text.includes("L5 C1"), "the cursor on the empty line under the value printed, on the screen", mark, 20_000);
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE + "(+ 1 2)\n3\n");
    // a buffer that holds the message is fresh: the command keeps its text and does not set the place of its cursor again
    await ev("(cursor-move 0 0)");
    await ev("(scratch-buffer)");
    expect(String(await ev("(list (cursor-line) (cursor-column))"))).toBe("0,0");
  });

  test("C-3/C-5/C-6/C-7 the keys in the real client: the message is never cleared, C-j prints into the buffer, SPC e f/j/E/z work, SPC e e/b work by key", { timeout: 180_000 }, async () => {
    harness = await makeEditor("keys");
    const ev = harness.evalIn;
    expect(String(await ev("(buffer-current)"))).toBe("*scratch*");
    const tui = startTuiInPty(harness.sockPath, harness.home, 100, 30);
    const type = async (text: string): Promise<void> => {
      const from = tui.mark();
      for (const ch of text) { tui.write(ch); await sleep(25); }
      await tui.waitForFrame(() => true, "a frame drawn after the keys typed", from, 10_000);
      await sleep(300);
    };
    const typed = (key: string, bytes: string, effect: () => Promise<unknown>): Promise<unknown> => typedKey(tui, ev, key, bytes, effect);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("T-Lisp evaluation"), "the message on the screen", tui.mark(), 40_000);
    await tookKeysFromUnderTheMessage(tui);

    // C-3: a key does NOT clear the message (it is editable text)
    await typed("Escape", "iX\x1b", () => ev("(buffer-text)"));
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE + "X"); // typed on the empty line under the message (Q-6)
    const text = (): Promise<unknown> => ev("(buffer-text)");
    const erase = (put: string, column: number): Promise<unknown> =>
      ev(`(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (buffer-insert-at-position 0 0 ${JSON.stringify(put)}) (cursor-move 0 ${column}) nil)`);

    // C-5: C-j evaluates the form before the point and prints the value INTO the buffer
    await erase("(+ 1 2)", 7);
    await typed("C-j", "\n", text);
    expect(String(await ev("(buffer-text)"))).toBe("(+ 1 2)\n3\n");

    // C-5: an error does not print into the buffer; it is said in *Messages* (and the status line)
    const messagesOf = '(progn (buffer-switch "*Messages*") (prog1 (buffer-text) (buffer-switch "*scratch*")))';
    await erase("(no-such-fn-805)", 16);
    const before = String(await ev("(buffer-text)"));
    const said = String(await typed("C-j", "\n", () => ev(messagesOf)));
    expect(String(await ev("(buffer-text)"))).toBe(before);
    expect(said).toContain("Undefined symbol");
    // the STATUS LINE on a form that fails (measured: logs/measure-status-of-errors.log): the line that the manual quotes
    await erase("(no-such-fn-805)", 16);
    expect(String(await typed("C-j: a form that fails; the status line", "\n", () => ev("(editor-status)")))).toBe("eval-print-last-sexp: Undefined symbol: no-such-fn-805");

    // C-5: no form before the point
    await ev('(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (cursor-move 0 0) nil)');
    expect(String(await typed("C-j", "\n", () => ev(messagesOf)))).toContain("no sexp before point");

    // C-6: SPC e f evaluates the defun at the point; with no form at the point the status line names the fault
    await ev('(progn (buffer-insert-at-position 0 0 "(defun eighty-805 () 42)\\n") (cursor-move 0 5) nil)');
    await typed("SPC e f", " ef", () => ev("(editor-status)"));
    expect(String(await ev("(eighty-805)"))).toBe("42");
    await erase(";; a comment holds no form", 8);
    expect(String(await typed("SPC e f", " ef", () => ev("(editor-status)")))).toBe("eval-defun: no-top-level-form-at-point");
    // C-6: the form is evaluated under the FILE of the buffer as its source name: an error the evaluator located says its place
    const file = join(harness.home, "source-805.tlisp"); // named, not made: the source name is a name
    await ev(`(progn (set-buffer-filename ${JSON.stringify(file)}) (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (buffer-insert-at-position 0 0 "(no-such-fn-805-d)") (cursor-move 0 1) nil)`);
    expect(String(await typed("SPC e f: a form that fails under the file of the buffer; the status line", " ef", () => ev("(editor-status)")))).toBe(`eval-defun: Undefined symbol: no-such-fn-805-d at ${file}:1:2`); // the place of the SYMBOL: after its paren

    // C-7: SPC e e works by key (#343/#611): the value of the form before the point
    await erase("(+ 1 2)", 7);
    expect(String(await typed("SPC e e", " ee", () => ev("(editor-status)")))).toBe("=> 3");

    // C-7: SPC e b evaluates the whole buffer
    await erase("(defun eb-805 () 7)", 1);
    await typed("SPC e b", " eb", () => ev("(editor-status)"));
    expect(String(await ev("(eb-805)"))).toBe("7");
    // and on a buffer with a form that fails: the status line names the buffer and the error (the line the manual quotes)
    await erase("(defun eb-bad-805 () 7)\n(no-such-fn-805-b)", 1);
    expect(String(await typed("SPC e b: a buffer with a form that fails; the status line", " eb", () => ev("(editor-status)")))).toBe("eval-buffer (*scratch*): Undefined symbol: no-such-fn-805-b");

    // C-7: SPC e j prints into the buffer, in any buffer
    await erase("(* 6 7)", 7);
    await typed("SPC e j", " ej", text);
    expect(String(await ev("(buffer-text)"))).toBe("(* 6 7)\n42\n");

    // C-7: SPC e E is eval-expression (the minibuffer opens); Escape closes it
    {
      const mark = tui.mark();
      await typed("SPC e E", " eE", () => ev("(editor-mode)"));
      await tui.waitForFrame((f) => f.text.includes("Eval:"), "the minibuffer of eval-expression on the screen", mark, 10_000);
    }
    await typed("Escape", "\x1b", () => ev("(editor-mode)"));

    // C-7: M-: keeps working (the minibuffer opens); Escape closes it
    {
      const mark = tui.mark();
      await typed("M-:", "\x1b:", () => ev("(editor-mode)"));
      await tui.waitForFrame((f) => f.text.includes("Eval:"), "the minibuffer of M-: on the screen", mark, 10_000);
    }
    await typed("Escape", "\x1b", () => ev("(editor-mode)"));

    // C-7: SPC e z goes to the REPL; q comes back
    expect(String(await typed("SPC e z", " ez", () => ev("(buffer-current)")))).toBe("*tlisp-repl*");
    await typed("q", "\x1bq", () => ev("(buffer-current)"));
    expect(String(await ev("(buffer-current)"))).toBe("*scratch*");

    // C-5/C-6 in another major mode: C-j and C-M-x are keys of the interaction mode ALONE. Here C-j is the
    // newline of the state (the byte opens a line in the insert mode; in the normal state it is bound to nothing)
    await ev('(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (cursor-move 0 0) (major-mode-set "fundamental") nil)');
    await typed("C-j", "\n", text);
    expect([String(await ev("(buffer-text)")), String(await ev("(editor-status)"))]).toEqual(["", "Unbound key: Enter"]);
    await ev('(progn (major-mode-set "lisp-interaction") nil)');
  });

  test("C-1/C-7 in the real client: SPC b s opens *scratch* and makes it when it is gone; SPC e alone runs nothing; C-c ' still edits a block", { timeout: 180_000 }, async () => {
    harness = await makeEditor("open");
    const ev = harness.evalIn;
    // the editor is started on another buffer (the way of #681: a buffer made by the socket before the client)
    await ev('(progn (buffer-create "note") (switch-to-buffer "note") (buffer-insert-at-position 0 0 "hello world\\nsecond line\\n") (cursor-move 0 0) nil)');
    expect(String(await ev("(buffer-current)"))).toBe("note");
    const tui = startTuiInPty(harness.sockPath, harness.home, 100, 30);
    const type = async (text: string): Promise<void> => {
      const from = tui.mark();
      for (const ch of text) { tui.write(ch); await sleep(25); }
      await tui.waitForFrame(() => true, "a frame drawn after the keys typed", from, 10_000);
      await sleep(300);
    };
    const typed = (key: string, bytes: string, effect: () => Promise<unknown>): Promise<unknown> => typedKey(tui, ev, key, bytes, effect);
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("second line"), "the buffer on the screen", tui.mark(), 40_000);
    await tui.takeKeys();
    const place = (): Promise<unknown> => ev('(concat (buffer-current) "/" (major-mode-get))');

    // SPC e alone: the prefix of the evaluation family; nothing runs and the editor waits for the next key
    expect(String(await typed("SPC e (the prefix alone)", " e", () => ev("(editor-status)")))).toBe("");
    await typed("Escape (leaves the prefix)", "\x1b", () => ev("(buffer-current)"));

    // SPC b s opens the scratch, which exists with its message
    expect(String(await typed("SPC b s", " bs", place))).toBe("*scratch*/lisp-interaction");
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE);
    // back on the note, the buffer killed: SPC b s makes it again, with the message and the mode
    await ev('(progn (switch-to-buffer "note") (buffer-kill "*scratch*") nil)');
    expect(String(await ev('(member "*scratch*" (buffer-list))'))).toBe("null");
    expect(String(await typed("SPC b s (the buffer is gone)", " bs", place))).toBe("*scratch*/lisp-interaction");
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE);
    expect(String(await ev('(buffer-read-only-p "*scratch*")'))).toBe("false");

    // C-c ' still edits a block of a fence (the binding markdown-edit-src keeps)
    const fence = "```js\nconsole.log(1);\n```\n";
    await ev(`(progn (buffer-create "note-805.md") (switch-to-buffer "note-805.md") (buffer-insert-at-position 0 0 ${JSON.stringify(fence)}) (major-mode-set "markdown") (cursor-move 1 0) nil)`);
    expect(String(await typed("C-c ' (edits the block)", "\x03'", place))).toBe("*Src-Edit:js*/typescript");
  });

  test("C-4/C-6/C-7 the bindings read from the live editor: the mode keys, the SPC e family, C-c ' kept, SPC e freed", { timeout: 120_000 }, async () => {
    harness = await makeEditor("bindings");
    const ev = harness.evalIn;

    // C-4: the keys of the interaction mode (key-binding answers (command source state))
    expect(String(await ev('(car (key-binding "C-j" "normal"))'))).toBe("(eval-print-last-sexp)");
    expect(String(await ev('(car (key-binding "C-M-x" "normal"))'))).toBe("(eval-defun)");
    // the measure that decides what the manual says of C-M-x (Q-5): no press of one key is named C-M-x in
    // this editor (the terminal sends ESC and a key, or one byte: what arrives is C-x, M-x or nothing with a
    // name — the record, M-3), so the key is bound in the mode and the key that reaches the command is SPC e f
    expect([String(await ev('(key-press-name-p "C-M-x")')), String(await ev('(key-press-name-p "C-j")')), String(await ev('(key-press-name-p "SPC e f")'))]).toEqual(["false", "true", "false"]);
    expect(String(await ev('(car (key-binding "SPC e f" "normal"))'))).toBe("(eval-defun)");

    // C-7: the SPC e family, all six, and SPC e itself is no longer a command
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC e e")'))).toBe("(eval-last-sexp)");
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC e b")'))).toBe("(eval-buffer)");
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC e f")'))).toBe("(eval-defun)");
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC e j")'))).toBe("(eval-print-last-sexp)");
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC e E")'))).toBe("(eval-expression)");
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC e z")'))).toBe("(tlisp-repl)");
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC e")'))).toBe("null"); // no command on SPC e any more
    expect(String(await ev('(keymap-prefix-own-p normal-keymap "SPC e")'))).toBe("true");

    // C-7: M-: keeps working; markdown-edit-src keeps C-c '
    expect(String(await ev('(keymap-ref-own normal-keymap "M-:")'))).toBe("(eval-expression)");
    expect(String(await ev("(keymap-ref-own normal-keymap \"C-c '\")"))).toBe("(markdown-edit-src)");

    // the key of the command: SPC b s
    expect(String(await ev('(keymap-ref-own normal-keymap "SPC b s")'))).toBe("(scratch-buffer)");
  });

  test("C-11 the name of the command steals no input at the prompt of describe-function: defun is offered as defun, beside eval-defun; with no input the table is the list of the callables", { timeout: 120_000 }, async () => {
    harness = await makeEditor("prompt");
    const ev = harness.evalIn;
    // measured at the landing (2026-12-22 at 01:45, a real client): the input defun had ONE candidate, eval-defun,
    // and Enter opened its page; on main the input had none and was taken as typed (Special form: defun)
    // the table answers its rows whole and the completion narrows them: read the rows in the editor itself
    const TABLE = "editor/commands/describe/describe-function-table";
    // the values of the rows of the table for an input
    const names = (input: string): string => `(mapcar (lambda (row) (hashmap-get row "value")) (${TABLE} ${JSON.stringify(input)} ""))`;
    const WHOLE = names("");
    expect(String(await ev(`(car ${names("defun")})`))).toBe("defun"); // defun is the FIRST row
    expect(String(await ev(`(equal (cdr ${names("defun")}) ${WHOLE})`))).toBe("true"); // the rest is the callables as they were
    expect(String(await ev(`(and (member "eval-defun" ${WHOLE}) t)`))).toBe("true"); // the command is a candidate too, after the form
    expect(String(await ev(`(equal ${names("eval-def")} ${WHOLE})`))).toBe("true"); // a part of a name names no form
    expect(String(await ev(`(equal (length ${WHOLE}) (length (callable-command-details)))`))).toBe("true"); // with no input: the callables
  });

  test("C-8 the text of *scratch* is not saved at exit; the restore still leaves a *scratch*", { timeout: 120_000 }, async () => {
    // its own harness: the SAME private home serves both servers, so the second start RESTORES
    // the workspace the first one saved
    const home = mkdtempSync(join(tmpdir(), "s805-restore-home-"));
    const vault = mkdtempSync(join(tmpdir(), "s805-restore-vault-"));
    const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS };
    const previousCwd = process.cwd();
    const cleanup = async (): Promise<void> => {
      process.chdir(previousCwd);
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      rmSync(home, { recursive: true, force: true });
      rmSync(vault, { recursive: true, force: true });
    };
    try {
      process.env.HOME = home;
      process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "250";
      process.chdir(vault);
      const first = new TmaxServer(testSocketPath("scratch-buffer-805-save"), true);
      await first.start();
      const sock1 = (first as unknown as { socketPath: string }).socketPath;
      const obs1 = new RemoteEditor(sock1);
      await obs1.start();
      const ev1 = async (code: string): Promise<unknown> =>
        (obs1 as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });

      expect(String(await ev1("(buffer-current)"))).toBe("*scratch*");
      await ev1('(progn (buffer-insert-at-position 0 0 "scratch text of mine") nil)');
      await sleep(1_500); // the autosave of the workspace runs

      // the written workspace carries no *scratch* buffer row
      const wsDir = join(home, ".config/tmax/workspaces");
      const files = existsSync(wsDir) ? Array.from(new Bun.Glob("*.json").scanSync({ cwd: wsDir })) : [];
      expect(files.length).toBeGreaterThan(0);
      const data = JSON.parse(readFileSync(join(wsDir, files[0]!), "utf8")) as { buffers: { name: string }[] };
      expect(data.buffers.map((b) => b.name)).not.toContain("*scratch*");

      await (first as unknown as { shutdown?: () => Promise<void> })?.shutdown?.();

      // the restore on the same home: the editor comes back with a *scratch* (the core invariant),
      // and the message with it (the buffer comes back empty; the adopt seeds it)
      const second = new TmaxServer(testSocketPath("scratch-buffer-805-restore"), true);
      await second.start();
      const sock2 = (second as unknown as { socketPath: string }).socketPath;
      const obs2 = new RemoteEditor(sock2);
      await obs2.start();
      const ev2 = async (code: string): Promise<unknown> =>
        (obs2 as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });

      expect(String(await ev2('(member "*scratch*" (buffer-list))'))).not.toBe("null");
      expect(String(await ev2("(buffer-current)"))).toBe("*scratch*");
      expect(String(await ev2("(buffer-text)"))).toBe(MESSAGE);
      expect(String(await ev2("(major-mode-get)"))).toBe("lisp-interaction");
      await (second as unknown as { shutdown?: () => Promise<void> })?.shutdown?.();
    } finally {
      await cleanup();
    }
  });

  test("C-8 a *scratch* that gained a file by :w PATH is a file buffer: it is written with the workspace, its unsaved edits come back after a restart, and save-some-buffers offers it", { timeout: 120_000 }, async () => {
    const home = mkdtempSync(join(tmpdir(), "s805-file-home-"));
    const vault = mkdtempSync(join(tmpdir(), "s805-file-vault-"));
    const envBefore = { HOME: process.env.HOME, autosave: process.env.TMAX_WORKSPACE_AUTOSAVE_MS };
    const previousCwd = process.cwd();
    const cleanup = async (): Promise<void> => {
      process.chdir(previousCwd);
      restoreClientEnv(envBefore.HOME, envBefore.autosave);
      rmSync(home, { recursive: true, force: true });
      rmSync(vault, { recursive: true, force: true });
    };
    try {
      process.env.HOME = home;
      process.env.TMAX_WORKSPACE_AUTOSAVE_MS = "250";
      process.chdir(vault);
      const first = new TmaxServer(testSocketPath("scratch-buffer-805-file"), true);
      await first.start();
      const sock1 = (first as unknown as { socketPath: string }).socketPath;
      const obs1 = new RemoteEditor(sock1);
      await obs1.start();
      const ev1 = async (code: string): Promise<unknown> =>
        (obs1 as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });

      // :w PATH in *scratch*: the buffer keeps its name and gains the file
      const file = join(vault, "kept-805.txt");
      expect(String(await ev1(`(progn (buffer-insert-at-position 0 0 "saved once") (save-buffer ${JSON.stringify(file)}) (buffer-filename))`))).toBe(file);
      expect(String(await ev1("(buffer-current)"))).toBe("*scratch*");
      // an edit after the save: the buffer is modified
      await ev1('(progn (buffer-insert-at-position 0 0 "UNSAVED EDIT ") nil)');
      expect(String(await ev1("(buffer-modified-p)"))).toBe("true");
      // save-some-buffers offers it: a buffer with a file is a candidate whatever its name
      expect(String(await ev1('(mapcar (lambda (d) (hashmap-get d "name")) (editor/commands/save/save-some-build-queue))'))).toContain("*scratch*");
      await sleep(1_500); // the autosave of the workspace runs

      // the written workspace carries the row of *scratch*, with the unsaved edit
      const wsDir = join(home, ".config/tmax/workspaces");
      const files = existsSync(wsDir) ? Array.from(new Bun.Glob("*.json").scanSync({ cwd: wsDir })) : [];
      expect(files.length).toBeGreaterThan(0);
      const data = JSON.parse(readFileSync(join(wsDir, files[0]!), "utf8")) as { buffers: { name: string; content: string; filename?: string }[] };
      const row = data.buffers.find((b) => b.name === "*scratch*");
      expect([row?.filename, row?.content]).toEqual([file, "UNSAVED EDIT saved once" + MESSAGE]);

      await (first as unknown as { shutdown?: () => Promise<void> })?.shutdown?.();

      // after a restart on the same home the edit is back
      const second = new TmaxServer(testSocketPath("scratch-buffer-805-file-restore"), true);
      await second.start();
      const sock2 = (second as unknown as { socketPath: string }).socketPath;
      const obs2 = new RemoteEditor(sock2);
      await obs2.start();
      const ev2 = async (code: string): Promise<unknown> =>
        (obs2 as unknown as { sendRequest: (m: string, p: Record<string, unknown>) => Promise<unknown> }).sendRequest("eval", { code });
      expect([String(await ev2('(progn (switch-to-buffer "*scratch*") (buffer-current))')), String(await ev2("(buffer-text)")), String(await ev2("(buffer-filename)"))]).toEqual(["*scratch*", "UNSAVED EDIT saved once" + MESSAGE, file]);
      await (second as unknown as { shutdown?: () => Promise<void> })?.shutdown?.();
    } finally {
      await cleanup();
    }
  });
});
