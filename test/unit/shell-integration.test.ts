import { describe, test, expect } from "bun:test";
import { createStartedEditor } from "../helpers/editor-fixture.ts";
import { runInScope } from "../../src/tlisp/evaluation-scope.ts";
import type { Editor } from "../../src/editor/editor.ts";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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

  test("shell-spawn starts the command, with its arguments, in the folder: the frame shows what the process prints for them", async () => {
    const editor = await createStartedEditor("");
    const dir = mkdtempSync(join(tmpdir(), "spec365-spawn-"));
    writeFileSync(join(dir, "marker"), "");
    try {
      // The process prints the argument only when the marker is in ITS folder.
      const result = editor.getInterpreter().execute(
        `(shell-spawn "/bin/sh" (list "-c" "[ -f marker ] && printf 'SPAWN-%s' $1; exec sleep 60" "sh" "IN-FOLDER") "${dir}")`,
      );
      expect(result._tag).toBe("Right");
      const id = value(result);
      editor.getInterpreter().execute(`(shell-show "${id}")`);
      expect(await shown(editor, (screen) => screen.includes("SPAWN-IN-FOLDER"))).toContain("SPAWN-IN-FOLDER");
      editor.getInterpreter().execute("(shell-exit)");
      editor.getInterpreter().execute(`(shell-close "${id}")`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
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

  test("a terminal started by a key of a frame refuses a call at the door of shell-send and shell-kill, and takes a shell-send from the keys of a frame", async () => {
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

  /** Wait until the editor records that the process of a terminal ended. A process that prints one word and exits is not recorded at once on a loaded machine (the full suite runs twenty files at a time), so this waits for the fact, not for a number of milliseconds. */
  async function untilEnded(editor: Editor, id: string, ms = 15000): Promise<void> {
    const alive = (): boolean => lisp(editor.getInterpreter().execute(`(shell-alive-p "${id}")`)) !== false;
    const deadline = Date.now() + ms;
    while (alive() && Date.now() < deadline) await sleep(25);
    expect(alive(), `the process of ${id} ended`).toBe(false);
  }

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
    // Nothing was written for either: the line the process prints next holds
    // the marker alone (a byte written wrongly would be in front of it).
    const printed = (): string[] =>
      lisp(editor.getInterpreter().execute(`(shell-get-lines "${id}")`)).map((row: any) => row.value.trimEnd()).filter((row: string) => row !== "");
    const at = printed().length;
    editor.getInterpreter().execute(`(shell-send "${id}" "MARK-NO-KEY\\n")`);
    const markerDeadline = Date.now() + 8000;
    while (!printed().includes("MARK-NO-KEY$") && Date.now() < markerDeadline) await sleep(50);
    expect(printed().slice(at)).toEqual(["MARK-NO-KEY$"]);
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 20000);

  test("shell-wait waits in an async-let; after the process ended it finds the row the screen keeps and says exited at once", async () => {
    const editor = await createStartedEditor("");
    const id = lisp(editor.getInterpreter().execute('(shell-spawn "/bin/sh" (list "-c" "printf LAST-WORDS") "/tmp")'));
    await untilEnded(editor, id);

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

  test("outside an async-let the screen is looked at once and nothing is waited for: the same two answers as the wait", async () => {
    const editor = await createStartedEditor("");
    const id = await echo(editor);
    // A row that is there: the row and the column, at once.
    const began = Date.now();
    expect(numbers(editor.getInterpreter().execute(`(shell-wait "${id}" "READY" 20000)`))).toEqual([0, 0]);
    // A row that is not there, on a process that runs: "timeout", at once (20 s were asked).
    expect(lisp(editor.getInterpreter().execute(`(shell-wait "${id}" "never-came" 20000)`))).toBe("timeout");
    expect(Date.now() - began).toBeLessThan(2000);
    // A row that is not there, on a process that ended: "exited"; a row it left: found.
    const ended = lisp(editor.getInterpreter().execute('(shell-spawn "/bin/sh" (list "-c" "printf LAST-WORDS") "/tmp")'));
    await untilEnded(editor, ended);
    const atOnce = Date.now();
    expect(numbers(editor.getInterpreter().execute(`(shell-wait "${ended}" "LAST-WORDS" 20000)`))).toEqual([0, 0]);
    expect(lisp(editor.getInterpreter().execute(`(shell-wait "${ended}" "never-came" 20000)`))).toBe("exited");
    expect(Date.now() - atOnce).toBeLessThan(2000);
    // The same four answers from the wait that waits, on the same two terminals.
    const same = async (terminal: string, text: string): Promise<any> =>
      lisp(await editor.getInterpreter().executeAsync!(`(async-let ((row (shell-wait "${terminal}" "${text}" 20000))) row)`));
    expect((await same(id, "READY")).map((n: any) => n.value)).toEqual([0, 0]);
    expect(await same(id, "never-came")).toBe("timeout");
    expect((await same(ended, "LAST-WORDS")).map((n: any) => n.value)).toEqual([0, 0]);
    expect(await same(ended, "never-came")).toBe("exited");
    editor.getInterpreter().execute(`(shell-close "${id}")`);
    editor.getInterpreter().execute(`(shell-close "${ended}")`);
  }, 30000);
});

// SPEC-365, landing 1, round 1 (GRADE/365/p1/COACH-1.md): each result depends
// on the input or the step it names. Two folders, two terminals or two
// arguments give two answers, so ignoring one changes the result; a test
// reads what the process PRINTS, never the echo of what was typed.
describe("SPEC-365 — each result depends on its input", () => {
  /** What a result that is right holds; a result that is left is thrown with its message. */
  const lisp = (result: any): any => {
    if (result?._tag !== "Right") throw new Error(`the evaluation is left: ${JSON.stringify(result?.left?.message ?? result)}`);
    return result.right.value;
  };
  const message = (result: any): string => (result?._tag === "Left" ? result.left.message : "");
  /** The ids of every terminal, as strings. */
  const ids = (editor: Editor): string[] => lisp(editor.getInterpreter().execute("(shell-list)")).map((id: any) => id.value);
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  /** The rows of a terminal as plain text: the blanks at the end cut, the empty rows left out. */
  const rows = (editor: Editor, id: string): string[] =>
    lisp(editor.getInterpreter().execute(`(shell-get-lines "${id}")`)).map((row: any) => row.value.trimEnd()).filter((row: string) => row !== "");
  /** Wait until the rows of a terminal satisfy `holds`; give them then, or when the time passes. */
  async function until(editor: Editor, id: string, holds: (rows: string[]) => boolean, ms = 8000): Promise<string[]> {
    const deadline = Date.now() + ms;
    for (;;) {
      const now = rows(editor, id);
      if (holds(now) || Date.now() > deadline) return now;
      await sleep(50);
    }
  }
  /** The form that starts `sh -c ARGS...` in CWD: the command and its arguments as the call gives them. */
  const spawnForm = (args: string[], cwd = "/tmp"): string =>
    `(shell-spawn "/bin/sh" (list ${args.map((arg) => `"${arg}"`).join(" ")}) "${cwd}")`;
  const spawn = (editor: Editor, args: string[], cwd = "/tmp"): string => lisp(editor.getInterpreter().execute(spawnForm(args, cwd)));
  /** A process that prints what it receives, a row for a line, after it says READY. */
  const echo = (editor: Editor): string => spawn(editor, ["-c", "stty -echo -isig; echo READY; exec cat -vet"]);
  /** Two folders of this run; the first holds a file named `marker`. */
  const folders = (): [string, string] => {
    const a = mkdtempSync(join(tmpdir(), "spec365-a-"));
    const b = mkdtempSync(join(tmpdir(), "spec365-b-"));
    writeFileSync(join(a, "marker"), "");
    return [a, b];
  };
  const remove = (...dirs: string[]): void => { for (const dir of dirs) rmSync(dir, { recursive: true, force: true }); };
  /** A key pressed in frame-9: by the connection of that frame, or by another connection. */
  const keyOf = (editor: Editor, key: string, byTheFrame: boolean): Promise<void> =>
    runInScope({ origin: "command", owner: "frame-9", ...(byTheFrame ? { frameKey: true } : {}) }, () => editor.handleKey(key));
  const frameScope = { origin: "command" as const, owner: "frame-9", frameKey: true };

  test("(shell \"folder\"): the shell runs in the folder it is given; another folder is another answer", async () => {
    const editor = await createStartedEditor("");
    const [a, b] = folders();
    try {
      const inA = lisp(editor.getInterpreter().execute(`(shell "${a}")`));
      const inB = lisp(editor.getInterpreter().execute(`(shell "${b}")`));
      // The shell of the user prints its prompt before it takes a command: wait for it.
      const prompt = (r: string[]) => r.some((row) => /[%$#]\s*$/.test(row));
      await until(editor, inA, prompt, 12000);
      await until(editor, inB, prompt, 12000);
      // The command spells neither answer: only the folder decides which one prints.
      // (The shell of the user takes Enter as a carriage return.)
      // Each answer is printed on a row of its own.
      const command = "[ -f marker ] && printf 'IN-%s' FOLDER || printf 'NO-%s' MARKER; echo\r";
      editor.getInterpreter().execute(`(shell-send "${inA}" "${command}")`);
      editor.getInterpreter().execute(`(shell-send "${inB}" "${command}")`);
      const printedA = await until(editor, inA, (r) => r.includes("IN-FOLDER") || r.includes("NO-MARKER"), 12000);
      const printedB = await until(editor, inB, (r) => r.includes("IN-FOLDER") || r.includes("NO-MARKER"), 12000);
      expect(printedA).toContain("IN-FOLDER");
      expect(printedA).not.toContain("NO-MARKER");
      expect(printedB).toContain("NO-MARKER");
      expect(printedB).not.toContain("IN-FOLDER");
      editor.getInterpreter().execute(`(shell-close "${inA}")`);
      editor.getInterpreter().execute(`(shell-close "${inB}")`);
    } finally {
      remove(a, b);
    }
  }, 30000);

  test("shell-spawn: the command, its arguments and its folder reach the process", async () => {
    const editor = await createStartedEditor("");
    const [a, b] = folders();
    try {
      // The command prints which folder it is in, then the arguments it was given back between colons.
      const inFolder = "[ -f marker ] && printf 'IN-%s' FOLDER || printf 'NO-%s' MARKER; ";
      const first = spawn(editor, ["-c", `${inFolder}printf ':%s:%s:' $1 $2`, "sh", "ONE-ARG", "TWO-ARG"], a);
      const second = spawn(editor, ["-c", `${inFolder}printf ':%s:' $1`, "sh", "THREE-ARG"], b);
      // The same folder and arguments, another command.
      const third = spawn(editor, ["-c", "printf 'OTHER-%s' COMMAND", "sh", "ONE-ARG", "TWO-ARG"], a);
      expect(await until(editor, first, (r) => r.includes("ARG"), 8000)).toContain("IN-FOLDER:ONE-ARG:TWO-ARG:");
      const printedSecond = await until(editor, second, (r) => r.includes("ARG") || r.includes("MARKER"), 8000);
      expect(printedSecond).toContain("NO-MARKER:THREE-ARG:");
      expect(printedSecond.some((row) => row.includes("ONE-ARG"))).toBe(false);
      expect(await until(editor, third, (r) => r.includes("COMMAND"), 8000)).toContain("OTHER-COMMAND");
      for (const id of [first, second, third]) editor.getInterpreter().execute(`(shell-close "${id}")`);
    } finally {
      remove(a, b);
    }
  }, 30000);

  test("shell-send sends to the terminal of its id and the process acts on the text; shell-get-lines reads the terminal of its id", async () => {
    const editor = await createStartedEditor("");
    const a = echo(editor);
    const b = echo(editor);
    await until(editor, a, (r) => r.includes("READY"));
    await until(editor, b, (r) => r.includes("READY"));
    editor.getInterpreter().execute(`(shell-send "${a}" "ONLY-A\\n")`);
    editor.getInterpreter().execute(`(shell-send "${b}" "ONLY-B\\n")`);
    // What the process prints is the row with the end mark; the echo of the terminal is off.
    expect(await until(editor, a, (r) => r.includes("ONLY-A$"))).toContain("ONLY-A$");
    expect(await until(editor, b, (r) => r.includes("ONLY-B$"))).toContain("ONLY-B$");
    await sleep(200);
    expect(rows(editor, a).some((row) => row.includes("ONLY-B"))).toBe(false);
    expect(rows(editor, b).some((row) => row.includes("ONLY-A"))).toBe(false);
    // A terminal that is not there: nothing is sent, and it is said.
    const missing = editor.getInterpreter().execute(`(shell-send "term-00000000" "x")`);
    expect(missing._tag).toBe("Left");
    expect(message(missing)).toContain("No terminal term-00000000");
    editor.getInterpreter().execute(`(shell-close "${a}")`);
    editor.getInterpreter().execute(`(shell-close "${b}")`);
  }, 30000);

  test("shell-send-key: every key the terminal can show arrives as the table says; a refused key sends nothing", async () => {
    const editor = await createStartedEditor("");
    const id = echo(editor);
    await until(editor, id, (r) => r.includes("READY"));
    // What `cat -vet` prints for the bytes of each key, followed by Enter: written here,
    // not taken from the table. (Enter is the end of the row; a tab is ^I; a control
    // character is ^ and its letter; an escape sequence keeps its letters.) The keys the
    // terminal itself consumes (Backspace and Delete erase, C-d ends a line, C-u erases a
    // line, C-w a word, C-r reprints, C-v quotes, C-s stops the output, C-t prints a
    // status, C-q resumes) are not put through a real terminal: they are proved by the
    // test of the primitive with a stub, in terminal-keys.test.ts.
    const visible: ReadonlyArray<readonly [key: string, row: string]> = [
      ["Enter", "$"], ["Tab", "^I$"], ["Escape", "^[$"], ["Up", "^[[A$"], ["Down", "^[[B$"], ["Right", "^[[C$"], ["Left", "^[[D$"],
      ["Home", "^[[H$"], ["End", "^[[F$"], ["PageUp", "^[[5~$"], ["PageDown", "^[[6~$"], ["Delete", "^[[3~$"],
      ["C-a", "^A$"], ["C-b", "^B$"], ["C-e", "^E$"], ["C-f", "^F$"], ["C-g", "^G$"], ["C-k", "^K$"], ["C-l", "^L$"],
      ["C-n", "^N$"], ["C-p", "^P$"], ["C-c", "^C$"], ["C-z", "^Z$"], ["y", "y$"], ["é", "é$"], [" ", " $"],
    ];
    for (const [key, row] of visible) {
      expect(editor.getInterpreter().execute(`(shell-send-key "${id}" "${key}")`)._tag, key).toBe("Right");
      editor.getInterpreter().execute(`(shell-send-key "${id}" "Enter")`);
      const got = await until(editor, id, (r) => r.includes(row));
      expect(got, key).toContain(row);
    }
    // A key that comes as `keypress` gives it: the character of Enter ends the row of the x.
    editor.getInterpreter().execute(`(shell-send "${id}" "x")`);
    expect(editor.getInterpreter().execute(`(shell-send-key "${id}" "\\r")`)._tag).toBe("Right");
    expect(await until(editor, id, (r) => r.includes("x$"))).toContain("x$");

    // A refused key sends nothing: the terminal of a frame, asked by a call.
    const framed = lisp(runInScope(frameScope, () => editor.getInterpreter().execute(spawnForm(["-c", "stty -echo -isig; echo READY; exec cat -vet"]))));
    await until(editor, framed, (r) => r.includes("READY"));
    const at = rows(editor, framed).length;
    // The terminal holds a line that has no Enter yet: a byte written wrongly
    // would sit in it and show only when the line is ended. So each refused
    // input is followed by a marker and an Enter that the frame itself sends:
    // the row the process prints must be exactly that marker.
    const byTheFrame = (text: string): void => {
      lisp(runInScope(frameScope, () => editor.getInterpreter().execute(`(shell-send "${framed}" "${text}")`)));
    };
    const printedSince = async (marker: string): Promise<string[]> => {
      await until(editor, framed, (r) => r.includes(`${marker}$`));
      return rows(editor, framed).slice(at);
    };

    const refusedKey = editor.getInterpreter().execute(`(shell-send-key "${framed}" "x")`);
    expect(refusedKey._tag).toBe("Left");
    expect(message(refusedKey)).toContain("started from a keyboard");
    byTheFrame("MARK-AFTER-KEY\n");
    expect(await printedSince("MARK-AFTER-KEY")).toEqual(["MARK-AFTER-KEY$"]);

    expect(message(editor.getInterpreter().execute(`(shell-send "${framed}" "y")`))).toContain("started from a keyboard");
    byTheFrame("MARK-AFTER-SEND\n");
    expect(await printedSince("MARK-AFTER-SEND")).toEqual(["MARK-AFTER-KEY$", "MARK-AFTER-SEND$"]);

    // A refused Enter would print an empty row.
    expect(message(editor.getInterpreter().execute(`(shell-send-key "${framed}" "Enter")`))).toContain("started from a keyboard");
    await sleep(200);
    byTheFrame("MARK-AFTER-ENTER\n");
    expect(await printedSince("MARK-AFTER-ENTER")).toEqual(["MARK-AFTER-KEY$", "MARK-AFTER-SEND$", "MARK-AFTER-ENTER$"]);
    editor.getInterpreter().execute(`(shell-close "${id}")`);
    lisp(runInScope(frameScope, () => editor.getInterpreter().execute(`(shell-close "${framed}")`)));
  }, 60000);

  test("shell-kill ends the process and keeps the terminal; shell-forget ends it and removes it; both are refused for the terminal of a frame", async () => {
    const editor = await createStartedEditor("");
    const killed = echo(editor);
    const forgotten = echo(editor);
    const framed = lisp(runInScope(frameScope, () => editor.getInterpreter().execute(spawnForm(["-c", "stty -echo -isig; echo READY; exec cat -vet"]))));
    await until(editor, killed, (r) => r.includes("READY"));

    lisp(editor.getInterpreter().execute(`(shell-kill "${killed}")`));
    expect(lisp(editor.getInterpreter().execute(`(shell-alive-p "${killed}")`))).toBe(false);
    expect(ids(editor)).toContain(killed);
    lisp(editor.getInterpreter().execute(`(shell-forget "${forgotten}")`));
    expect(lisp(editor.getInterpreter().execute(`(shell-alive-p "${forgotten}")`))).toBe(false);
    expect(ids(editor)).not.toContain(forgotten);

    // The terminal of the frame, asked by a call: refused, and nothing happens.
    expect(message(editor.getInterpreter().execute(`(shell-kill "${framed}")`))).toContain("started from a keyboard");
    expect(message(editor.getInterpreter().execute(`(shell-forget "${framed}")`))).toContain("started from a keyboard");
    expect(lisp(editor.getInterpreter().execute(`(shell-alive-p "${framed}")`))).toBe(true);
    expect(ids(editor)).toContain(framed);
    // Asked by the keys of its frame: done.
    lisp(runInScope(frameScope, () => editor.getInterpreter().execute(`(shell-kill "${framed}")`)));
    expect(lisp(editor.getInterpreter().execute(`(shell-alive-p "${framed}")`))).toBe(false);
    lisp(runInScope(frameScope, () => editor.getInterpreter().execute(`(shell-forget "${framed}")`)));
    expect(ids(editor)).not.toContain(framed);
    lisp(editor.getInterpreter().execute(`(shell-forget "${killed}")`));
  }, 30000);

  test("shell-wait takes its pattern as a plain text, and its time is waited", async () => {
    const editor = await createStartedEditor("");
    const id = echo(editor);
    await until(editor, id, (r) => r.includes("READY"));
    editor.getInterpreter().execute(`(shell-send "${id}" "abc\\na.c\\n")`);
    expect(await until(editor, id, (r) => r.includes("a.c$"))).toEqual(["READY", "abc$", "a.c$"]);

    // A plain text: `a.c` is the third row (the three characters), not the second (`abc`), which a regular expression would take first.
    const dots = await editor.getInterpreter().executeAsync!(`(async-let ((row (shell-wait "${id}" "a.c" 3000))) row)`);
    expect(lisp(dots).map((n: any) => n.value)).toEqual([2, 0]);
    const letters = await editor.getInterpreter().executeAsync!(`(async-let ((row (shell-wait "${id}" "abc" 3000))) row)`);
    expect(lisp(letters).map((n: any) => n.value)).toEqual([1, 0]);
    const inside = await editor.getInterpreter().executeAsync!(`(async-let ((row (shell-wait "${id}" "bc" 3000))) row)`);
    expect(lisp(inside).map((n: any) => n.value)).toEqual([1, 1]);
    // The same question on the sync evaluator looks once.
    expect(lisp(editor.getInterpreter().execute(`(shell-wait "${id}" "a.c" 3000)`)).map((n: any) => n.value)).toEqual([2, 0]);

    // The time is waited: 300 ms is not 30.
    const began = Date.now();
    const timedOut = await editor.getInterpreter().executeAsync!(`(async-let ((none (shell-wait "${id}" "never-came" 300))) none)`);
    expect(lisp(timedOut)).toBe("timeout");
    expect(Date.now() - began).toBeGreaterThanOrEqual(250);
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 30000);

  test("shell-wait refuses an empty pattern on both evaluators: an empty text is in every row and would say nothing", async () => {
    const editor = await createStartedEditor("");
    const id = await echo(editor);
    await until(editor, id, (r) => r.includes("READY"));
    // The sync evaluator.
    const sync = editor.getInterpreter().execute(`(shell-wait "${id}" "" 100)`);
    expect(sync._tag).toBe("Left");
    expect(message(sync)).toContain("not empty");
    // The async evaluator, in an async-let.
    const async = await editor.getInterpreter().executeAsync!(`(async-let ((row (shell-wait "${id}" "" 100))) row)`);
    expect(async._tag).toBe("Left");
    expect(message(async)).toContain("not empty");
    // The same terminal still waits for a pattern that is not empty.
    const found = await editor.getInterpreter().executeAsync!(`(async-let ((row (shell-wait "${id}" "READY" 3000))) row)`);
    expect(lisp(found).map((n: any) => n.value)).toEqual([0, 0]);
    editor.getInterpreter().execute(`(shell-close "${id}")`);
  }, 20000);

  test("shell-show of a terminal that does not exist, while one is shown: the frame keeps its mode, its terminal and its screen", async () => {
    const editor = await createStartedEditor("");
    const shownId = spawn(editor, ["-c", "printf SHOWN-ONE; exec sleep 60"]);
    lisp(editor.getInterpreter().execute(`(shell-show "${shownId}")`));
    const text = (): string =>
      ((editor.getEditorState() as unknown as { terminalLines?: string[] }).terminalLines ?? []).map((row) => row.replace(/\x1b\[[0-9;]*m/g, "").trimEnd()).join("\n");
    await until(editor, shownId, (r) => r.includes("SHOWN-ONE"));
    expect(text()).toContain("SHOWN-ONE");
    // The memo of the editor is primed with the terminal shown.
    expect(lisp(editor.getInterpreter().execute("(shell-active-terminal-id)"))).toBe(shownId);

    const refused = editor.getInterpreter().execute('(shell-show "term-00000000")');
    expect(refused._tag).toBe("Left");
    expect(message(refused)).toBe("No terminal term-00000000");
    expect(editor.getEditorState().mode).toBe("terminal");
    expect(lisp(editor.getInterpreter().execute("(shell-active-terminal-id)"))).toBe(shownId);
    expect(text()).toContain("SHOWN-ONE");

    // Show the other one of two: the memo of the editor follows to that one, and back.
    const other = spawn(editor, ["-c", "printf SHOWN-TWO; exec sleep 60"]);
    lisp(editor.getInterpreter().execute(`(shell-show "${other}")`));
    await until(editor, other, (r) => r.includes("SHOWN-TWO"));
    expect(text()).toContain("SHOWN-TWO");
    expect(text()).not.toContain("SHOWN-ONE");
    lisp(editor.getInterpreter().execute(`(shell-show "${shownId}")`));
    expect(text()).toContain("SHOWN-ONE");
    expect(text()).not.toContain("SHOWN-TWO");
    editor.getInterpreter().execute(`(shell-close "${other}")`);
    expect(editor.getEditorState().mode).toBe("terminal");
    expect(text()).toContain("SHOWN-ONE");
    editor.getInterpreter().execute(`(shell-close "${shownId}")`);
    expect(editor.getEditorState().mode).toBe("normal");
  }, 30000);

  test("the path of a key: the keys of a frame reach a terminal of the calls; a key of another connection is refused for the terminal of the frame", async () => {
    const editor = await createStartedEditor("");
    const ofTheCalls = echo(editor);
    lisp(editor.getInterpreter().execute(`(shell-show "${ofTheCalls}")`));
    await until(editor, ofTheCalls, (r) => r.includes("READY"));
    // A key of the frame (the connection of the frame pressed it): the real path of a key.
    await keyOf(editor, "k", true);
    await keyOf(editor, "Enter", true);
    expect(await until(editor, ofTheCalls, (r) => r.includes("k$"))).toContain("k$");
    // A key of another connection feeds a terminal of the calls too.
    await keyOf(editor, "z", false);
    await keyOf(editor, "Enter", false);
    expect(await until(editor, ofTheCalls, (r) => r.includes("z$"))).toContain("z$");

    // A terminal the keyboard of the frame started.
    const ofTheFrame = lisp(runInScope(frameScope, () => editor.getInterpreter().execute(spawnForm(["-c", "stty -echo -isig; echo READY; exec cat -vet"]))));
    lisp(editor.getInterpreter().execute(`(shell-show "${ofTheFrame}")`));
    await until(editor, ofTheFrame, (r) => r.includes("READY"));
    const at = rows(editor, ofTheFrame).length;
    // Another connection presses x and Enter in the terminal of the frame: both
    // are refused. A marker and an Enter sent by the frame itself then end the
    // line: the row printed is exactly the marker, and no row came before it.
    await keyOf(editor, "x", false);
    await keyOf(editor, "Enter", false);
    const said = JSON.stringify(editor.getEditorState().statusMessage);
    expect(said).toMatch(/started from a keyboard/);
    expect(said).toContain(ofTheFrame);
    lisp(runInScope(frameScope, () => editor.getInterpreter().execute(`(shell-send "${ofTheFrame}" "MARK-AFTER-FOREIGN\n")`)));
    expect((await until(editor, ofTheFrame, (r) => r.includes("MARK-AFTER-FOREIGN$"))).slice(at)).toEqual(["MARK-AFTER-FOREIGN$"]);
    // The same keys by the frame itself: they reach its terminal.
    for (const key of [..."own", "Enter"]) await keyOf(editor, key, true);
    expect(await until(editor, ofTheFrame, (r) => r.includes("own$"))).toContain("own$");
    // Closing it: refused by a call, done by the frame.
    expect(message(editor.getInterpreter().execute(`(shell-close "${ofTheFrame}")`))).toContain("started from a keyboard");
    expect(ids(editor)).toContain(ofTheFrame);
    lisp(runInScope(frameScope, () => editor.getInterpreter().execute(`(shell-close "${ofTheFrame}")`)));
    expect(ids(editor)).not.toContain(ofTheFrame);
    editor.getInterpreter().execute(`(shell-close "${ofTheCalls}")`);
  }, 30000);
});
