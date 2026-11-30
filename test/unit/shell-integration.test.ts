import { describe, test, expect } from "bun:test";
import { createStartedEditor } from "../helpers/editor-fixture.ts";
import { runInScope } from "../../src/tlisp/evaluation-scope.ts";
import type { Editor } from "../../src/editor/editor.ts";

describe("#164 shell integration — (shell) callable from interpreter", () => {
  test("(shell) creates a terminal and returns its ID", async () => {
    const editor = await createStartedEditor("");
    const result = editor.getInterpreter().execute("(shell)") as any;
    expect(result?._tag).toBe("Right");
    const id = result?.right?.value;
    expect(typeof id).toBe("string");
    expect(id).toMatch(/^term-/);
  });

  test("(shell-list) returns the terminal after creation", async () => {
    const editor = await createStartedEditor("");
    editor.getInterpreter().execute("(shell)");
    const result = editor.getInterpreter().execute("(shell-list)") as any;
    expect(result?._tag).toBe("Right");
    expect(result?.right?.type).toBe("list");
    expect(result?.right?.value?.length).toBe(1);
  });

  test("(shell-alive-p) returns true for running terminal", async () => {
    const editor = await createStartedEditor("");
    const shellResult = editor.getInterpreter().execute("(shell)") as any;
    const id = shellResult?.right?.value;
    const result = editor.getInterpreter().execute(`(shell-alive-p "${id}")`) as any;
    expect(result?._tag).toBe("Right");
    expect(result?.right?.value).toBe(true);
  });
});

// #201 (BUG-84): the shell-mode last mile — mode entry, state injection,
// key routing, and exit. Before the fix, (editor-set-mode "terminal") threw
// Invalid mode, state.terminalLines was never populated (blank screen), and
// terminal-handler's boundp-based id lookup always errored (keys never
// reached the PTY).
describe("#201 shell-mode end-to-end", () => {
  test("SPC ! entry path: editor-set-mode accepts terminal", async () => {
    const editor = await createStartedEditor("");
    const r = editor.getInterpreter().execute('(editor-set-mode "terminal")') as any;
    expect(r?._tag).toBe("Right");
    expect(editor.getState().mode).toBe("terminal");
  });

  test("shell-start injects the PTY screen into editor state; shell-exit clears it", async () => {
    const editor = await createStartedEditor("");
    editor.getInterpreter().execute("(shell-start)");
    // Give the spawned $SHELL a moment to paint its prompt.
    await new Promise((r) => setTimeout(r, 700));
    expect(editor.getState().mode).toBe("terminal");
    const state = editor.getEditorState() as unknown as {
      terminalLines?: string[]; terminalCursor?: { row: number; col: number };
    };
    expect(Array.isArray(state.terminalLines)).toBe(true);
    expect((state.terminalLines ?? []).length).toBeGreaterThan(0);
    // Deterministic content: drive the PTY (a test-env $SHELL may paint no
    // prompt at all) and watch it land on the virtual screen.
    const id = (editor.getInterpreter().execute("(shell-active-terminal-id)") as any)?.right?.value;
    editor.getInterpreter().execute(`(shell-send "${id}" "echo test-ok\r")`);
    await new Promise((r) => setTimeout(r, 1200));
    const joined = ((editor.getEditorState() as unknown as { terminalLines?: string[] })
      .terminalLines ?? []).join("\n");
    expect(joined).toContain("test-ok");
    expect(state.terminalCursor).toBeDefined();
    editor.getInterpreter().execute("(shell-exit)");
    expect(editor.getState().mode).toBe("normal");
    const after = editor.getEditorState() as unknown as { terminalLines?: string[] };
    expect(after.terminalLines).toBeUndefined();
  });

  test("the PTY is created at the LIVE terminal size, not a hardcoded 80x23 (#203)", async () => {
    const editor = await createStartedEditor("");
    // The size closure reads the ctx's TerminalIO — inject a distinct size so
    // a regression to any hardcoded/dead-field default fails the numbers.
    (editor as any).terminal.getSize = () => ({ width: 120, height: 44 });
    editor.getInterpreter().execute("(shell-start)");
    const id = (editor.getInterpreter().execute("(shell-active-terminal-id)") as any)?.right?.value;
    const rows = (editor.getInterpreter().execute(`(length (shell-get-lines "${id}"))`) as any)?.right?.value;
    expect(rows).toBe(43); // 44 minus the status line — NOT 23
    editor.getInterpreter().execute("(shell-exit)");
  });

  test("styled terminal lines reach the state injection (escapes present, #202)", async () => {
    // Interactive zsh's zle wedges on programmatically-typed $(...)/escape
    // input (echoes but never executes); plain sh is faithful. The PTY spawns
    // $SHELL, so point it at /bin/sh for this test only.
    const prevShell = process.env.SHELL;
    process.env.SHELL = "/bin/sh";
    try {
    const editor = await createStartedEditor("");
    editor.getInterpreter().execute("(shell-start)");
    const id = (editor.getInterpreter().execute("(shell-active-terminal-id)") as any)?.right?.value;
    // 31 = red: the escape must survive PTY → parser → cells → injection.
    // tput emits the ANSI codes SHELL-SIDE — no backslash escapes needed
    // (T-Lisp literals mangle backslash-033, and a RAW ESC byte sent into
    // an interactive zle line garbles the command).
    editor.getInterpreter().execute(`(shell-send "${id}" "echo X$(tput setaf 1)COLOR-PROBE-OK$(tput sgr0)Y
")`);
    await new Promise((r) => setTimeout(r, 1500));
    const lines = (editor.getEditorState() as unknown as { terminalLines?: string[] }).terminalLines ?? [];
    const joined = lines.join("\n");
    expect(joined).toContain("COLOR-PROBE-OK");
    expect(joined).toContain("\x1b[38;5;1m");
    editor.getInterpreter().execute("(shell-exit)");
    } finally {
      process.env.SHELL = prevShell;
    }
  });

  test("editor resize resizes the active PTY (screen rows follow, status line reserved)", async () => {
    const editor = await createStartedEditor("");
    editor.getInterpreter().execute("(shell-start)");
    const id = (editor.getInterpreter().execute("(shell-active-terminal-id)") as any)?.right?.value;
    const linesBefore = (editor.getInterpreter().execute(`(length (shell-get-lines "${id}"))`) as any)?.right?.value;
    editor.updateTerminalSize(100, 30);
    const linesAfter = (editor.getInterpreter().execute(`(length (shell-get-lines "${id}"))`) as any)?.right?.value;
    expect(linesAfter).toBe(29); // 30 rows minus the status line
    expect(linesAfter).not.toBe(linesBefore);
    editor.getInterpreter().execute("(shell-exit)");
  });

  test("the active-terminal getter resolves without boundp (key routing fix)", async () => {
    const editor = await createStartedEditor("");
    editor.getInterpreter().execute("(shell-start)");
    const r = editor.getInterpreter().execute("(shell-active-terminal-id)") as any;
    expect(r?._tag).toBe("Right");
    expect(typeof r?.right?.value).toBe("string");
    expect(String(r.right.value).startsWith("term-")).toBe(true);
    editor.getInterpreter().execute("(shell-exit)");
  });
});

// SPEC-365 (#365, part A): shell-show and shell-close, and the owner of a
// terminal at the level of the editor. @see docs/specs/SPEC-365-terminal-calls.md
describe("SPEC-365 — shell-show, shell-close, and the owner", () => {
  const value = (result: any): any => result?._tag === "Right" ? result.right.value : undefined;
  const text = (lines: string[] | undefined): string => (lines ?? []).map((l) => l.replace(/\x1b\[[0-9;]*m/g, "")).join("\n");

  /** The text of the terminal the editor shows now. */
  const shownText = (editor: Awaited<ReturnType<typeof createStartedEditor>>): string =>
    text((editor.getEditorState() as unknown as { terminalLines?: string[] }).terminalLines);

  /** Wait until the editor shows what `holds` asks, or the time passes. */
  async function shown(editor: Awaited<ReturnType<typeof createStartedEditor>>, holds: (screen: string) => boolean): Promise<string> {
    const deadline = Date.now() + 10000;
    while (!holds(shownText(editor)) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
    return shownText(editor);
  }

  test("shell-show makes a terminal the one the editor shows; the memo of the editor follows", async () => {
    const editor = await createStartedEditor("");
    const first = value(editor.getInterpreter().execute('(shell "/tmp")'));
    const second = value(editor.getInterpreter().execute('(shell "/tmp")'));
    editor.getInterpreter().execute(`(shell-send "${first}" "echo SCREEN-ONE\\n")`);
    editor.getInterpreter().execute(`(shell-send "${second}" "echo SCREEN-TWO\\n")`);
    await shown(editor, (screen) => screen.includes("SCREEN-TWO"));

    // The editor shows the second one (it is the last the state was built for).
    expect(editor.getInterpreter().execute(`(shell-show "${first}")`)._tag).toBe("Right");
    expect(editor.getEditorState().mode).toBe("terminal");
    expect(await shown(editor, (screen) => screen.includes("SCREEN-ONE"))).toContain("SCREEN-ONE");
    expect(value(editor.getInterpreter().execute("(shell-active-terminal-id)"))).toBe(first);

    // A key typed now goes to the terminal the editor shows: the `k` lands
    // on the row of its prompt.
    await editor.handleKey("k");
    expect((await shown(editor, (screen) => /% k$/.test(screen.trimEnd()))).trimEnd()).toMatch(/% k$/);
    editor.getInterpreter().execute("(shell-exit)");
  }, 20000);

  test("shell-show of a terminal that does not exist is an error, and the editor does not move", async () => {
    const editor = await createStartedEditor("");
    const shown = editor.getInterpreter().execute('(shell-show "term-00000000")');
    expect(shown._tag).toBe("Left");
    expect((shown as any).left.message).toBe("No terminal term-00000000");
    expect(editor.getEditorState().mode).toBe("normal");
    expect(value(editor.getInterpreter().execute("(shell-active-terminal-id)"))).toBeNil();
  }, 20000);

  test("shell-close ends the terminal, and the editor leaves the terminal mode when it showed it", async () => {
    const editor = await createStartedEditor("");
    const id = value(editor.getInterpreter().execute('(shell "/tmp")'));
    editor.getInterpreter().execute(`(shell-show "${id}")`);
    expect(editor.getEditorState().mode).toBe("terminal");

    expect(editor.getInterpreter().execute(`(shell-close "${id}")`)._tag).toBe("Right");
    expect(value(editor.getInterpreter().execute("(shell-list)"))).toEqual([]);
    expect(value(editor.getInterpreter().execute(`(shell-alive-p "${id}")`))).toBe(false);
    expect(editor.getEditorState().mode).toBe("normal");
    expect(value(editor.getInterpreter().execute("(shell-active-terminal-id)"))).toBeNil();

    // A terminal that was not the one shown is closed and the editor stays where it is.
    const shownId = value(editor.getInterpreter().execute('(shell "/tmp")'));
    const other = value(editor.getInterpreter().execute('(shell "/tmp")'));
    editor.getInterpreter().execute(`(shell-show "${shownId}")`);
    editor.getInterpreter().execute(`(shell-close "${other}")`);
    expect(editor.getEditorState().mode).toBe("terminal");
    expect(value(editor.getInterpreter().execute("(shell-active-terminal-id)"))).toBe(shownId);
    editor.getInterpreter().execute("(shell-exit)");
  }, 20000);

  test("shell-spawn starts a command with arguments in a folder", async () => {
    const editor = await createStartedEditor("");
    const result = editor.getInterpreter().execute('(shell-spawn "/bin/sh" (list "-c" "exec sleep 60") "/tmp")');
    expect(result._tag).toBe("Right");
    const id = value(result);
    editor.getInterpreter().execute(`(shell-send "${id}" "echo SPAWN-OK\\n")`);
    editor.getInterpreter().execute(`(shell-show "${id}")`);
    expect(await shown(editor, (screen) => screen.includes("SPAWN-OK"))).toContain("SPAWN-OK");
    editor.getInterpreter().execute("(shell-exit)");
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 20000);

  test("the primitives and the functions exist", async () => {
    const editor = await createStartedEditor("");
    const message = (code: string): string => {
      const result = editor.getInterpreter().execute(code) as unknown as { _tag: string; left?: { message: string } };
      return result._tag === "Left" ? (result.left?.message ?? "") : "";
    };
    for (const name of ["shell-mark-active", "shell-forget", "shell-spawn", "shell-send-key", "shell-wait", "shell-show", "shell-close"]) {
      expect(message(`(${name})`), name).not.toMatch(/Undefined symbol/);
    }
    // The functions are exported: a call reaches them by their module name.
    expect(message("(editor/commands/shell/shell-show)")).not.toMatch(/Undefined symbol/);
    expect(message("(editor/commands/shell/shell-close)")).not.toMatch(/Undefined symbol/);
  }, 20000);

  test("a terminal started by a key of a frame refuses a call, and takes a key of a frame", async () => {
    const editor = await createStartedEditor("");
    const id = value(runInScope({ origin: "command", owner: "frame-9", frameKey: true }, () => editor.getInterpreter().execute('(shell "/tmp")')));

    const refused = editor.getInterpreter().execute(`(shell-send "${id}" "FROM-CALL")`);
    expect(refused._tag).toBe("Left");
    expect((refused as any).left.message).toContain(id);
    expect((refused as any).left.message).toContain("frame-9");
    expect(editor.getInterpreter().execute(`(shell-kill "${id}")`)._tag).toBe("Left");

    const allowed = runInScope({ origin: "command", owner: "frame-9", frameKey: true }, () =>
      editor.getInterpreter().execute(`(shell-send "${id}" "echo FROM-KEY\\n")`));
    expect(allowed._tag).toBe("Right");

    // A keypress that names the frame from another connection is a call.
    const foreign = runInScope({ origin: "command", owner: "frame-9" }, () =>
      editor.getInterpreter().execute(`(shell-send "${id}" "FROM-FOREIGN")`));
    expect(foreign._tag).toBe("Left");
  }, 20000);
});

// SPEC-365, landing 1: the primitives that wait and send a key, at the level
// of the editor (C4 for the table, C6 for the wait at the level of the primitive).
describe("SPEC-365 — the primitives shell-send-key and shell-wait", () => {
  /** What a result that is right holds (the value inside the T-Lisp value: a string, a number, an array of T-Lisp values, null for nil); a result that is left is thrown with its message. */
  const lisp = (result: any): any => {
    if (result?._tag !== "Right") throw new Error(`the evaluation is left: ${JSON.stringify(result?.left?.message ?? result)}`);
    return result.right.value;
  };
  const message = (result: any): string => (result?._tag === "Left" ? result.left.message : "");
  const numbers = (result: any): number[] => lisp(result).map((n: any) => n.value);
  const screen = (lines: string[] | undefined): string =>
    (lines ?? []).map((l) => l.replace(/\x1b\[[0-9;]*m/g, "").trimEnd()).join("\n");
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const shown = (editor: Editor): string =>
    screen((editor.getEditorState() as unknown as { terminalLines?: string[] }).terminalLines);

  /** Start the echo process (it prints what it receives, a row for a line) and wait until it says READY. */
  async function echo(editor: Editor): Promise<string> {
    const id = lisp(editor.getInterpreter().execute('(shell-spawn "/bin/sh" (list "-c" "stty -echo -isig; echo READY; exec cat -vet") "/tmp")'));
    editor.getInterpreter().execute(`(shell-show "${id}")`);
    const deadline = Date.now() + 10000;
    while (!shown(editor).includes("READY") && Date.now() < deadline) {
      await sleep(50);
    }
    expect(shown(editor)).toContain("READY");
    return id;
  }

  test("shell-send-key sends a key as the keyboard does; a key nobody knows is an error and sends nothing", async () => {
    const editor = await createStartedEditor("");
    const id = await echo(editor);
    // The keys come one by one, each ended with Enter: the process prints a row for a line.
    for (const key of ["y", "Up", "Tab", "Escape", "C-c"]) {
      expect(editor.getInterpreter().execute(`(shell-send-key "${id}" "${key}")`)._tag, key).toBe("Right");
      editor.getInterpreter().execute(`(shell-send-key "${id}" "Enter")`);
    }
    // The process prints each line a moment after it receives it.
    const expected = ["y$", "^[[A$", "^I$", "^[$", "^C$"];
    const rowsOf = (): string[] => lisp(editor.getInterpreter().execute(`(shell-get-lines "${id}")`)).map((row: any) => row.value.trimEnd());
    const deadline = Date.now() + 8000;
    while (!expected.every((row) => rowsOf().includes(row)) && Date.now() < deadline) await sleep(50);
    for (const row of expected) expect(rowsOf()).toContain(row);

    const refused = editor.getInterpreter().execute(`(shell-send-key "${id}" "Not-A-Key")`);
    expect(refused._tag).toBe("Left");
    expect(message(refused)).toContain("Not-A-Key");
    // A text is one character: two are no key.
    expect(message(editor.getInterpreter().execute(`(shell-send-key "${id}" "ab")`))).toContain("No bytes");
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 20000);

  test("shell-wait waits in an async-let; after the process ended it finds the row the screen keeps and says exited at once", async () => {
    const editor = await createStartedEditor("");
    const id = lisp(editor.getInterpreter().execute('(shell-spawn "/bin/sh" (list "-c" "printf LAST-WORDS") "/tmp")'));
    await sleep(700);
    expect(lisp(editor.getInterpreter().execute(`(shell-alive-p "${id}")`))).toBe(false);

    const began = Date.now();
    const found = await editor.getInterpreter().executeAsync!(
      `(async-let ((row (shell-wait "${id}" "LAST-WORDS" 20000)) (none (shell-wait "${id}" "never-came" 20000))) (list row none))`,
    );
    const [row, none] = lisp(found);
    expect(row.value.map((n: any) => n.value)).toEqual([0, 0]);
    expect(none.value).toBe("exited");
    expect(Date.now() - began).toBeLessThan(5000);
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 20000);

  test("shell-wait finds a row that comes later while the editor is free, and ends with timeout by its time", async () => {
    const editor = await createStartedEditor("");
    const id = await echo(editor);
    const began = Date.now();
    const waiting = editor.getInterpreter().executeAsync!(`(async-let ((row (shell-wait "${id}" "LATER-ROW" 8000))) row)`);
    await sleep(150);
    // The editor is free while the wait is open.
    expect(lisp(editor.getInterpreter().execute("(+ 1 2)"))).toBe(3);
    editor.getInterpreter().execute(`(shell-send "${id}" "LATER-ROW\\n")`);
    expect(numbers(await waiting)).toEqual([1, 0]);
    expect(Date.now() - began).toBeLessThan(8000);

    const timedOut = await editor.getInterpreter().executeAsync!(`(async-let ((none (shell-wait "${id}" "never-came" 300))) none)`);
    expect(lisp(timedOut)).toBe("timeout");
    expect(message(editor.getInterpreter().execute(`(shell-wait "term-00000000" "x" 10)`))).toContain("No terminal");
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 20000);

  test("outside an async-let the screen is looked at once and nothing is waited for", async () => {
    const editor = await createStartedEditor("");
    const id = await echo(editor);
    expect(numbers(editor.getInterpreter().execute(`(shell-wait "${id}" "READY" 20000)`))).toEqual([0, 0]);
    expect(lisp(editor.getInterpreter().execute(`(shell-wait "${id}" "never-came" 20000)`))).toBeNull();
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 20000);
});
