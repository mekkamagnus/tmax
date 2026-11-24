import { describe, expect, test, afterAll } from "bun:test";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp, bufferText } from "../helpers/editor-fixture.ts";

// #298 — the fikra thread root must resolve against the CLIENT'S working
// context (buffer file dir → client launch dir), never the daemon cwd. A
// daemon whose process cwd is dir A serving a client editing in dir B must
// put every thread artifact under B's .tmax — and legacy records (no
// context-dir) keep the daemon-cwd resolution, flagged legacy.

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;

const originalCwd = process.cwd();
const dirs: string[] = [];

function makeDir(prefix: string, git = false): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  if (git) execFileSync("git", ["init", "-q"], { cwd: dir });
  return dir;
}

const e = (editor: Editor, expr: string) => executeTlisp(editor, expr);
const stripAnsi = (s: string): string => s.replace(/\u001b\[[0-9;]*m/g, "");

// After the LAST test in this file, whichever describe created the directories. This used
// to hang off the first describe alone, so it ran before the handshake test in the second
// describe — which then leaked its three temp git repositories on every run.
afterAll(() => {
  process.chdir(originalCwd);
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe("#298 client-context thread roots", () => {
  test("shell-command takes an optional cwd argument (the :cwd capability)", async () => {
    const a = makeDir("fikra-ctx-a");
    const b = makeDir("fikra-ctx-b");
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    expect(String(e(editor, `(shell-command "pwd" "${b}")`).value).trim()).toBe(realpathSync(b));
    // Without the argument: the process cwd (unchanged behavior).
    expect(String(e(editor, `(shell-command "pwd")`).value).trim()).toBe(realpathSync(a));
    // git resolves against the cwd dir, not the inherited one.
    const repo = makeDir("fikra-ctx-repo", true);
    expect(String(e(editor, `(shell-command "git rev-parse --show-toplevel 2>/dev/null" "${repo}")`).value).trim())
      .toBe(realpathSync(repo));
  });

  test("client-launch-dir primitive: nil without a client, the dir after the handshake records it", async () => {
    const a = makeDir("fikra-ctx-a");
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    expect(e(editor, "(client-launch-dir)").type).toBe("nil");
    // The daemon's connect-frame path calls exactly this (production seam).
    editor.setClientLaunchDir(a);
    expect(String(e(editor, "(client-launch-dir)").value)).toBe(a);
  });

  test("REPRO: daemon cwd = A, client context = B → root, log, and diff artifacts land under B; nothing in A", async () => {
    const a = makeDir("fikra-ctx-a", true); // daemon cwd — a git repo to catch misrouted refs
    const b = makeDir("fikra-ctx-b", true); // client context — the real project
    // Checkpointing waits for the first commit (unborn HEAD disables it).
    execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init"], { cwd: b });
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/checkpoint)");
    editor.setClientLaunchDir(b);

    expect(String(e(editor, "(fikra/thread/fikra-thread-init)").value)).toBe("main");
    const root = String(e(editor, '(fikra/thread/fikra-thread-field "root")').value);
    expect(root).toBe(realpathSync(b));
    const log = String(e(editor, "(fikra/thread/fikra-thread-log-path)").value);
    expect(log).toBe(join(realpathSync(b), ".tmax/fikra/threads/main/events.jsonl"));

    // A full turn: checkpoint refs (the diff artifacts) must land in B's
    // repo, and A's ref namespace must stay untouched.
    e(editor, "(fikra/thread/fikra-thread-turn-begin)");
    const capture = e(editor, '(fikra/checkpoint/fikra-checkpoint-capture "completion")');
    expect(capture.type).toBe("string"); // a sha, not nil
    const refsB = String(e(editor, `(shell-command "git for-each-ref refs/fikra/" "${realpathSync(b)}")`).value).trim();
    // turn-begin bumped the count to 1 before the completion capture.
    expect(refsB).toContain("refs/fikra/main/1");
    const refsA = String(e(editor, `(shell-command "git for-each-ref refs/fikra/" "${realpathSync(a)}")`).value).trim();
    expect(refsA).toBe("");
    // Nothing written into A's .tmax.
    expect(existsSync(join(a, ".tmax"))).toBe(false);
    // The persisted record carries the client context (single source).
    const state = JSON.parse(readFileSync(join(realpathSync(b), ".tmax/fikra/threads/main/state.json"), "utf8"));
    expect(state["context-dir"]).toBe(b);
    // codex r1 fix 1: the skills dir (a late-landing consumer) reads the
    // persisted root too — not the legacy daemon-cwd resolver.
    e(editor, "(require-module fikra/skills)");
    expect(String(e(editor, "(fikra/skills/fikra-skills-dir)").value))
      .toBe(join(realpathSync(b), ".fikra/skills"));

    // A restart re-attaches via the persisted context when the client
    // reconnects from B (the daemon cwd is STILL A).
    const editor2 = await createStartedEditor("");
    e(editor2, "(require-module fikra/thread)");
    editor2.setClientLaunchDir(b);
    e(editor2, "(fikra/thread/fikra-thread-init)");
    const root2 = String(e(editor2, '(fikra/thread/fikra-thread-field "root")').value);
    expect(root2).toBe(realpathSync(b));
    expect(existsSync(join(a, ".tmax"))).toBe(false);
  });

  test("LEGACY: a record without context-dir resolves via the daemon cwd and is labeled legacy in the list", async () => {
    const a = makeDir("fikra-ctx-a", true);
    process.chdir(a);
    // Hand-write a pre-#298 record (no context-dir field).
    mkdirSync(join(a, ".tmax/fikra/threads/main"), { recursive: true });
    writeFileSync(
      join(a, ".tmax/fikra/threads/main/state.json"),
      JSON.stringify({ id: "main", backend: "claude", "turn-count": 4, status: "idle" }),
    );
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
    expect(String(e(editor, "(fikra/thread/fikra-thread-init)").value)).toBe("main");
    // Legacy resolution: daemon cwd's git toplevel — NOT re-targeted.
    const root = String(e(editor, '(fikra/thread/fikra-thread-field "root")').value);
    expect(root).toBe(realpathSync(a));
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "legacy")').value)).toBe("true");
    // The thread list marks it legacy (location column).
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    const text = stripAnsi(bufferText(editor));
    expect(text).toContain("legacy");
    // Rows carry the flag for programmatic consumers too.
    expect(String(e(editor, '(hashmap-get (car (fikra/thread/fikra-thread-rows)) "location")').value)).toBe("legacy");
    expect(String(e(editor, '(hashmap-get (car (fikra/thread/fikra-thread-rows)) "legacy")').value)).toBe("true");
  });

  test("LEGACY disk row: a restarted editor lists another project's legacy record without throwing", async () => {
    const a = makeDir("fikra-ctx-a", true);
    process.chdir(a);
    // A non-current legacy thread on disk (fix-1) + the current main.
    mkdirSync(join(a, ".tmax/fikra/threads/fix-1"), { recursive: true });
    writeFileSync(
      join(a, ".tmax/fikra/threads/fix-1/state.json"),
      JSON.stringify({ id: "fix-1", backend: "codex", "turn-count": 2 }),
    );
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    // The DISK row path (load-row → row-for) reads the record as a hashmap
    // and derives the legacy flag from context-dir absence.
    expect(String(e(editor, '(hashmap-get (car (cdr (fikra/thread/fikra-thread-rows))) "id")').value)).toBe("fix-1");
    expect(String(e(editor, '(hashmap-get (car (cdr (fikra/thread/fikra-thread-rows))) "legacy")').value)).toBe("true");
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    expect(stripAnsi(bufferText(editor))).toContain("fix-1");
  });

  test("BUFFER-FILE context: a file open in dir C threads against C (no client launch dir needed)", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const c = makeDir("fikra-ctx-c", true);
    process.chdir(a);
    // A file buffer attached from dir C (find-file sets buffer-filename).
    const fileC = join(c, "note.md");
    writeFileSync(fileC, "hello\n");
    const editor = await createStartedEditor("");
    e(editor, `(find-file-open "${fileC}")`);
    expect(String(e(editor, "(buffer-filename)").value)).toBe(fileC);

    e(editor, "(require-module fikra/thread)");
    expect(String(e(editor, "(fikra/thread/fikra-thread-init)").value)).toBe("main");
    const root = String(e(editor, '(fikra/thread/fikra-thread-field "root")').value);
    expect(root).toBe(realpathSync(c));
    const log = String(e(editor, "(fikra/thread/fikra-thread-log-path)").value);
    expect(log).toBe(join(realpathSync(c), ".tmax/fikra/threads/main/events.jsonl"));
    expect(existsSync(join(a, ".tmax"))).toBe(false);
  });

  test("embedded (no client, no file): daemon-cwd resolution, NOT flagged legacy", async () => {
    const a = makeDir("fikra-ctx-a", true);
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    const root = String(e(editor, '(fikra/thread/fikra-thread-field "root")').value);
    expect(root).toBe(realpathSync(a));
    // nil is T-Lisp false — a fresh record is NOT legacy.
    expect(e(editor, '(fikra/thread/fikra-thread-field "legacy")').type).toBe("nil");
    // The fresh record persists the daemon-cwd context (post-fix records
    // always carry one — only PRE-fix records are legacy). init alone does
    // not save; a session-id write forces the persist path.
    e(editor, '(fikra/thread/fikra-thread-set-session-id "s-1")');
    const state = JSON.parse(readFileSync(join(a, ".tmax/fikra/threads/main/state.json"), "utf8"));
    expect(typeof state["context-dir"]).toBe("string");
  });

  test("LEGACY IMMUTABILITY: saving a legacy thread never stamps the current context (no silent re-targeting)", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    process.chdir(a);
    // A pre-#298 record under the daemon-cwd root.
    mkdirSync(join(a, ".tmax/fikra/threads/main"), { recursive: true });
    writeFileSync(
      join(a, ".tmax/fikra/threads/main/state.json"),
      JSON.stringify({ id: "main", backend: "claude", "turn-count": 2, status: "idle" }),
    );
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    // The daemon loads the thread FIRST (startup/embedded init — no client
    // context, daemon-cwd discovery finds the legacy record).
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "legacy")').value)).toBe("true");
    // ...THEN a client from a DIFFERENT project attaches mid-session.
    editor.setClientLaunchDir(b);
    // A save through the normal lifecycle (session-id write)...
    e(editor, '(fikra/thread/fikra-thread-set-session-id "legacy-sess")');
    // ...persists NO context-dir (null), keeping the record legacy — the
    // attached client's context can never migrate it.
    const state = JSON.parse(readFileSync(join(a, ".tmax/fikra/threads/main/state.json"), "utf8"));
    expect(state["context-dir"] ?? null).toBeNull();
    // And a reload STILL resolves via the daemon cwd with the legacy flag.
    const editor2 = await createStartedEditor("");
    e(editor2, "(require-module fikra/thread)");
    e(editor2, "(fikra/thread/fikra-thread-init)");
    expect(String(e(editor2, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(a));
    expect(String(e(editor2, '(fikra/thread/fikra-thread-field "legacy")').value)).toBe("true");
    expect(existsSync(join(b, ".tmax"))).toBe(false);
  });

  test("a child of a LEGACY parent stays legacy on the parent's root (codex r1 fix 3)", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    process.chdir(a);
    mkdirSync(join(a, ".tmax/fikra/threads/main"), { recursive: true });
    writeFileSync(
      join(a, ".tmax/fikra/threads/main/state.json"),
      JSON.stringify({ id: "main", backend: "claude", "turn-count": 1, status: "idle" }),
    );
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
    e(editor, "(fikra/thread/fikra-thread-init)"); // legacy main (no client)
    editor.setClientLaunchDir(b); // a different context attaches MID-session
    const child = String(e(editor, "(fikra/thread/fikra-thread-new)").value);
    expect(child).toBe("fix-1");
    // The child inherited the LEGACY parent's semantics: parent root, no
    // context stamped, legacy flag set (not the attached client's project).
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(a));
    expect(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').type).toBe("nil");
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "legacy")').value)).toBe("true");
    // And the list shows the legacy label for the child.
    e(editor, '(fikra/thread/fikra-thread-switch "fix-1")');
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    expect(stripAnsi(bufferText(editor))).toContain("legacy");
    expect(existsSync(join(b, ".tmax"))).toBe(false);
  });

  test("a file directly under / yields context-dir / (codex r1 fix 4)", async () => {
    const a = makeDir("fikra-ctx-a");
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, '(find-file-open "/x-edge-test.txt")'); // new-file buffer
    expect(String(e(editor, "(buffer-filename)").value)).toBe("/x-edge-test.txt");
    e(editor, "(require-module fikra/thread)");
    expect(String(e(editor, "(fikra/thread/fikra-thread-context-dir)").value)).toBe("/");
  });

  test("mcp dir creation + config path are SPACES-safe (codex r2 fix 1)", async () => {
    const a = makeDir("fikra-ctx-a", true);
    // A client context whose project path contains SPACES.
    const b = mkdtempSync(join(tmpdir(), "fikra ctx spaced "));
    dirs.push(b);
    execFileSync("git", ["init", "-q"], { cwd: b });
    execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init"], { cwd: b });
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/backend-claude)");
    e(editor, "(require-module fikra/checkpoint)");
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    // The config path targets the spaced root...
    const cfg = String(e(editor, "(fikra/backend-claude/fikra-claude-mcp-config-path)").value);
    expect(cfg).toBe(join(realpathSync(b), ".tmax/fikra/mcp/main-0.json"));
    // ...and the mkdir lands THERE (shell-quoted), not split on the space.
    e(editor, "(fikra/backend-claude/fikra-claude-mcp-ensure-dir)");
    expect(existsSync(join(realpathSync(b), ".tmax/fikra/mcp"))).toBe(true);
    expect(existsSync(join(a, ".tmax"))).toBe(false);
    // No stray split dir like "<tmp>/fikra ctx spaced" sibling artifacts:
    expect(existsSync(join(realpathSync(b), "ctx"))).toBe(false);
    // codex r3 fix 1: checkpoint capture (cd + tmp-index, quoted) creates
    // refs under the SPACED root (requires a first commit).
    e(editor, "(fikra/thread/fikra-thread-turn-begin)");
    const sha = e(editor, '(fikra/checkpoint/fikra-checkpoint-capture "completion")');
    expect(sha.type).toBe("string");
    const refs = String(e(editor, `(shell-command "git for-each-ref refs/fikra/" "${realpathSync(b)}")`).value).trim();
    expect(refs).toContain("refs/fikra/main/1");
    // An APOSTROPHE in the project path survives the quoting too (the
    // hex-built close/escape/reopen join).
    const q = mkdtempSync(join(tmpdir(), "fikra ctx 'quoted' "));
    dirs.push(q);
    execFileSync("git", ["init", "-q"], { cwd: q });
    execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init"], { cwd: q });
    process.chdir(q); // the daemon-side git probes in the test run against q
    editor.setClientLaunchDir(q);
    e(editor, '(fikra/thread/fikra-thread-focus "main")');
    // Re-init discovers via the NEW context (record found under q).
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, "(require-module fikra/diff)");
    e(editor, "(require-module fikra/skills)");
    e(editor, "(fikra/thread/fikra-thread-turn-begin)");
    const shaQ = e(editor, '(fikra/checkpoint/fikra-checkpoint-capture "completion")');
    expect(shaQ.type).toBe("string");
    const refsQ = String(e(editor, `(shell-command "git for-each-ref refs/fikra/" "${realpathSync(q)}")`).value).trim();
    expect(refsQ).toContain("refs/fikra/main/1");
    // codex r4: the ± change detection (untracked signature scan) works
    // under the apostrophe root.
    writeFileSync(join(q, "new-file.txt"), "line1\nline2\n");
    const rows = e(editor, "(fikra/thread/fikra-thread-compute-changes)").value as unknown[];
    expect(Array.isArray(rows)).toBe(true);
    expect(rows.length).toBeGreaterThanOrEqual(1);
    const row0 = (rows[0] as { value: { value: unknown }[] }).value;
    expect(String(row0[0]!.value)).toContain("new-file.txt");
    // The diff viewer renders the turn's patch (git -C through the quoted
    // dir) — non-empty and names the file.
    e(editor, "(fikra/diff/fikra-turn-diff)");
    const viewerText = stripAnsi(bufferText(editor)).replace(/\u001b\[[0-9;]*m/g, "");
    expect(viewerText).toContain("new-file.txt");
    // Restore (turn-diff restore for the untracked file: the rm branch of
    // fikra-diff-restore-turn, quoted) removes it.
    e(editor, '(fikra/diff/fikra-diff-restore-turn (list "new-file.txt"))');
    expect(existsSync(join(q, "new-file.txt"))).toBe(false);
    // Skill discovery under the apostrophe root (.fikra/skills scan).
    mkdirSync(join(q, ".fikra/skills/demo"), { recursive: true });
    writeFileSync(join(q, ".fikra/skills/demo/SKILL.md"), "---\nvisibility: model\n---\nDo things.\n");
    expect(Number(e(editor, "(fikra/skills/fikra-skills-refresh)").value)).toBe(1);
  });
  // ── codex round-5 residuals (the two findings that kept #298 below the bar) ──

  test("RESIDUAL 1 (codex r5): a child created as the FIRST fikra operation inherits the parent's client context — it never reads back as a legacy record on the daemon-cwd root", async () => {
    const a = makeDir("fikra-ctx-a", true); // daemon cwd
    const b = makeDir("fikra-ctx-b", true); // the client's project
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    editor.setClientLaunchDir(b);
    // NO explicit init: the child is the very first fikra operation of the
    // session, so no thread is focused while its parent's fields are read.
    const child = String(e(editor, "(fikra/thread/fikra-thread-new)").value);
    expect(child).toBe("fix-1");
    // In memory: the parent's (main's) client context, not a null one.
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').value)).toBe(b);
    expect(e(editor, '(fikra/thread/fikra-thread-field "legacy")').type).toBe("nil");
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(b));
    // On disk: the persisted record carries the context (the single source).
    const state = JSON.parse(readFileSync(join(realpathSync(b), ".tmax/fikra/threads/fix-1/state.json"), "utf8"));
    expect(state["context-dir"]).toBe(b);
    // The consequence that mattered: AFTER A RESTART the child is the same
    // thread of the same project. (A null context used to read back as a
    // PRE-#298 record: flagged legacy, root switched to the daemon cwd A.)
    const editor2 = await createStartedEditor("");
    e(editor2, "(require-module fikra/thread)");
    editor2.setClientLaunchDir(b);
    e(editor2, "(fikra/thread/fikra-thread-init)");
    e(editor2, '(fikra/thread/fikra-thread-switch "fix-1")');
    expect(String(e(editor2, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(b));
    expect(e(editor2, '(fikra/thread/fikra-thread-field "legacy")').type).toBe("nil");
    expect(String(e(editor2, '(fikra/thread/fikra-thread-field "context-dir")').value)).toBe(b);
    expect(existsSync(join(a, ".tmax"))).toBe(false);
  });

  test("RESIDUAL 1b: with a LEGACY main on disk, a child created as the first operation inherits the legacy flag (in memory, not only after a reload)", async () => {
    const a = makeDir("fikra-ctx-a", true);
    process.chdir(a);
    // An embedded editor (no client) over a pre-#298 main record: the
    // implicit init of the first operation loads the LEGACY main.
    mkdirSync(join(a, ".tmax/fikra/threads/main"), { recursive: true });
    writeFileSync(
      join(a, ".tmax/fikra/threads/main/state.json"),
      JSON.stringify({ id: "main", backend: "claude", "turn-count": 1, status: "idle" }),
    );
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    expect(String(e(editor, "(fikra/thread/fikra-thread-new)").value)).toBe("fix-1");
    // The child IS legacy from the moment it exists: the parent's root, no
    // context stamped, the flag set (not merely nil-context-by-accident).
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(a));
    expect(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').type).toBe("nil");
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "legacy")').value)).toBe("true");
  });

  test("RESIDUAL 2 (codex r5): focusing an UNLOADED thread after a mid-session context change loads it from its ESTABLISHED root — it never mints fresh state in the new context", async () => {
    const a = makeDir("fikra-ctx-a", true); // daemon cwd
    const b = makeDir("fikra-ctx-b", true); // project B — the session's first context
    const c = makeDir("fikra-ctx-c", true); // project C — the context changes mid-session
    process.chdir(a);
    // An earlier session left thread fix-2 on disk under B, with history.
    mkdirSync(join(b, ".tmax/fikra/threads/fix-2"), { recursive: true });
    writeFileSync(
      join(b, ".tmax/fikra/threads/fix-2/state.json"),
      JSON.stringify({ id: "fix-2", "context-dir": b, backend: "claude", "turn-count": 7, status: "idle" }),
    );
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)"); // the session establishes project B
    // The list offers fix-2 (it is B's). BEFORE focusing it, the client
    // context changes: a client of project C attaches.
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-2")');
    // It is the REAL record from B — B's root, B's context, its history —
    // not a fresh state minted under C.
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(b));
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').value)).toBe(b);
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "turn-count")').value)).toBe("7");
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "id")').value)).toBe("fix-2");
    expect(existsSync(join(c, ".tmax"))).toBe(false);
    // A thread that exists under NO established root is still born in the
    // CURRENT context (unchanged behavior for a genuinely new thread).
    e(editor, '(fikra/thread/fikra-thread-switch "fix-9")');
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(c));
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').value)).toBe(c);
    // (A fresh thread's record is written on its first save; its directory exists now.)
    expect(existsSync(join(realpathSync(c), ".tmax/fikra/threads/fix-9"))).toBe(true);
  });

  test("RESIDUAL 2, precedence: the CURRENT project's own thread wins over another established project's same-named thread", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    const c = makeDir("fikra-ctx-c", true);
    process.chdir(a);
    // "fix-2" exists in BOTH projects (ids are per-project short names).
    for (const [project, turns] of [[b, 7], [c, 3]] as const) {
      mkdirSync(join(project, ".tmax/fikra/threads/fix-2"), { recursive: true });
      writeFileSync(
        join(project, ".tmax/fikra/threads/fix-2/state.json"),
        JSON.stringify({ id: "fix-2", "context-dir": project, backend: "claude", "turn-count": turns, status: "idle" }),
      );
    }
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)"); // B is established
    editor.setClientLaunchDir(c); // now in project C
    e(editor, '(fikra/thread/fikra-thread-switch "fix-2")');
    // C's fix-2 — the current project's — not B's.
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(realpathSync(c));
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "turn-count")').value)).toBe("3");
  });

  // ── the verify-gate catch on the residual-2 fix itself ──
  // A record's context-dir must always resolve to the record's own root.

  const contextAgreesWithRoot =
    '(string= (fikra/thread/fikra-root-from-context (fikra/thread/fikra-thread-field "context-dir")) (fikra/thread/fikra-thread-field "root"))';

  test("RESIDUAL 2, UNREADABLE record (verify-gate r1): a thread found under an ESTABLISHED root is never re-targeted to the current context", async () => {
    const a = makeDir("fikra-ctx-a", true); // daemon cwd
    const b = makeDir("fikra-ctx-b", true); // project B — the session's first context
    const c = makeDir("fikra-ctx-c", true); // project C — the context at the time of the switch
    process.chdir(a);
    // B's thread fix-4 exists on disk but its record cannot be read (an
    // interrupted write left it empty). It is still B's thread.
    const bRoot = realpathSync(b);
    const statePath = join(bRoot, ".tmax/fikra/threads/fix-4/state.json");
    mkdirSync(join(bRoot, ".tmax/fikra/threads/fix-4"), { recursive: true });
    writeFileSync(statePath, "");
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)"); // the session establishes project B
    editor.setClientLaunchDir(c); // now in project C
    e(editor, '(fikra/thread/fikra-thread-switch "fix-4")');
    // The recovered state belongs to the root the record was found under…
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(bRoot);
    // …so its context must resolve to that root. It used to be seeded with
    // the CURRENT context: root B, context-dir C. One save then stamped C
    // onto B's record, and the next load moved the thread to project C.
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').value)).not.toBe(c);
    expect(String(e(editor, contextAgreesWithRoot).value)).toBe("true");
    e(editor, "(fikra/thread/fikra-thread-save)");
    expect(JSON.parse(readFileSync(statePath, "utf8"))["context-dir"]).not.toBe(c);
    // After a restart, with the client back in B: fix-4 is still B's thread
    // and nothing was minted under C.
    const editor2 = await createStartedEditor("");
    e(editor2, "(require-module fikra/thread)");
    e(editor2, "(require-module fikra/threads)");
    editor2.setClientLaunchDir(b);
    e(editor2, "(fikra/thread/fikra-thread-init)");
    e(editor2, '(fikra/thread/fikra-thread-switch "fix-4")');
    expect(String(e(editor2, '(fikra/thread/fikra-thread-field "root")').value)).toBe(bRoot);
    expect(String(e(editor2, contextAgreesWithRoot).value)).toBe("true");
    expect(existsSync(join(realpathSync(c), ".tmax/fikra/threads/fix-4"))).toBe(false);
  }, 30_000);

  test("RESIDUAL 2, UNPARSEABLE record: a torn state.json under an established root recovers in place too", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    const c = makeDir("fikra-ctx-c", true);
    process.chdir(a);
    const bRoot = realpathSync(b);
    mkdirSync(join(bRoot, ".tmax/fikra/threads/fix-5"), { recursive: true });
    // Not empty — present, readable, and not JSON (the other shape that
    // makes the loader fall back to its fresh default).
    writeFileSync(join(bRoot, ".tmax/fikra/threads/fix-5/state.json"), '{"id":"fix-5","turn-count":');
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-5")');
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(bRoot);
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').value)).not.toBe(c);
    expect(String(e(editor, contextAgreesWithRoot).value)).toBe("true");
  }, 30_000);

  test("RESIDUAL 2, boundary: an UNREADABLE record under the CURRENT root still recovers in the current context", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    process.chdir(a);
    const bRoot = realpathSync(b);
    mkdirSync(join(bRoot, ".tmax/fikra/threads/fix-6"), { recursive: true });
    writeFileSync(join(bRoot, ".tmax/fikra/threads/fix-6/state.json"), "");
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, '(fikra/thread/fikra-thread-switch "fix-6")'); // no context change
    // Unchanged behavior: root and context are both the current project's,
    // and the context is the client's own directory, not a derived one.
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "root")').value)).toBe(bRoot);
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').value)).toBe(b);
    expect(String(e(editor, contextAgreesWithRoot).value)).toBe("true");
  }, 30_000);

  // ── verify-gate r2: the loader never throws on a record, and never moves one ──

  const writeRecord = (root: string, id: string, body: string): void => {
    mkdirSync(join(root, ".tmax/fikra/threads", id), { recursive: true });
    writeFileSync(join(root, ".tmax/fikra/threads", id, "state.json"), body);
  };
  const readRecord = (root: string, id: string): Record<string, unknown> =>
    JSON.parse(readFileSync(join(root, ".tmax/fikra/threads", id, "state.json"), "utf8")) as Record<string, unknown>;
  const fieldOf = (editor: Editor, key: string): string => String(e(editor, `(fikra/thread/fikra-thread-field "${key}")`).value);
  const openThreadModules = (editor: Editor): void => {
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/threads)");
  };
  // The daemon cwd (A) has its OWN fix-1; project B has a PRE-#298 fix-1 (no context-dir).
  const seedLegacyCollision = (a: string, b: string): { aRoot: string; bRoot: string } => {
    const aRoot = realpathSync(a);
    const bRoot = realpathSync(b);
    writeRecord(aRoot, "fix-1", JSON.stringify({ id: "fix-1", "context-dir": a, backend: "claude", "turn-count": 2, status: "idle" }));
    writeRecord(bRoot, "fix-1", JSON.stringify({ id: "fix-1", backend: "codex", "turn-count": 7, status: "idle" }));
    return { aRoot, bRoot };
  };

  test("LEGACY record under ANOTHER project's root (current-root path): it stays where it lives — the daemon cwd's own same-named record is never overwritten", async () => {
    const a = makeDir("fikra-ctx-a", true); // daemon cwd
    const b = makeDir("fikra-ctx-b", true); // the client's project
    process.chdir(a);
    const { aRoot, bRoot } = seedLegacyCollision(a, b);
    const editor = await createStartedEditor("");
    openThreadModules(editor);
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, '(fikra/thread/fikra-thread-switch "fix-1")');
    // Still flagged legacy and still B's thread (7 turns) — rooted where the record lives.
    // The loader used to resolve it against the CURRENT daemon cwd (A).
    expect(fieldOf(editor, "legacy")).toBe("true");
    expect(fieldOf(editor, "turn-count")).toBe("7");
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(String(e(editor, "(fikra/thread/fikra-thread-log-path)").value)).toBe(join(bRoot, ".tmax/fikra/threads/fix-1/events.jsonl"));
    e(editor, "(fikra/thread/fikra-thread-save)");
    // One save used to write B's legacy thread over A's own fix-1.
    expect(readRecord(aRoot, "fix-1")).toMatchObject({ backend: "claude", "turn-count": 2, "context-dir": a });
    expect(readRecord(bRoot, "fix-1")).toMatchObject({ backend: "codex", "turn-count": 7 });
    expect(readRecord(bRoot, "fix-1")["context-dir"] ?? null).toBeNull(); // still legacy
  }, 30_000);

  test("LEGACY record reached through the ESTABLISHED-ROOT scan: it stays under the root it was found at", async () => {
    const a = makeDir("fikra-ctx-a", true); // daemon cwd
    const b = makeDir("fikra-ctx-b", true); // the session's first context
    const c = makeDir("fikra-ctx-c", true); // the context at the time of the switch
    process.chdir(a);
    const { aRoot, bRoot } = seedLegacyCollision(a, b);
    const editor = await createStartedEditor("");
    openThreadModules(editor);
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)"); // the session establishes project B
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-1")');
    expect(fieldOf(editor, "legacy")).toBe("true");
    expect(fieldOf(editor, "turn-count")).toBe("7");
    expect(fieldOf(editor, "root")).toBe(bRoot);
    e(editor, "(fikra/thread/fikra-thread-save)");
    expect(readRecord(aRoot, "fix-1")).toMatchObject({ backend: "claude", "turn-count": 2 });
    expect(readRecord(bRoot, "fix-1")).toMatchObject({ backend: "codex", "turn-count": 7 });
    expect(existsSync(join(realpathSync(c), ".tmax"))).toBe(false);
    // Archiving it writes under its own root too.
    e(editor, "(fikra/thread/fikra-thread-archive)");
    expect(readRecord(bRoot, "fix-1")).toMatchObject({ backend: "codex", "turn-count": 7, archived: true });
    expect(readRecord(aRoot, "fix-1")).toMatchObject({ backend: "claude", "turn-count": 2 });
  }, 30_000);

  test("a state.json that is not an object (a bare number, an array) is an UNREADABLE record: it recovers in place and never throws — on either path", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    const c = makeDir("fikra-ctx-c", true);
    process.chdir(a);
    const bRoot = realpathSync(b);
    writeRecord(bRoot, "fix-3", "42");
    writeRecord(bRoot, "fix-4", "[1,2]");
    const editor = await createStartedEditor("");
    openThreadModules(editor);
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    // Current-root path. (The loader used to iterate the parsed number and throw.)
    e(editor, '(fikra/thread/fikra-thread-switch "fix-3")');
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(fieldOf(editor, "turn-count")).toBe("0");
    // Established-root path, after a context change.
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-4")');
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(fieldOf(editor, "turn-count")).toBe("0");
    // A throwing load used to leave the focused id stuck; it keeps answering.
    expect(fieldOf(editor, "id")).toBe("fix-4");
  }, 30_000);

  test("a record whose context-dir no longer exists stays under the root it was read from — it never throws", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    const c = makeDir("fikra-ctx-c", true);
    const gone = makeDir("fikra-ctx-gone"); // a context directory deleted before the load
    process.chdir(a);
    rmSync(gone, { recursive: true, force: true });
    const bRoot = realpathSync(b);
    for (const id of ["fix-5", "fix-6"]) {
      writeRecord(bRoot, id, JSON.stringify({ id, "context-dir": gone, backend: "codex", "turn-count": 7, status: "idle" }));
    }
    const editor = await createStartedEditor("");
    openThreadModules(editor);
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, '(fikra/thread/fikra-thread-switch "fix-5")'); // current-root path
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(fieldOf(editor, "turn-count")).toBe("7");
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-6")'); // established-root path
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(fieldOf(editor, "turn-count")).toBe("7");
    expect(fieldOf(editor, "id")).toBe("fix-6");
  }, 30_000);

  test("a child created as the FIRST fikra operation still inherits the session's AMBIENT backend (unchanged from before residual 1)", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    process.chdir(a);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    e(editor, "(require-module fikra/adapter)");
    e(editor, '(fikra/adapter/fikra-set-backend-forced "replay")');
    editor.setClientLaunchDir(b);
    const child = String(e(editor, "(fikra/thread/fikra-thread-new)").value);
    expect(child).toBe("fix-1");
    // The session's choice, in memory and in the record. (An implicitly initialised main
    // never chose a backend, so there is no parent field to inherit.)
    expect(fieldOf(editor, "backend")).toBe("replay");
    expect(readRecord(realpathSync(b), "fix-1")["backend"]).toBe("replay");
    // Residual 1 still holds: the client's context, not a legacy record.
    expect(fieldOf(editor, "context-dir")).toBe(b);
    expect(e(editor, '(fikra/thread/fikra-thread-field "legacy")').type).toBe("nil");
  }, 30_000);

  test("a record whose context-dir exists but is NOT a directory: it stays under the root it was read from — it never throws", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    const c = makeDir("fikra-ctx-c", true);
    process.chdir(a);
    // T-Lisp has file-exists-p but no directory predicate: this path exists.
    const notADir = join(makeDir("fikra-ctx-file"), "not-a-directory");
    writeFileSync(notADir, "x");
    const bRoot = realpathSync(b);
    for (const id of ["fix-7", "fix-8"]) {
      writeRecord(bRoot, id, JSON.stringify({ id, "context-dir": notADir, backend: "codex", "turn-count": 7, status: "idle" }));
    }
    const editor = await createStartedEditor("");
    openThreadModules(editor);
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, '(fikra/thread/fikra-thread-switch "fix-7")'); // current-root path
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(fieldOf(editor, "turn-count")).toBe("7");
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-8")'); // established-root path
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(fieldOf(editor, "id")).toBe("fix-8");
  }, 30_000);

  test("the thread list and the row loader survive records that are not objects (they do not go through fikra-thread-load)", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    const c = makeDir("fikra-ctx-c", true);
    process.chdir(a);
    const bRoot = realpathSync(b);
    writeRecord(bRoot, "fix-3", "42");
    writeRecord(bRoot, "fix-4", "[1,2]");
    writeRecord(bRoot, "fix-5", JSON.stringify({ id: "fix-5", "context-dir": b, backend: "codex", "turn-count": 3, status: "idle" }));
    const editor = await createStartedEditor("");
    openThreadModules(editor);
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    // The row loader answers nil for anything that is not an object, like an absent file.
    expect(e(editor, '(fikra/thread/fikra-thread-load-row "fix-3")').type).toBe("nil");
    expect(e(editor, '(fikra/thread/fikra-thread-load-row "fix-4")').type).toBe("nil");
    expect(e(editor, '(fikra/thread/fikra-thread-load-row "fix-5")').type).not.toBe("nil");
    // One row per thread directory: the torn ones empty, the good one intact. (The list used
    // to iterate the bare number and throw.)
    expect(String(e(editor, "(length (fikra/thread/fikra-thread-rows))").value)).toBe("4");
    const row = (id: string, key: string) =>
      String(e(editor, `(hashmap-get (car (filter (lambda (r) (string= (hashmap-get r "id") "${id}")) (fikra/thread/fikra-thread-rows))) "${key}")`).value);
    expect(row("fix-5", "backend")).toBe("codex");
    expect(row("fix-5", "turns")).toBe("3");
    expect(e(editor, '(hashmap-get (car (filter (lambda (r) (string= (hashmap-get r "id") "fix-3")) (fikra/thread/fikra-thread-rows))) "backend")').type).toBe("nil");
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    expect(stripAnsi(bufferText(editor))).toContain("fix-5");
    // After a context change and a switch to one of B's threads, the list is rooted in B
    // again and still survives its torn records.
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-5")');
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(String(e(editor, "(length (fikra/thread/fikra-thread-rows))").value)).toBe("4");
  }, 30_000);

  test("a record that cannot be read AS TEXT (invalid UTF-8, JSON cut inside a multibyte character, unreadable, a directory in its place): the list, the workflow lookup and the loader all survive it", async () => {
    const a = makeDir("fikra-ctx-a", true);
    const b = makeDir("fikra-ctx-b", true);
    const c = makeDir("fikra-ctx-c", true);
    process.chdir(a);
    const bRoot = realpathSync(b);
    // read-file-content answers nil for each of these, and json-read-from-string throws on
    // nil. (Gate r3: the row loader had no guard; the main loader's guard had no test.)
    const put = (id: string, content: Buffer): string => {
      const dir = join(bRoot, ".tmax/fikra/threads", id);
      mkdirSync(dir, { recursive: true });
      const file = join(dir, "state.json");
      writeFileSync(file, content);
      return file;
    };
    put("fix-40", Buffer.from([0xff, 0xfe]));
    // "é" cut after its first byte: valid UTF-8 JSON up to that point.
    put("fix-41", Buffer.concat([Buffer.from('{"id":"fix-41","backend":"claud'), Buffer.from([0xc3])]));
    mkdirSync(join(bRoot, ".tmax/fikra/threads/fix-42", "state.json"), { recursive: true });
    chmodSync(put("fix-43", Buffer.from("")), 0o000);
    writeRecord(bRoot, "fix-44", JSON.stringify({ id: "fix-44", "context-dir": b, backend: "codex", "turn-count": 3, workflow: "explain" }));
    const torn = ["fix-40", "fix-41", "fix-42", "fix-43"];

    const editor = await createStartedEditor("");
    openThreadModules(editor);
    e(editor, "(require-module fikra/workflow)");
    editor.setClientLaunchDir(b);
    e(editor, "(fikra/thread/fikra-thread-init)");
    // The row loader: nil for each, like an absent file.
    for (const id of torn) {
      expect(e(editor, `(fikra/thread/fikra-thread-load-row "${id}")`).type).toBe("nil");
    }
    // The list builds (main + five) and opens; the workflow lookup scans past the torn
    // records to find a label, and answers nil — not a throw — for an absent one.
    expect(String(e(editor, "(length (fikra/thread/fikra-thread-rows))").value)).toBe("6");
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    expect(stripAnsi(bufferText(editor))).toContain("fix-44");
    expect(String(e(editor, '(fikra/workflow/fikra-workflow-thread-for "explain")').value)).toBe("fix-44");
    expect(e(editor, '(fikra/workflow/fikra-workflow-thread-for "no-such-label")').type).toBe("nil");
    // The main loader, current-root path: each torn record recovers in place.
    for (const id of torn) {
      e(editor, `(fikra/thread/fikra-thread-switch "${id}")`);
      expect(fieldOf(editor, "root")).toBe(bRoot);
      expect(fieldOf(editor, "id")).toBe(id);
    }
    // …and the list still works when it is rooted in another project than the client's.
    editor.setClientLaunchDir(c);
    e(editor, '(fikra/thread/fikra-thread-switch "fix-41")'); // established-root path
    expect(fieldOf(editor, "root")).toBe(bRoot);
    expect(String(e(editor, "(length (fikra/thread/fikra-thread-rows))").value)).toBe("6");
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    expect(String(e(editor, '(fikra/workflow/fikra-workflow-thread-for "explain")').value)).toBe("fix-44");
  }, 30_000);
});

describe("#298 connect-frame handshake (production wiring)", () => {
  test("a real RemoteEditor handshake stores its cwd on the serving editor; disconnect clears it", async () => {
    const { TmaxServer } = await import("../../src/server/server.ts");
    const { RemoteEditor } = await import("../../src/editor/remote-editor.ts");
    const { testSocketPath, forceShutdown, sweepTestSockets, connectWithTimeout } = await import("../fixtures/server-test-helpers.ts");
    sweepTestSockets();
    const socketPath = testSocketPath("ctx-handshake");
    // An INJECTED editor (the server's constructor seam) so the assertion
    // reads the same instance the daemon serves through.
    const { Editor } = await import("../../src/editor/editor.ts");
    const { MockTerminal } = await import("../mocks/terminal.ts");
    const { MockFileSystem } = await import("../mocks/filesystem.ts");
    const editor = new Editor(new MockTerminal(), new MockFileSystem());
    const server = new TmaxServer(socketPath, true, editor);
    await server.start();
    const request = (id: number, method: string, params: Record<string, unknown>) =>
      JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n";
    // Poll instead of fixed sleeps (verify-gate r4 flake note): the close
    // handler runs async after socket.destroy().
    const until = async (pred: () => boolean, what: string): Promise<void> => {
      for (let i = 0; i < 200; i++) {
        if (pred()) return;
        await new Promise((r) => setTimeout(r, 25));
      }
      throw new Error(`timeout waiting for ${what}`);
    };
    try {
      const remote = new RemoteEditor(socketPath);
      await remote.start(); // connect-frame with clientCwd: process.cwd()
      expect(editor.getClientLaunchDir()).toBe(process.cwd());
      // The primitive's read of the same value is covered by the unit test
      // above (setClientLaunchDir → client-launch-dir) — this test proves
      // the WIRE: RemoteEditor handshake → daemon → serving editor.

      // #298 verify-gate r2: a client's launch dir must NOT outlive it.
      // A second client from another dir connects (last-connect-wins)...
      const otherDir = makeDir("fikra-ctx-other");
      const sock2 = await connectWithTimeout(socketPath);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("connect-frame timeout")), 10_000);
        sock2.on("data", (d) => { clearTimeout(timer); sock2.destroy(); resolve(); });
        sock2.write(request(1, "connect-frame", { clientType: "tui", clientName: "t2", clientCwd: otherDir }));
      });
      expect(editor.getClientLaunchDir()).toBe(otherDir);
      // ...then disconnects: the dir clears (nothing stale survives)...
      await until(() => editor.getClientLaunchDir() === undefined, "disconnect clear");
      // ...while a value ANOTHER client overwrote stays (guard check): the
      // first remote is still connected with process.cwd() — reconnect a
      // fresh client and confirm set/clear symmetry.
      const sock3 = await connectWithTimeout(socketPath);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("connect-frame timeout 2")), 10_000);
        sock3.on("data", (d) => { clearTimeout(timer); resolve(); });
        sock3.write(request(2, "connect-frame", { clientType: "tui", clientName: "t3", clientCwd: otherDir }));
      });
      expect(editor.getClientLaunchDir()).toBe(otherDir);
      sock3.destroy();
      await until(() => editor.getClientLaunchDir() === undefined, "sock3 disconnect clear");

      // codex r1 fix 2: two clients sharing the SAME cwd — one leaving
      // must NOT clear the other's context (value-refcounted release).
      const shared = makeDir("fikra-ctx-shared");
      const clientsOf = (srv: unknown) => (srv as unknown as { clients: Map<string, unknown> }).clients;
      const sockA = await connectWithTimeout(socketPath);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("connect-frame timeout A")), 10_000);
        sockA.on("data", (d) => { clearTimeout(timer); resolve(); });
        sockA.write(request(3, "connect-frame", { clientType: "tui", clientName: "a", clientCwd: shared }));
      });
      const sockB = await connectWithTimeout(socketPath);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("connect-frame timeout B")), 10_000);
        sockB.on("data", (d) => { clearTimeout(timer); resolve(); });
        sockB.write(request(4, "connect-frame", { clientType: "tui", clientName: "b", clientCwd: shared }));
      });
      expect(editor.getClientLaunchDir()).toBe(shared);
      sockA.destroy(); // first sharer leaves — the value SURVIVES
      // SYNCHRONIZED on the server actually processing the disconnect
      // (clients map drops A) — no fixed sleep (codex r2 fix 2).
      const countBefore = clientsOf(server).size;
      await until(() => clientsOf(server).size < countBefore, "server processed sockA close");
      expect(editor.getClientLaunchDir()).toBe(shared);
      sockB.destroy(); // last sharer leaves — now it clears
      await until(() => editor.getClientLaunchDir() === undefined, "last sharer clear");

      // codex r2 fix 2: a degenerate SAME-CONNECTION re-handshake (raw
      // JSON-RPC surface) — release-then-set keeps the refcount exact, so
      // the value still clears after ONE disconnect.
      const reSock = await connectWithTimeout(socketPath);
      const reHandshake = (id: number, cwd: string) =>
        new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`re-handshake timeout ${id}`)), 10_000);
          reSock.on("data", (d) => { clearTimeout(timer); resolve(); });
          reSock.write(request(id, "connect-frame", { clientType: "tui", clientName: "re", clientCwd: cwd }));
        });
      await reHandshake(5, shared);
      await reHandshake(6, shared); // same dir, twice, ONE connection
      expect(editor.getClientLaunchDir()).toBe(shared);
      reSock.destroy();
      await until(() => editor.getClientLaunchDir() === undefined, "re-handshake single release");
      // And a dir CHANGE mid-connection orphans no count: first dir's
      // refcount must not trap a future single client's release.
      const reSock2 = await connectWithTimeout(socketPath);
      const reHandshake2 = (id: number, cwd: string) =>
        new Promise<void>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error(`re-handshake timeout ${id}`)), 10_000);
          reSock2.on("data", (d) => { clearTimeout(timer); resolve(); });
          reSock2.write(request(id, "connect-frame", { clientType: "tui", clientName: "re2", clientCwd: cwd }));
        });
      const otherDir2 = makeDir("fikra-ctx-other2");
      await reHandshake2(7, shared);
      await reHandshake2(8, otherDir2); // dir CHANGE on one connection
      expect(editor.getClientLaunchDir()).toBe(otherDir2);
      reSock2.destroy();
      await until(() => editor.getClientLaunchDir() === undefined, "changed-dir release");
      // The orphaned first dir (shared) must clear for a future client:
      const sockC = await connectWithTimeout(socketPath);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("connect-frame timeout C")), 10_000);
        sockC.on("data", (d) => { clearTimeout(timer); resolve(); });
        sockC.write(request(9, "connect-frame", { clientType: "tui", clientName: "c", clientCwd: shared }));
      });
      expect(editor.getClientLaunchDir()).toBe(shared);
      sockC.destroy();
      await until(() => editor.getClientLaunchDir() === undefined, "orphan-free future release");
    } finally {
      await forceShutdown(server);
    }
  }, 30000);
});
