/**
 * @file fikra-thread-record-safety.test.ts
 * @description #298 — a thread record is never moved and never makes the load throw:
 *   the two findings of the grading before landing (2026-11-29), found on the parked
 *   branch after three review rounds.
 *
 *   - A readable record whose persisted `context-dir` resolves to ANOTHER project
 *     than the one it was read from: its root stayed where it was read. Before, the
 *     load re-resolved the root from that context, and the next save overwrote the
 *     other project's same-named record — the very thing the branch forbids for a
 *     legacy record.
 *   - A readable object with a field of the wrong type (`"status": 42`): the load
 *     threw (`string= requires string arguments`). Before, a persisted value was
 *     overlaid whatever its type.
 *
 *   The spec's rules: a record is never moved, and the load never throws on one.
 *
 *   Every test works in temporary git repositories under the test's TMPDIR. Each title
 *   says whether it was red before the fix ("red first") or is a guard.
 */
import { describe, expect, test, afterAll } from "bun:test";

// git init, editors and temp folders are slow when the machine is loaded: every test of
// this file has this long a timeout instead of the default.
const t = (name: string, fn: () => Promise<void>): void => test(name, { timeout: 180_000 }, fn);
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
type TLisp = { type: string; value: unknown };

const originalCwd = process.cwd();
const dirs: string[] = [];

function makeRepo(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  execFileSync("git", ["init", "-q"], { cwd: dir });
  return realpathSync(dir);
}

const e = (editor: Editor, expr: string): TLisp => executeTlisp(editor, expr) as TLisp;
const str = (editor: Editor, expr: string): string => String(e(editor, expr).value);
const record = (root: string, id = "main"): string => join(root, ".tmax/fikra/threads", id, "state.json");

/** Write a thread record where the editor would read it. */
function writeRecord(path: string, fields: Record<string, unknown>): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, JSON.stringify(fields));
}

/** The whole of a project folder as one text — every folder (an empty one too), every
 *  file by a hash of its BYTES, links by their target, the git folder included — to compare
 *  a project before and after: the fix must never write into a project other than the
 *  thread's own, and never change a file it does not own. */
function snapshot(root: string): string {
  const out: string[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
      if (entry.isDirectory()) {
        out.push(`${prefix}${entry.name}/`);
        walk(join(dir, entry.name), `${prefix}${entry.name}/`);
      } else if (entry.isSymbolicLink()) {
        out.push(`${prefix}${entry.name} -> ${readlinkSync(join(dir, entry.name))}`);
      } else {
        out.push(`${prefix}${entry.name} ${createHash("sha1").update(readFileSync(join(dir, entry.name))).digest("hex")}`);
      }
    }
  };
  walk(root, "");
  return out.join("\n");
}

/** A started editor on the daemon's cwd, serving a client whose context is CONTEXT. */
async function editorFor(context: string): Promise<Editor> {
  const editor = await createStartedEditor("");
  e(editor, "(require-module fikra/thread)");
  editor.setClientLaunchDir(context);
  return editor;
}

/** `type:value` of a field, for comparisons across two editors. */
const shown = (editor: Editor, field: string): string => {
  const v = e(editor, `(fikra/thread/fikra-thread-field "${field}")`);
  return `${v.type}:${JSON.stringify(v.value)}`;
};

afterAll(() => {
  process.chdir(originalCwd);
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe("#298: a record whose context points at another project is not moved there", () => {
  t("red first: the root stays where the record was read from; a save writes THAT record and leaves the other project's record as it was", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a"); // where the record is read from
    const b = makeRepo("fikra-rec-b"); // where its context points
    process.chdir(daemon);
    writeRecord(record(a), { id: "main", context_dir: b, "context-dir": b, "turn-count": 5, backend: "claude" });
    const sentinel = JSON.stringify({ id: "main", "context-dir": b, "turn-count": 99, backend: "pausing" });
    writeRecord(record(b), JSON.parse(sentinel));
    const before = readFileSync(record(b), "utf8");
    const treeB = snapshot(b);
    const treeDaemon = snapshot(daemon);

    const editor = await editorFor(a);
    expect(str(editor, "(fikra/thread/fikra-thread-init)").trim()).toBe("main");
    expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(a); // not B
    e(editor, "(fikra/thread/fikra-thread-save)");

    // The record that was read is the record that was written: its history is kept.
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved["turn-count"]).toBe(5);
    expect(saved.backend).toBe("claude");
    // …and the other project's own record was not touched.
    expect(readFileSync(record(b), "utf8")).toBe(before);
    expect(JSON.parse(readFileSync(record(b), "utf8"))["turn-count"]).toBe(99);
    expect(snapshot(b)).toBe(treeB); // not one file of the other project was added or changed
    expect(snapshot(daemon)).toBe(treeDaemon);
  });

  t("guard: a record whose context resolves to its own root is loaded as before", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { id: "main", "context-dir": a, "turn-count": 3 });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "turn-count")').value)).toBe("3");
    expect(e(editor, '(fikra/thread/fikra-thread-field "legacy")').type).toBe("nil");
  });
});

describe("#298: a context the editor cannot resolve — gone, or a file", () => {
  for (const [what, make] of [
    ["a directory that no longer exists", (root: string) => { const gone = join(root, "gone"); mkdirSync(gone); return gone; }],
    ["a file, not a directory", (root: string) => { const file = join(root, "a-file"); writeFileSync(file, "x"); return file; }],
  ] as const) {
    t(`guard: the context is ${what}: the record keeps its root through a save and a reload`, async () => {
      const daemon = makeRepo("fikra-rec-daemon");
      const a = makeRepo("fikra-rec-a");
      process.chdir(daemon);
      const context = make(a);
      writeRecord(record(a), { id: "main", "context-dir": context, "turn-count": 2, backend: "claude" });
      rmSync(join(a, "gone"), { recursive: true, force: true }); // the first case: gone before the load

      const editor = await editorFor(a);
      expect(str(editor, "(fikra/thread/fikra-thread-init)").trim()).toBe("main");
      expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
      expect(String(e(editor, '(fikra/thread/fikra-thread-field "turn-count")').value)).toBe("2"); // its history is intact
      e(editor, "(fikra/thread/fikra-thread-save)");
      expect(existsSync(join(daemon, ".tmax"))).toBe(false); // nothing under the daemon's cwd

      const again = await editorFor(a);
      e(again, "(fikra/thread/fikra-thread-init)");
      expect(str(again, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
      expect(String(e(again, '(fikra/thread/fikra-thread-field "turn-count")').value)).toBe("2");
      const saved = JSON.parse(readFileSync(record(a), "utf8"));
      expect(saved["turn-count"]).toBe(2);
      expect(saved.backend).toBe("claude");
    });
  }
});

describe("#298: a child created as the first operation, over a legacy main", () => {
  t("guard: it is born under the parent's root with the legacy flag, and reads back so after a reload; the legacy main stays as it was", async () => {
    // Codex, grading round 1, test gap 3: the branch's own test checks this in memory only.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    const legacyMain = JSON.stringify({ id: "main", "turn-count": 4 }); // a record from before the fix: no context-dir
    writeRecord(record(a), JSON.parse(legacyMain));
    const treeDaemon = snapshot(daemon);

    const editor = await editorFor(a);
    const id = str(editor, "(fikra/thread/fikra-thread-new)").trim(); // the very first fikra operation
    expect(id).not.toBe("");
    expect(id).not.toBe("main");
    expect(existsSync(record(a, id))).toBe(true); // born where its parent lives: not under the daemon's cwd
    expect(existsSync(join(daemon, ".tmax"))).toBe(false);
    expect(snapshot(daemon)).toBe(treeDaemon);
    // The record carries no context (the flag itself is not a persisted field: a thread
    // without a context-dir IS a legacy thread, on every load).
    const child = JSON.parse(readFileSync(record(a, id), "utf8"));
    expect(child["context-dir"] ?? null).toBe(null);
    expect(child.id).toBe(id);

    // A restart: the child reads back as the same legacy thread, under the same root.
    const again = await editorFor(a);
    expect(str(again, `(fikra/thread/fikra-thread-focus "${id}")`).trim()).toBe(id);
    expect(str(again, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
    expect(e(again, '(fikra/thread/fikra-thread-field "legacy")').value).toBe(true);
    // …and the legacy main was neither moved nor rewritten.
    expect(readFileSync(record(a), "utf8")).toBe(legacyMain);
  });
});

describe("#298: the load never throws on a readable record with a field of the wrong type", () => {
  // Each field with a value of the wrong kind on disk.
  const wrong: [string, unknown][] = [
    ["status", 42],
    ["turn-count", "many"],
    ["backend", 7],
    ["archived", "yes"],
    ["trust", "x"],
    ["workflow", 3],
    ["last-at", "yesterday"],
    ["merged-via-patch", "true"],
    ["session-id", ["a", "b"]],
  ];

  t("red first: every field of the wrong type is ignored — the default stays, and nothing throws", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    const fields: Record<string, unknown> = { id: "main", "context-dir": a };
    for (const [field, value] of wrong) fields[field] = value;
    writeRecord(record(a), fields);
    const editor = await editorFor(a);
    expect(str(editor, "(fikra/thread/fikra-thread-init)").trim()).toBe("main");
    // …and every field keeps the default a FRESH thread has.
    const fresh = await editorFor(makeRepo("fikra-rec-fresh"));
    e(fresh, "(fikra/thread/fikra-thread-init)");
    for (const [field] of wrong) {
      expect(shown(editor, field), field).toBe(shown(fresh, field));
    }
    expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
    // The editor goes on working on that thread.
    e(editor, "(fikra/thread/fikra-thread-turn-begin)");
    expect(String(e(editor, '(fikra/thread/fikra-thread-field "turn-count")').value)).toBe("1");
  });

  t("guard: the row loader hands such a record on as it is, without throwing", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a, "other"), { id: "other", "context-dir": a, status: 42, "turn-count": "many" });
    writeRecord(record(a), { id: "main", "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(() => str(editor, "(fikra/thread/fikra-thread-load-row \"other\")")).not.toThrow();
    const row = e(editor, '(fikra/thread/fikra-thread-load-row "other")');
    expect(row.type).not.toBe("nil"); // the raw record: its fields are checked where they are used
  });

  t("guard: a round trip through the editor's own save loses no field", async () => {
    // What the editor writes must read back whole: the type rule may drop a value of the
    // wrong type, never one of the right type.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    const set: [string, string][] = [
      ["backend", '"claude"'],
      ["runtime-mode", '"plan"'],
      ["worktree", '"/tmp/a-worktree"'],
      ["worktree-base", '"abc123"'],
      ["archived", "t"],
      ["merged-via-patch", "t"],
      ["trust", '(list "one")'],
      ["workflow", '"fix"'], // a label, as fikra-workflow-label-thread writes it
      ["interaction", '"plan"'],
      ["approval-allow-list", '(list (hashmap "tool" "tool-a" "scope" "s1"))'], // an entry, as fikra-pausing-remember-always writes it
    ];
    for (const [field, value] of set) e(editor, `(fikra/thread/fikra-thread-set-field "${field}" ${value})`);
    e(editor, "(fikra/thread/fikra-thread-turn-begin)");
    e(editor, '(fikra/thread/fikra-thread-turn-end "done")');
    e(editor, "(fikra/thread/fikra-thread-save)");
    // The allow list is a list of hash-maps in memory and a list of pairs after a reload
    // (its reader takes both): it is compared by what it answers, not by its representation.
    const fields = [...set.map(([f]) => f).filter((f) => f !== "approval-allow-list"), "turn-count", "status", "last-at", "context-dir", "legacy"];
    const before = fields.map((f) => shown(editor, f));
    const allowed = (ed: Editor): boolean => Boolean(e(ed, '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "tool-a" "s1")').value);
    expect(allowed(editor)).toBe(true);
    // A restart: a new editor, nothing in memory.
    const again = await editorFor(a);
    e(again, "(fikra/thread/fikra-thread-init)");
    expect(fields.map((f) => shown(again, f))).toEqual(before);
    expect(allowed(again)).toBe(true);
    expect(e(again, '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "tool-a" "other")').type).toBe("nil");
  });
});

describe("#298: the field kinds are the editor's own (grading round 2)", () => {
  t("red first: a workflow LABEL persists through a reload — the workflow lookup finds its thread again", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    const editor = await editorFor(a);
    e(editor, "(require-module fikra/workflow)");
    // What fikra-workflow-label-thread does (it is not exported): a new thread, the label
    // set on it, saved.
    const id = str(editor, "(fikra/thread/fikra-thread-new)").trim();
    e(editor, '(fikra/thread/fikra-thread-set-field "workflow" "fix")');
    e(editor, "(fikra/thread/fikra-thread-save)");
    expect(id).toMatch(/^fix-[0-9]+$/);
    expect(shown(editor, "workflow")).toBe('string:"fix"');
    // A restart: the label is what the lookup reads from the record.
    const again = await editorFor(a);
    e(again, "(require-module fikra/workflow)");
    expect(str(again, '(fikra/workflow/fikra-workflow-thread-for "fix")').trim()).toBe(id);
    // …and the loaded thread itself carries the label (in memory, not only on disk).
    expect(str(again, `(fikra/thread/fikra-thread-focus "${id}")`).trim()).toBe(id);
    expect(shown(again, "workflow")).toBe('string:"fix"');
    const saved = JSON.parse(readFileSync(record(a, id), "utf8"));
    expect(saved.workflow).toBe("fix");
  });

  t("red first: a wrong-kind workflow in an UNLOADED record does not make the workflow lookup throw", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a, "other"), { id: "other", "context-dir": a, workflow: 42, status: 7 });
    writeRecord(record(a), { id: "main", "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(require-module fikra/workflow)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(e(editor, '(fikra/workflow/fikra-workflow-thread-for "fix")').type).toBe("nil"); // no thread carries the label
    // The thread list reads the same record through the same loader.
    expect(() => e(editor, "(fikra/thread/fikra-thread-load-row \"other\")")).not.toThrow();
  });
});

describe("#298: what the editor cannot use is not erased (grading round 2)", () => {
  const wrong: Record<string, unknown> = { id: "main", status: 42, "turn-count": "many", backend: 7, archived: "yes", trust: "x", workflow: 3 };

  t("red first: a save leaves the wrong-kind values on disk as they were found, and saves what the editor changed", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...wrong, "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, "(fikra/thread/fikra-thread-turn-begin)"); // the editor changes two fields
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    for (const [field, value] of Object.entries(wrong)) {
      if (field === "turn-count" || field === "status" || field === "id") continue;
      expect(saved[field], field).toEqual(value); // as it was found: not understood, not destroyed
    }
    // …and the two the editor changed carry its own values.
    expect(saved["turn-count"]).toBe(1);
    expect(saved.status).toBe("running");
    expect(saved["context-dir"]).toBe(a);
  });

  t("red first: a field the editor sets replaces the value it could not use", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...wrong, "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, '(fikra/thread/fikra-thread-set-field "backend" "claude")');
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved.backend).toBe("claude");
    expect(saved.status).toBe(42); // still not the editor's to erase
  });
});

describe("#298: what the editor cannot use survives every writer, and a field the editor writes is written (grading round 3)", () => {
  const wrong: Record<string, unknown> = { id: "main", status: 42, backend: 7, archived: "yes", trust: "x", workflow: 3 };

  t("red first: the background writer of the session id keeps the wrong-kind values on disk", async () => {
    // A backend's session-id event writes the record from its own callback context, through
    // a second writer — not through fikra-thread-save.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...wrong, "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(str(editor, '(fikra/thread/fikra-thread-set-session-id-for "main" "sess-1")').trim()).toBe("sess-1");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved["session-id"]).toBe("sess-1"); // what it wrote
    for (const [field, value] of Object.entries(wrong)) {
      if (field === "id") continue;
      expect(saved[field], field).toEqual(value); // …and nothing else was erased
    }
  });

  t("red first: a field the editor CLEARS is cleared — setting it to nil does not bring the unusable value back", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...wrong, "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, '(fikra/thread/fikra-thread-set-field "workflow" nil)');
    e(editor, '(fikra/thread/fikra-thread-set-field "backend" nil)');
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved.workflow ?? null).toBe(null);
    expect(saved.backend ?? null).toBe(null);
    expect(saved.status).toBe(42); // untouched fields keep theirs
    expect(saved.trust).toBe("x");
  });

  t("red first: archiving a thread clears a workflow label the editor could not use", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { id: "main", "context-dir": a });
    writeRecord(record(a, "fix-1"), { id: "fix-1", "context-dir": a, workflow: 42, backend: "codex" });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(str(editor, '(fikra/thread/fikra-thread-focus "fix-1")').trim()).toBe("fix-1");
    expect(e(editor, "(fikra/thread/fikra-thread-archive)").type).not.toBe("nil");
    const saved = JSON.parse(readFileSync(record(a, "fix-1"), "utf8"));
    expect(saved.archived).toBe(true);
    expect(saved.workflow ?? null).toBe(null); // an archived workflow thread must never route again
    expect(saved.backend).toBe("codex");
  });

  t("guard: a status the editor sets, a turn it counts and a time it stamps are written — and the others kept", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...wrong, "context-dir": a, "last-at": "yesterday", "turn-count": "many" });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, "(fikra/thread/fikra-thread-turn-begin)");
    e(editor, '(fikra/thread/fikra-thread-turn-end "completed")');
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved.status).toBe("idle"); // the editor's state machine
    expect(saved["turn-count"]).toBe(1);
    expect(typeof saved["last-at"]).toBe("number");
    expect(saved.backend).toBe(7);
    expect(saved.archived).toBe("yes");
    expect(saved.trust).toBe("x");
    expect(saved.workflow).toBe(3);
  });
});

describe("#298: a context of the wrong kind (grading round 4)", () => {
  t("red first: a record whose context-dir is not a string is a legacy thread — and a save leaves that value as it was found", async () => {
    // The load flags the thread legacy and clears the seeded context (so a save can never
    // stamp today's context onto an old thread). That clearing is the load's own doing, not
    // a write of the editor: the value on disk is not the editor's to erase.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { id: "main", "context-dir": 42, "turn-count": 2, backend: 7 });
    const treeDaemon = snapshot(daemon);
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
    expect(e(editor, '(fikra/thread/fikra-thread-field "legacy")').value).toBe(true);
    expect(e(editor, '(fikra/thread/fikra-thread-field "context-dir")').type).toBe("nil"); // today's context is not stamped on it
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved["context-dir"]).toBe(42); // as it was found
    expect(saved.backend).toBe(7);
    expect(saved["turn-count"]).toBe(2);
    expect(snapshot(daemon)).toBe(treeDaemon); // the daemon's project: not one file
    // …and the next load reads the same legacy thread, under the same root.
    const again = await editorFor(a);
    e(again, "(fikra/thread/fikra-thread-init)");
    expect(str(again, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
    expect(e(again, '(fikra/thread/fikra-thread-field "legacy")').value).toBe(true);
  });
});

describe("#298: an unusable value of any JSON shape survives a save as it was found", () => {
  t("guard: an object, an array, a boolean, a number and a string are written back unchanged", async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    const shapes: Record<string, unknown> = {
      backend: { a: 1, b: ["x", 2] }, trust: { k: "v" }, status: [1, 2, 3], "turn-count": { n: 1 },
      workflow: [1], archived: 5, "last-at": { t: true }, interaction: true, "worktree-base": ["sha"],
    };
    writeRecord(record(a), { id: "main", "context-dir": a, ...shapes });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    for (const [field, value] of Object.entries(shapes)) expect(saved[field], field).toEqual(value);
  });

  t("red first: an EMPTY array is a value too — kept where the editor cannot use it, used where it can", async () => {
    // The JSON reader gives the empty list for `[]` (and for `{}`), which this Lisp's `null`
    // calls nil: it read as "absent", and the save wrote null over it.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { id: "main", "context-dir": a, backend: [], workflow: [], status: [], "turn-count": [], trust: [] });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(e(editor, '(fikra/thread/fikra-thread-field "backend")').type).toBe("nil"); // not used
    expect(e(editor, '(fikra/thread/fikra-thread-field "trust")').type).toBe("list"); // of its kind: used
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved.backend).toEqual([]); // as it was found
    expect(saved.workflow).toEqual([]);
    expect(saved.status).toEqual([]);
    expect(saved["turn-count"]).toEqual([]);
    expect(saved.trust).toEqual([]);
  });
});

describe("#298: the kind of a list is the kind of its entries too", () => {
  t("red first: a trust list whose entries are not strings is not used — the trust query does not throw — and stays on disk", async () => {
    // The trust list is read with string= on every entry: a number in it would throw later,
    // outside the load. Its kind is "a list of strings", not "a list".
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { id: "main", "context-dir": a, trust: [1, 2], "approval-allow-list": [1, { tool: 3 }] });
    const editor = await editorFor(a);
    e(editor, "(require-module fikra/modes)");
    e(editor, "(require-module fikra/backend-pausing)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(e(editor, '(fikra/modes/fikra-trust-has-p "x")').type).toBe("nil"); // not used, and no throw
    // …and the editor can still add to the trust list, on the default.
    e(editor, '(fikra/modes/fikra-trust-add "edit")');
    expect(e(editor, '(fikra/modes/fikra-trust-has-p "edit")').value).toBe(true);
    // The allow list reads its entries tolerantly by design (a hash-map or a reloaded pair list).
    expect(e(editor, '(fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "s")').type).toBe("nil");
    e(editor, "(fikra/thread/fikra-thread-save)");
    const saved = JSON.parse(readFileSync(record(a), "utf8"));
    expect(saved.trust).toEqual(["edit"]); // the editor wrote the field: its value now
    expect(saved["approval-allow-list"]).toEqual([1, { tool: 3 }]); // used as it is, saved as it was
  });
});

/** Calls that READ a thread's fields — the editor's own readers, each through its exported name. */
const READERS: [string, string][] = [
  ["status", "(require-module fikra/thread) (fikra/thread/fikra-thread-status)"],
  ["turn-count", "(require-module fikra/thread) (fikra/thread/fikra-thread-turn-count)"],
  ["session-id", "(require-module fikra/thread) (fikra/thread/fikra-thread-session-id)"],
  ["log path", "(require-module fikra/thread) (fikra/thread/fikra-thread-log-path)"],
  ["row of the other thread", '(require-module fikra/thread) (fikra/thread/fikra-thread-load-row "other")'],
  ["the thread list", "(require-module fikra/threads) (fikra/threads/fikra-threads-render)"],
  ["the thread list's time", '(require-module fikra/threads) (fikra/threads/fikra-threads-last-ago (fikra/thread/fikra-thread-field "last-at"))'],
  ["the workflow lookup", '(require-module fikra/workflow) (fikra/workflow/fikra-workflow-thread-for "fix")'],
  ["the trust query", '(require-module fikra/modes) (fikra/modes/fikra-trust-has-p "x")'],
  ["the runtime mode", "(require-module fikra/modes) (fikra/modes/fikra-runtime-mode)"],
  ["the effective mode", "(require-module fikra/modes) (fikra/modes/fikra-effective-mode)"],
  ["the mode lighter", "(require-module fikra/modes) (fikra/modes/fikra-refresh-mode-lighter)"],
  ["the allow list", '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "s")'],
  ["the worktree", "(require-module fikra/worktree) (fikra/worktree/fikra-worktree-path) (fikra/worktree/fikra-worktree-active-p)"],
  ["the last turn", "(require-module fikra/thread) (fikra/thread/fikra-thread-compute-changes)"],
];

/** Every persisted field of a thread record. */
const FIELDS = ["backend", "session-id", "runtime-mode", "worktree", "worktree-base", "archived", "interaction", "workflow", "turn-count", "context-dir", "last-at", "merged-via-patch", "status", "trust"];

/** What the editor's own JSON reader and writer make of a JSON text: read, then written
 *  again. A save writes a value as this writer writes what it read — that is the reference
 *  for "the value is as it was". (The reader gives one value to several shapes: an empty
 *  object and an empty array; an object and a list of pairs. A scalar is itself.) */
function asTheEditorWritesIt(editor: Editor, shape: unknown): unknown {
  if (shape === null || typeof shape !== "object") return shape;
  const dir = mkdtempSync(join(tmpdir(), "fikra-rec-json-"));
  dirs.push(dir);
  const file = join(dir, "value.json");
  writeFileSync(file, JSON.stringify(shape));
  return JSON.parse(str(editor, `(json-encode (json-read-from-string (read-file-content "${file}")))`));
}

/** Whether SHAPE is a value of a field's kind (the loader's table, read from the JSON side).
 *  A value of another kind is not used, and is kept for the save. */
const KINDS: Record<string, (shape: unknown) => boolean> = {
  backend: (v) => typeof v === "string",
  "session-id": (v) => typeof v === "string",
  "runtime-mode": (v) => typeof v === "string",
  worktree: (v) => typeof v === "string",
  "worktree-base": (v) => typeof v === "string",
  archived: (v) => v === true,
  interaction: (v) => typeof v === "string",
  workflow: (v) => typeof v === "string",
  "turn-count": (v) => typeof v === "number",
  "last-at": (v) => typeof v === "number",
  "merged-via-patch": (v) => v === true,
  status: (v) => typeof v === "string",
  trust: (v) => (Array.isArray(v) ? v.every((x) => typeof x === "string") : JSON.stringify(v) === "{}"), // {} reads as []
  "context-dir": (v) => typeof v === "string",
};
// What JSON null leaves on disk: the field's default.
const DEFAULTS: Record<string, unknown> = { "turn-count": 0, status: "idle", trust: [] };

describe("#298: every field, every JSON shape — through the editor's own readers (grading rounds 5 and 6)", () => {
  const shapes: unknown[] = [
    null, false, true, 0, 1.5, -3, "", "x",
    [], [1], ["a"], [[]], [{}],
    ["a", 1], [["a", 1]], [[["a", 1]]], // a pair, a list of one pair, a list of one list of one pair
    {}, { k: 1 }, { k: [1, { j: 2 }] },
  ];
  for (const shape of shapes) {
    t(`guard: every field = ${JSON.stringify(shape)} — no reader throws; a value of another kind is kept and written as it was read`, async () => {
      // ONE record with every field set to the shape (and the same in a thread that is not
      // loaded this session, whose row goes through the row loader). Each field is judged
      // on its own.
      const daemon = makeRepo("fikra-rec-daemon");
      const a = makeRepo("fikra-rec-a");
      process.chdir(daemon);
      const fields = Object.fromEntries(FIELDS.map((f) => [f, shape]));
      writeRecord(record(a), { id: "main", ...fields });
      writeRecord(record(a, "other"), { id: "other", ...fields });
      const editor = await editorFor(a);
      expect(str(editor, "(fikra/thread/fikra-thread-init)").trim()).toBe("main");
      for (const [what, form] of READERS) e(editor, form); // a throw fails the test with the form in its message
      const unused = (field: string): boolean => !["nil"].includes(e(editor, `(if (fikra/thread/fikra-thread-field "#unusable") (hashmap-get (fikra/thread/fikra-thread-field "#unusable") "${field}") nil)`).type);
      e(editor, "(fikra/thread/fikra-thread-save)");
      const savedFile = JSON.parse(readFileSync(record(a), "utf8")) as Record<string, unknown>;
      const asRead = asTheEditorWritesIt(editor, shape);
      for (const field of FIELDS) {
        const label = `${field} = ${JSON.stringify(shape)}`;
        // A value of the field's kind is used; one of another kind is kept for the save.
        // (An empty context is of its kind — a string — but reads as "no context".)
        const rightKind = KINDS[field]!(shape);
        expect(unused(field), `${label} ${rightKind ? "is of the field's kind: used" : "is of another kind: kept"}`).toBe(shape !== null && !rightKind && !(field === "context-dir" && shape === ""));
        // …and what is on disk: JSON null leaves the default; otherwise the value as the
        // editor's own writer writes what it read — except an empty context, which is
        // written as no context, like an absent one.
        const expected = shape === null ? (DEFAULTS[field] ?? null) : field === "context-dir" && shape === "" ? null : asRead;
        expect(savedFile[field] ?? null, label).toEqual(expected);
      }
    });
  }

  t("red first (round 6): the allow list — an entry that is not a list of string-keyed pairs is not used, and stays on disk", async () => {
    // The reader takes each entry as a hash-map (in memory) or as a list of (key value)
    // pairs (after a reload); a pair's key is compared with string=.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    const malformed = [[[1, 2]], [[[1, 2]]], [[1, "x"]], [1], ["tool"], [["tool"]], [["tool", "x", "y"]], [[{}]], [{ tool: ["deep"] }]];
    const real = [[[["tool", "t"], ["scope", "s"]]]]; // a real entry as it reads after a reload: {"tool": "t", "scope": "s"}
    for (const shape of [...malformed, ...real]) {
      writeRecord(record(a), { id: "main", "context-dir": a, "approval-allow-list": shape });
      const editor = await editorFor(a);
      e(editor, "(require-module fikra/backend-pausing)");
      e(editor, "(fikra/thread/fikra-thread-init)");
      // No throw; a real entry is found by the lookup, a malformed one is not.
      const hit = e(editor, '(fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "s")');
      expect(hit.type, JSON.stringify(shape)).toBe(malformed.includes(shape) ? "nil" : "boolean");
      e(editor, "(fikra/thread/fikra-thread-save)");
      expect(JSON.parse(readFileSync(record(a), "utf8"))["approval-allow-list"], JSON.stringify(shape)).toEqual(asTheEditorWritesIt(editor, shape));
    }
  });

  t("guard: registry order decides between two established roots (the spec's lookup order)", async () => {
    // The same unloaded thread id exists under TWO roots this session established, and not
    // under the current one: the root established FIRST wins.
    const daemon = makeRepo("fikra-rec-daemon");
    const first = makeRepo("fikra-rec-first");
    const second = makeRepo("fikra-rec-second");
    const now = makeRepo("fikra-rec-now");
    process.chdir(daemon);
    writeRecord(record(first, "later"), { id: "later", "context-dir": first, backend: "first" });
    writeRecord(record(second, "later"), { id: "later", "context-dir": second, backend: "second" });
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    editor.setClientLaunchDir(first);
    e(editor, '(fikra/thread/fikra-thread-focus "one")'); // establishes the first root
    editor.setClientLaunchDir(second);
    e(editor, '(fikra/thread/fikra-thread-focus "two")'); // …then the second
    editor.setClientLaunchDir(now);
    e(editor, '(fikra/thread/fikra-thread-focus "later")'); // not under NOW: looked up under the established roots
    expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(first);
    expect(str(editor, '(fikra/thread/fikra-thread-field "backend")')).toBe("first");
    expect(existsSync(join(now, ".tmax"))).toBe(false); // nothing was born under the current context
  });
});
