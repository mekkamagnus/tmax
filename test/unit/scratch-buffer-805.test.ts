import { describe, test, expect, afterEach, beforeEach } from "bun:test";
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

describe("#805 — the scratch buffer follows the Emacs model", () => {
  let harness: Awaited<ReturnType<typeof makeEditor>> | undefined;

  afterEach(async () => {
    if (harness) { const h = harness; harness = undefined; await h.cleanup(); }
  });

  test("C-1/C-2/C-3 the command: it opens *scratch*, makes it when gone, seeds the message only then, and sets the mode only when fresh", { timeout: 120_000 }, async () => {
    harness = await makeEditor("cmd");
    const ev = harness.evalIn;

    // C-3: at a bare start the empty *scratch* holds the message, editable, not read-only
    expect(String(await ev("(buffer-current)"))).toBe("*scratch*");
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE);
    expect(String(await ev('(buffer-read-only-p "*scratch*")'))).not.toBe("true");

    // C-2: the mode of a fresh *scratch* is the interaction mode
    expect(String(await ev("(major-mode-get)"))).toBe("lisp-interaction");

    // C-1: the command exists as an interactive command and opens the buffer
    expect(String(await ev('(member "scratch-buffer" (mapcar (lambda (d) (hashmap-get d "name")) (filter (lambda (d) (hashmap-get d "interactive")) (callable-command-details t))))'))).not.toBe("nil");
    await ev('(progn (buffer-create "other-805") (buffer-switch "other-805") nil)');
    expect(String(await ev("(scratch-buffer) (buffer-current)"))).toBe("*scratch*");

    // C-1: an existing buffer with the person's text keeps its text and its mode
    await ev('(progn (buffer-kill "*scratch*") nil)'); // gone
    expect(String(await ev("(scratch-buffer) (buffer-current)"))).toBe("*scratch*");
    expect(String(await ev("(buffer-text)"))).toBe(MESSAGE); // the message only on creation

    await ev('(progn (buffer-kill "*scratch*") (buffer-create "*scratch*") (buffer-switch "*scratch*") (buffer-insert-at-position 0 0 "text of the person") (major-mode-set "fundamental") nil)');
    expect(String(await ev("(scratch-buffer) (major-mode-get)"))).toBe("fundamental"); // C-2: no mode change on text
    expect(String(await ev("(buffer-text)"))).toBe("text of the person"); // C-1: no message insert
  });

  test("C-3/C-5/C-6/C-7 the keys in the real client: the message is never cleared, C-j prints into the buffer, SPC e f/j/E/z work, SPC e e/b work by key", { timeout: 180_000 }, async () => {
    harness = await makeEditor("keys");
    const ev = harness.evalIn;
    expect(String(await ev("(buffer-current)"))).toBe("*scratch*");
    const tui = startTuiInPty(harness.sockPath, harness.home, 100, 30);
    const type = async (text: string): Promise<void> => {
      for (const ch of text) { tui.write(ch); await sleep(25); }
    };
    let mark = tui.mark();
    await tui.waitForFrame((f) => f.text.includes("--NORMAL--") && f.text.includes("T-Lisp evaluation"), "the message on the screen", mark, 40_000);
    await tui.takeKeys();

    // C-3: a key does NOT clear the message (it is editable text)
    await type("iX\x1b");
    await sleep(400);
    expect(String(await ev("(buffer-text)"))).toBe("X" + MESSAGE);

    // C-5: C-j evaluates the form before the point and prints the value INTO the buffer
    await ev('(progn (buffer-set-read-only nil) (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (buffer-insert-at-position 0 0 "(+ 1 2)") (cursor-move 0 7) nil)');
    mark = tui.mark();
    tui.write("\n"); // the byte of C-j
    await sleep(800);
    expect(String(await ev("(buffer-text)"))).toBe("(+ 1 2)\n3\n");

    // C-5: an error does not print into the buffer; it is said in *Messages* (and the status line)
    await ev('(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (buffer-insert-at-position 0 0 "(no-such-fn-805)") (cursor-move 0 16) nil)');
    mark = tui.mark();
    tui.write("\n");
    await sleep(800);
    expect(String(await ev("(buffer-text)"))).toBe("(no-such-fn-805)");
    const messagesOf = '(progn (buffer-switch "*Messages*") (prog1 (buffer-text) (buffer-switch "*scratch*")))';
    expect(String(await ev(messagesOf))).toContain("Undefined symbol");

    // C-5: no form before the point
    await ev('(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (cursor-move 0 0) nil)');
    mark = tui.mark();
    tui.write("\n");
    await sleep(800);
    expect(String(await ev(messagesOf))).toContain("no sexp before point");

    // C-6: SPC e f evaluates the defun at the point
    await ev('(progn (buffer-insert-at-position 0 0 "(defun eighty-805 () 42)\\n") (cursor-move 0 5) nil)');
    await type(" ef");
    await sleep(800);
    expect(String(await ev("(eighty-805)"))).toBe("42");

    // C-7: SPC e e works by key (#343/#611): the value of the form before the point
    await ev('(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (buffer-insert-at-position 0 0 "(+ 1 2)") (cursor-move 0 7) nil)');
    await type(" ee");
    await sleep(800);
    expect(tui.frame().text).toContain("=> 3");

    // C-7: SPC e b evaluates the whole buffer
    await ev('(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (buffer-insert-at-position 0 0 "(defun eb-805 () 7)") (cursor-move 0 1) nil)');
    await type(" eb");
    await sleep(800);
    expect(String(await ev("(eb-805)"))).toBe("7");

    // C-7: SPC e j prints into the buffer from any buffer's key
    await ev('(progn (let ((lc (buffer-line-count))) (buffer-delete-range 0 0 (- lc 1) 99999)) (buffer-insert-at-position 0 0 "(* 6 7)") (cursor-move 0 7) nil)');
    await type(" ej");
    await sleep(800);
    expect(String(await ev("(buffer-text)"))).toBe("(* 6 7)\n42\n");

    // C-7: SPC e E is eval-expression (the minibuffer opens)
    await type(" eE");
    await sleep(800);
    expect(tui.frame().text).toContain("Eval:");
    tui.write("\x1b");
    await sleep(400);

    // C-7: M-: keeps working (the minibuffer opens)
    tui.write("\x1b:");
    await sleep(800);
    expect(tui.frame().text).toContain("Eval:");
    tui.write("\x1b");
    await sleep(400);

    // C-7: SPC e z goes to the REPL
    await type(" ez");
    await sleep(1_000);
    expect(tui.frame().text).toContain("TLISP>");
    await type("\x1bq");
    await sleep(600);
  });

  test("C-4/C-6/C-7 the bindings read from the live editor: the mode keys, the SPC e family, C-c ' kept, SPC e freed", { timeout: 120_000 }, async () => {
    harness = await makeEditor("bindings");
    const ev = harness.evalIn;

    // C-4: the keys of the interaction mode (key-binding answers (command source state))
    expect(String(await ev('(car (key-binding "C-j" "normal"))'))).toBe("(eval-print-last-sexp)");
    expect(String(await ev('(car (key-binding "C-M-x" "normal"))'))).toBe("(eval-defun)");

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

      expect(String(await ev2('(member "*scratch*" (buffer-list))'))).not.toBe("nil");
      expect(String(await ev2("(buffer-current)"))).toBe("*scratch*");
      expect(String(await ev2("(buffer-text)"))).toBe(MESSAGE);
      expect(String(await ev2("(major-mode-get)"))).toBe("lisp-interaction");
      await (second as unknown as { shutdown?: () => Promise<void> })?.shutdown?.();
    } finally {
      await cleanup();
    }
  });
});
