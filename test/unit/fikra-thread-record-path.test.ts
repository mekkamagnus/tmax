/**
 * @file fikra-thread-record-path.test.ts
 * @description #298 — THE END (SPEC-298, "The end: the door takes the path"): the failing
 *   tests of the part that waits for the door of the gate.
 *
 *   THE USER'S DECISION (2026-11-30): "the validator takes the path itself and one reading
 *   tells absence from an unreadable record". 298 waits for the primitive the gate builds;
 *   nothing of this part is built until it is on main. These tests are written first and
 *   are RED at this commit, each for its own reason:
 *
 *   - `fikra-thread-record-open` takes the TEXT of a record today, not its path: handed a
 *     path, it reads the path as a text, finds no JSON in it, and answers nil. So every
 *     test that asks the door about a PATH gets nil where the end asks usable, unusable,
 *     absent or unreadable. The guards at the end show the door still answers rightly on
 *     the TEXT: the validation itself is not what these tests ask for. One test passes at
 *     this commit for the wrong reason and says so in its title ("a text that holds no
 *     record is no record": a path is no JSON, so the answer is nil today too).
 *   - Above the door, `file-exists-p` (src/tlisp/core/fikra/thread.tlisp: the load, the row
 *     loader, the root lookup, the free id) answers false for a record the editor cannot
 *     see as well as for one that is not there. A thread whose record sits in a folder that
 *     cannot be searched is taken for a thread without a record: fresh state, a new root,
 *     a new thread on that id — and the next write changes or adds a record.
 *
 *   Every test works in temporary git repositories under the test's TMPDIR.
 */
import { describe, expect, test, afterAll } from "bun:test";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
type TLisp = { type: string; value: unknown };

// git init, editors and temp folders are slow when the machine is loaded.
const t = (name: string, body: () => Promise<void>): void => test(name, { timeout: 180_000 }, body);

const originalCwd = process.cwd();
const dirs: string[] = [];

function makeRepo(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  execFileSync("git", ["init", "-q"], { cwd: dir });
  return realpathSync(dir); // the editor answers a root by its real name (/private/var on macOS)
}

const e = (editor: Editor, expr: string): TLisp => executeTlisp(editor, expr) as TLisp;
const str = (editor: Editor, expr: string): string => String(e(editor, expr).value);
const record = (root: string, id = "main"): string => join(root, ".tmax/fikra/threads", id, "state.json");
const threadDir = (root: string, id = "main"): string => join(root, ".tmax/fikra/threads", id);

/** A usable record: every field present with a value of its shape. */
const CONTROLS: Record<string, unknown> = {
  "approval-allow-list": [[["tool", "t"], ["scope", "s"]]],
  backend: "claude",
  "session-id": "sess-1",
  "runtime-mode": "plan",
  trust: ["edit"],
  worktree: "/tmp/a-worktree",
  "merged-via-patch": true,
  "worktree-base": "abc123",
  archived: false,
  interaction: "plan",
  workflow: "fix",
  "turn-count": 7,
  "last-at": 1700000000000,
  status: "idle",
};

function writeText(path: string, text: string): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
}

/** A started editor on the daemon's cwd, serving a client whose context is CONTEXT. */
async function editorFor(context: string): Promise<Editor> {
  const editor = await createStartedEditor("");
  e(editor, "(require-module fikra/thread)");
  editor.setClientLaunchDir(context);
  return editor;
}

/** What the door answers of a PATH, as one word: usable, unusable, absent, unreadable — or
 *  null for nil (no record). */
function door(editor: Editor, path: string): string | null {
  const answer = e(editor, `(fikra/thread/fikra-thread-record-open "${path}")`);
  if (answer.type === "nil") return null;
  const first = (answer.value as TLisp[])[0]!;
  return String(first.value);
}

/** Every writer of a record: the save, the session-id writer (for the focused thread and
 *  by id), a field set and saved, a turn and a save. */
const WRITERS = [
  "(require-module fikra/thread) (fikra/thread/fikra-thread-save)",
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-session-id "sess-9")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-session-id-for "main" "sess-8")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-field "backend" "codex") (fikra/thread/fikra-thread-save)',
  "(require-module fikra/thread) (fikra/thread/fikra-thread-turn-begin) (fikra/thread/fikra-thread-turn-end) (fikra/thread/fikra-thread-save)",
];

const isUnusable = (editor: Editor): unknown => e(editor, '(fikra/thread/fikra-thread-field "unusable")').value;

afterAll(() => {
  process.chdir(originalCwd);
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe("#298 — the end: the door takes the path", () => {
  // ── E1. THE DOOR TAKES THE PATH ──────────────────────────────────────

  t("red first — THE DOOR TAKES THE PATH: a sound record at that path is usable, with its fields", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a }));
    const editor = await editorFor(a);
    // Before: the door reads its argument as a TEXT, and a path is no JSON: nil.
    expect(door(editor, record(a)), "the door answers of the PATH").toBe("usable");
  });

  t("red first — THE DOOR TAKES THE PATH: a record whose status is no state of the machine is unusable — the status is not any string", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a, status: "paused" }));
    const before = readFileSync(record(a), "utf8");
    const editor = await editorFor(a);
    expect(door(editor, record(a)), "the door answers of the PATH").toBe("unusable");
    expect(readFileSync(record(a), "utf8")).toBe(before);
  });

  t("red first — THE DOOR TAKES THE PATH: one reading, one description — a repeated key inside an entry is unusable in either form of the record; a key twice under an unknown field changes nothing", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    const editor = await editorFor(a);
    // An object-form record whose entry repeats a key (written as raw text: no writer of
    // objects can write a key twice).
    writeText(record(a), '{"approval-allow-list":[{"tool":"a","tool":"b"}],"backend":"claude","session-id":"sess-1","runtime-mode":"plan","trust":["edit"],"worktree":"/tmp/a-worktree","merged-via-patch":true,"worktree-base":"abc123","archived":false,"interaction":"plan","workflow":"fix","turn-count":7,"last-at":1700000000000,"status":"idle","id":"main","context-dir":' + JSON.stringify(a) + '}');
    expect(readFileSync(record(a), "utf8"), "the record on disk holds the repeated key").toContain('"approval-allow-list":[{"tool":"a","tool":"b"}]');
    expect(door(editor, record(a)), "an object-form record, a key twice in an entry").toBe("unusable");
    // The same record as an array of pairs (round 8: this form was taken, and the entry rewritten).
    writeText(record(a), JSON.stringify([["id", "main"], ["context-dir", a], ["approval-allow-list", [[["tool", "a"], ["tool", "b"]]]]]));
    expect(door(editor, record(a)), "an array-of-pairs record, a key twice in an entry").toBe("unusable");
    // A key twice under a field the editor does not know is that field's business.
    writeText(record(a), '{"id":"main","context-dir":' + JSON.stringify(a) + ',"unknown":{"backend":1,"backend":2}}');
    expect(door(editor, record(a)), "a key twice under an unknown field").toBe("usable");
  });

  // This one passes at THIS commit for the wrong reason: handed a path, the door reads the
  // path as a text, finds no JSON and answers nil — the answer this test expects of a text
  // that holds no record. It is kept as the statement of what "no record" means at the
  // door that reads the file, beside the tests that tell it from "unreadable".
  t("guard until the door reads the path — a text that holds no record is no record: not JSON, or a text that holds no object", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    const editor = await editorFor(a);
    for (const [what, text] of [["not JSON", "not a record"], ["an empty object", "{}"], ["an empty array", "[]"], ["a bare value", "42"]] as const) {
      writeText(record(a), text);
      expect(door(editor, record(a)), what).toBeNull();
    }
  });

  // ── E4. ONE READING TELLS ABSENCE FROM AN UNREADABLE RECORD ─────────

  t("red first — ONE READING: a path with SURELY nothing at it is absent", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    const editor = await editorFor(a);
    expect(door(editor, record(a)), "nothing was ever written there").toBe("absent");
    // The folder is there, and the name of the record is not among its entries.
    mkdirSync(threadDir(a), { recursive: true });
    expect(door(editor, record(a)), "the folder is listed and holds no such entry").toBe("absent");
  });

  t("red first — ONE READING: a sound record inside a folder that cannot be searched is unreadable — never absent", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a }));
    const before = readFileSync(record(a), "utf8");
    const editor = await editorFor(a);
    chmodSync(threadDir(a), 0o000);
    try {
      expect(door(editor, record(a)), "the folder cannot be listed").toBe("unreadable");
    } finally {
      chmodSync(threadDir(a), 0o755);
    }
    expect(readFileSync(record(a), "utf8")).toBe(before);
  });

  t("red first — ONE READING: a file where a folder should be is unreadable — never absent", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    mkdirSync(join(a, ".tmax/fikra/threads"), { recursive: true });
    writeFileSync(threadDir(a), "a file where the thread's folder should be");
    const editor = await editorFor(a);
    expect(door(editor, record(a)), "a file stands where a folder should").toBe("unreadable");
  });

  t("red first — ONE READING: a dangling link at the record's name is unreadable — an entry is there", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    mkdirSync(threadDir(a), { recursive: true });
    symlinkSync("a-record-that-is-not-there.json", record(a));
    const editor = await editorFor(a);
    expect(door(editor, record(a)), "a link that cannot be followed").toBe("unreadable");
  });

  t("red first — ONE READING: a sound record in a file the editor may not read is unusable — it is not absent, and it stays", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a }));
    const editor = await editorFor(a);
    chmodSync(record(a), 0o000);
    try {
      expect(door(editor, record(a)), "the text could not be obtained").toBe("unusable");
    } finally {
      chmodSync(record(a), 0o644);
    }
  });

  // ── THE FINDING OF ROUND 10, ON THE REAL PATHS ───────────────────────

  t("red first — THE FINDING OF ROUND 10, the current root: a thread whose record is behind a folder that cannot be searched is UNUSABLE, not a thread without a record; after the access is restored, no writer changes the record", async () => {
    const daemon = makeRepo("fikra-path-daemon");
    const a = makeRepo("fikra-path-a");
    process.chdir(daemon);
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a }));
    const before = readFileSync(record(a), "utf8");
    const editor = await editorFor(a);
    chmodSync(threadDir(a), 0o000);
    try {
      e(editor, "(fikra/thread/fikra-thread-init)");
      // Before: file-exists-p answered false; the thread began fresh, with turn-count 0.
      expect(isUnusable(editor), "the thread is unusable: the editor could not read its record").toBe(true);
      expect(str(editor, '(fikra/thread/fikra-thread-field "root")'), "it stays where its record lives").toBe(a);
    } finally {
      chmodSync(threadDir(a), 0o755);
    }
    for (const writer of WRITERS) e(editor, writer);
    expect(readFileSync(record(a), "utf8"), "the record, byte for byte").toBe(before);
  });

  t("red first — THE FINDING OF ROUND 10, an established root: the root lookup does not fall through to another root over a record it cannot read; the thread is unusable there, and nothing is written under either root", async () => {
    const daemon = makeRepo("fikra-path-daemon");
    const a = makeRepo("fikra-path-a"); // the client's context now
    const b = makeRepo("fikra-path-b"); // a root the session established, where the record lives
    process.chdir(daemon);
    writeText(record(b, "seed"), JSON.stringify({ ...CONTROLS, id: "seed", "context-dir": b }));
    writeText(record(b), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": b }));
    const before = readFileSync(record(b), "utf8");
    const editor = await editorFor(b);
    e(editor, '(fikra/thread/fikra-thread-focus "seed")'); // B is established by its thread
    editor.setClientLaunchDir(a);
    chmodSync(threadDir(b), 0o000);
    try {
      e(editor, '(fikra/thread/fikra-thread-focus "main")');
      // Before: the lookup skipped B (file-exists-p: false) and made a fresh thread under A.
      expect(str(editor, '(fikra/thread/fikra-thread-field "root")'), "no fall-through: the thread stays at the root its record lives under").toBe(b);
      expect(isUnusable(editor), "unusable").toBe(true);
    } finally {
      chmodSync(threadDir(b), 0o755);
    }
    for (const writer of WRITERS) e(editor, writer);
    expect(readFileSync(record(b), "utf8"), "the record, byte for byte").toBe(before);
    expect(existsSync(record(a)), "no record of it is made under the other root").toBe(false);
  });

  t("red first — THE FINDING OF ROUND 10, a candidate that is not free: fikra-thread-new does not take an id whose record is behind a folder that cannot be searched", async () => {
    const daemon = makeRepo("fikra-path-daemon");
    const a = makeRepo("fikra-path-a");
    process.chdir(daemon);
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a }));
    writeText(record(a, "fix-1"), JSON.stringify({ ...CONTROLS, id: "fix-1", "context-dir": a, "turn-count": 3 }));
    writeText(join(threadDir(a, "fix-1"), "events.jsonl"), '{"kind":"turn-start"}\n');
    const before = readFileSync(record(a, "fix-1"), "utf8");
    const eventsBefore = readFileSync(join(threadDir(a, "fix-1"), "events.jsonl"), "utf8");
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    chmodSync(threadDir(a, "fix-1"), 0o000);
    let id = "";
    let threw = "";
    try {
      id = str(editor, "(fikra/thread/fikra-thread-new)").trim();
    } catch (error) {
      threw = String(error).slice(0, 200);
    } finally {
      chmodSync(threadDir(a, "fix-1"), 0o755);
    }
    // Before: fix-1 was taken for free (file-exists-p: false), loaded, wired — and its
    // save threw on the closed folder (EACCES). Had the folder been open to the editor
    // but the record hidden another way, the record would have been replaced.
    expect(threw, "no throw: the uncertain candidate is not loaded, wired or saved").toBe("");
    expect(id, "the new thread is not given the uncertain id").not.toBe("fix-1");
    expect(readFileSync(record(a, "fix-1"), "utf8"), "that record, byte for byte").toBe(before);
    expect(readFileSync(join(threadDir(a, "fix-1"), "events.jsonl"), "utf8"), "that event log, byte for byte").toBe(eventsBefore);
  });

  // ── GUARDS: what holds today and must keep holding ──────────────────

  t("guard: on the TEXT the door answers as it does today — the same records, the same answers", async () => {
    const a = makeRepo("fikra-path-a");
    process.chdir(a);
    const editor = await editorFor(a);
    const textDoor = (path: string): string | null => {
      const answer = e(editor, `(fikra/thread/fikra-thread-record-open (read-file-content "${path}"))`);
      if (answer.type === "nil") return null;
      return String(((answer.value as TLisp[])[0]!).value);
    };
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a }));
    expect(textDoor(record(a))).toBe("usable");
    writeText(record(a), JSON.stringify({ ...CONTROLS, id: "main", "context-dir": a, status: "paused" }));
    expect(textDoor(record(a)), "the status is not any string").toBe("unusable");
    writeText(record(a), JSON.stringify([["id", "main"], ["context-dir", a], ["approval-allow-list", [[["tool", "a"], ["tool", "b"]]]]]));
    expect(textDoor(record(a)), "a key twice in an entry, as an array of pairs").toBe("unusable");
    writeText(record(a), "not a record");
    expect(textDoor(record(a))).toBeNull();
  });

  t("guard: a record that IS there and can be read is loaded whole under the current root, and the row loader gives its fields", async () => {
    const daemon = makeRepo("fikra-path-daemon");
    const a = makeRepo("fikra-path-a");
    process.chdir(daemon);
    writeText(record(a, "other"), JSON.stringify({ ...CONTROLS, id: "other", "context-dir": a }));
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(e(editor, '(fikra/thread/fikra-thread-field "unusable")').type, "a usable record is not unusable").toBe("nil");
    expect(e(editor, '(require-module fikra/thread) (fikra/thread/fikra-thread-load-row "other")').type, "the row loader").toBe("list");
  });
});
