/**
 * @file fikra-thread-record-safety.test.ts
 * @description #298 — a thread record is checked at ONE door, no reader of a record
 *   ever throws on it, and a record is never moved.
 *
 *   THE USER'S DECISION (2026-11-29), after six grading rounds that each found the next
 *   field of the wrong kind reaching a reader:
 *   - R1 ONE VALIDATOR AT ONE DOOR. Every thread record passes through ONE function
 *     when it enters the editor — the loader, the row loader, the archive lookup —
 *     which checks the whole record against ONE table: each field, with the shapes it
 *     may have. A record that fails is refused as unusable and preserved as it is. No
 *     reader reads a field the validator has not checked.
 *   - R2 TOTAL ACCESSORS. A function that reads a field returns no value for a wrong
 *     kind instead of throwing.
 *   - R3 THE MATRIX AS A TEST, before the grader: every field against every wrong
 *     shape, for each door through which a record enters. It never throws and never
 *     moves a record.
 *
 *   WHAT THE T-LISP READER CANNOT TELL APART (read from src/editor/tlisp-api.ts):
 *   - an empty object and an empty array both read as the empty list. The validator
 *     cannot refuse one and take the other: the empty list is a VALUE of the two list
 *     fields (trust, the allow list) and is refused for every other field;
 *   - an object and an array of two-element arrays whose first element is a string
 *     read the same (a list of pairs). An allow-list entry written as an object and one
 *     written as such an array are both taken — when every key and every value of the
 *     entry is a string; a value of another kind inside an entry is refused at the door
 *     like any other field;
 *   - JSON null reads as nil, like an absent field: no value, never refused;
 *   - JSON false is a value of its own (false, not nil): the validator refuses it
 *     everywhere but the flag fields. There, and for the strings "true" and "false", it
 *     hands the flag on as the editor holds it: t or nil.
 *   - a key that is written TWICE never reaches the tree as two values: the reader
 *     parses with JSON.parse, which keeps the last. A hand-written array of pairs does
 *     carry both. So the door takes the TEXT, asks `json-duplicate-keys` which keys are
 *     written twice and under which field, and then walks every pair of the tree: a key
 *     twice under a field the editor knows refuses the whole record, in the record or
 *     inside an allow-list entry. Under a field the editor does not know it changes
 *     nothing (that field is neither read nor refused).
 *
 *   THE DOORS a record enters through, each run by this file: the door itself
 *   (`fikra-thread-record-open`) on the validator's every case; the loader (init); the
 *   lazy load of a thread not loaded this session, under a root the session established;
 *   the row loader (the thread list, the workflow lookup); the archive lookup; and the
 *   writers that follow them (the save, the session-id writer, the archive). The setters
 *   of a live state are covered too: they apply the same table and the same conversion
 *   of a flag.
 *
 *   RED FIRST. At the commit before the door (5e644950) 45 of the first 50 tests of this
 *   file fail; the five that passed there are guards of what already held: the usable
 *   record, the root rule of the issue, a context that is gone or a file, a child of a
 *   legacy main, and the lookup order. The 12 tests of grading round 7 (a field twice;
 *   one conversion for a flag; the reader of an entry; the archive lookup by live state)
 *   fail at the commit that round graded (d5d73ad1) and pass with its fix. 62 tests.
 *
 *   And what this Lisp does (read from the interpreter): `string=` throws on anything
 *   but two strings; `car`, `cdr` and `length` throw on a non-list (`length` on nil
 *   too); `dolist` throws on anything that is not a list, nil included; the empty list
 *   is truthy but `null`; `concat` never throws.
 *
 *   Every test works in temporary git repositories under the test's TMPDIR. Each title
 *   says whether it was red before its fix ("red first") or is a guard.
 */
import { describe, expect, test, afterAll } from "bun:test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createStartedEditor, executeTlisp } from "../helpers/editor-fixture.ts";

type Editor = Awaited<ReturnType<typeof createStartedEditor>>;
type TLisp = { type: string; value: unknown };

// git init, editors and temp folders are slow when the machine is loaded: every test of
// this file has this long a timeout instead of the default.
const t = (name: string, first: number | (() => Promise<void>), second?: () => Promise<void>): void =>
  test(name, { timeout: typeof first === "number" ? first : 180_000 }, typeof first === "number" ? second! : first);

const originalCwd = process.cwd();
const dirs: string[] = [];

function makeRepo(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  execFileSync("git", ["init", "-q"], { cwd: dir });
  return realpathSync(dir);
}
function makeDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  dirs.push(dir);
  return dir;
}

const e = (editor: Editor, expr: string): TLisp => executeTlisp(editor, expr) as TLisp;
const str = (editor: Editor, expr: string): string => String(e(editor, expr).value);
const record = (root: string, id = "main"): string => join(root, ".tmax/fikra/threads", id, "state.json");

/** A T-Lisp value as JSON sees it (a list is an array; nil is null). */
const json = (v: TLisp): unknown => {
  if (v.type === "nil") return null;
  if (v.type === "list") return (v.value as TLisp[]).map(json);
  if (v.type === "boolean") return Boolean(v.value);
  return v.value;
};

/** Write a file where the editor would read a thread record, as raw text (a record
 *  with a field twice cannot come from a writer of objects). */
function writeText(path: string, text: string): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
}

/** Write a thread record where the editor would read it. */
function writeRecord(path: string, fields: Record<string, unknown>): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, JSON.stringify(fields));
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

/** The whole of a project folder as one text — every folder (an empty one too), every
 *  file by a hash of its BYTES, links by their target, the git folder included. */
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

/** What the editor's own JSON reader and writer make of a JSON text: read, then written
 *  again. The reader gives one value to several shapes (an empty object and an empty
 *  array; an object and a list of pairs), and the writer chooses one of them. */
function asTheEditorWritesIt(editor: Editor, shape: unknown): unknown {
  if (shape === null || typeof shape !== "object") return shape;
  const file = join(makeDir("fikra-rec-json-"), "value.json");
  writeFileSync(file, JSON.stringify(shape));
  return JSON.parse(str(editor, `(json-encode (json-read-from-string (read-file-content "${file}")))`));
}

afterAll(() => {
  process.chdir(originalCwd);
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

// ── the table, read from the JSON side ──────────────────────────────────

/** Every field of a thread record: the rows of the validator's table. */
const FIELDS = ["id", "context-dir", "approval-allow-list", "backend", "session-id", "runtime-mode", "trust", "worktree", "merged-via-patch", "worktree-base", "archived", "interaction", "workflow", "turn-count", "last-at", "status"];

/** A usable record: every field present with a value of its shape. */
const CONTROLS: Record<string, unknown> = {
  id: "main",
  "context-dir": "CONTEXT", // the test's own folder
  "approval-allow-list": [[["tool", "t"], ["scope", "s"]]], // reads as [{"tool": "t", "scope": "s"}]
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

type Json = null | boolean | number | string | Json[] | [string, Json][];

/** What the T-Lisp JSON reader makes of a JSON value: null → nil; an object → a list of
 *  (key value) pairs; an array → a list (src/editor/tlisp-api.ts). */
function read(v: unknown): Json {
  if (v === null || typeof v !== "object") return v as Json;
  if (Array.isArray(v)) return v.map(read);
  return Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, read(x)]);
}
const isString = (v: Json): boolean => typeof v === "string";
const isNumber = (v: Json): boolean => typeof v === "number";
const isFlag = (v: Json): boolean => v === true || v === false || v === "true" || v === "false";
const isList = (v: Json): v is Json[] => Array.isArray(v);
const isStringPairs = (v: Json): boolean => isList(v) && v.every((p) => isList(p) && p.length === 2 && isString(p[0] as Json) && isString(p[1] as Json));
const isStringList = (v: Json): boolean => isList(v) && v.every(isString);
const isEntryList = (v: Json): boolean => isList(v) && v.every(isStringPairs);

/** The validator's table, as the JSON side sees it: a field and the shapes it takes. */
const SHAPE_OF: Record<string, (v: Json) => boolean> = {
  id: isString, "context-dir": isString, backend: isString, "session-id": isString, "runtime-mode": isString,
  worktree: isString, "worktree-base": isString, interaction: isString, workflow: isString, status: isString,
  "turn-count": isNumber, "last-at": isNumber, archived: isFlag, "merged-via-patch": isFlag,
  trust: isStringList, "approval-allow-list": isEntryList,
};
/** The validator's answer for a field of this shape: taken. JSON null reads as nil, like an
 *  absent field: no value, so the record stands with the field absent. */
const taken = (field: string, shape: unknown): boolean => shape === null || SHAPE_OF[field]!(read(shape));
/** What the validator hands on for a taken value. A flag is handed on as the editor holds
 *  flags: t or nil (JSON null here) — so `false`, and the string "false", both read as no. */
const handed = (field: string, shape: unknown): unknown => {
  const v = read(shape);
  return SHAPE_OF[field] === isFlag ? (v === true || v === "true" ? true : null) : v;
};

/** The shapes every field is run against: the wrong ones and the right ones. */
const SHAPES: unknown[] = [
  null, false, true, "true", "false", 0, 1.5, -3, "", "x",
  [], [1], ["a"], [[]], [{}],
  ["a", 1], [["a", 1]], [[["a", 1]]], // a pair, a list of one pair, a list of one list of one pair
  {}, { k: 1 }, { k: "v" }, { k: [1, { j: 2 }] }, { tool: "t", scope: "s" }, { tool: 5, scope: "s" }, [["tool", 5]],
];
/** A record like the controls, with FIELD set to SHAPE. */
const withField = (field: string, shape: unknown): Record<string, unknown> => ({ ...CONTROLS, [field]: shape });

/** THE DOOR, on a record file, through its exported name. */
const validateFile = (editor: Editor, path: string): TLisp =>
  e(editor, `(fikra/thread/fikra-thread-record-validate (json-read-from-string (read-file-content "${path}")))`);

/** THE DOOR as the loader and the row loader call it: the TEXT of the record file goes
 *  in (fikra-thread-record-open). */
const openFile = (editor: Editor, path: string): TLisp =>
  e(editor, `(fikra/thread/fikra-thread-record-open (read-file-content "${path}"))`);
/** What the door answered for a record file: "usable", "unusable", or nothing (the text
 *  cannot be read as an object at all). */
const verdictOf = (editor: Editor, path: string): "usable" | "unusable" | null => {
  const opened = openFile(editor, path);
  return opened.type === "nil" ? null : ((opened.value as TLisp[])[0]!.value as "usable" | "unusable");
};

/** Calls that READ a thread's fields — the editor's own readers, each through its exported name. */
const READERS: [string, string][] = [
  ["the status", "(require-module fikra/thread) (fikra/thread/fikra-thread-status)"],
  ["the turn count", "(require-module fikra/thread) (fikra/thread/fikra-thread-turn-count)"],
  ["the session id", "(require-module fikra/thread) (fikra/thread/fikra-thread-session-id)"],
  ["the log path", "(require-module fikra/thread) (fikra/thread/fikra-thread-log-path)"],
  ["the working dir", "(require-module fikra/thread) (fikra/thread/fikra-thread-working-dir)"],
  ["the last turn", "(require-module fikra/thread) (fikra/thread/fikra-thread-compute-changes)"],
  ["the row of another thread", '(require-module fikra/thread) (fikra/thread/fikra-thread-load-row "other")'],
  ["the working dir of another thread", '(require-module fikra/thread) (fikra/thread/fikra-thread-working-dir-of "other")'],
  ["the thread list", "(require-module fikra/threads) (fikra/threads/fikra-threads-render)"],
  ["the workflow lookup", '(require-module fikra/workflow) (fikra/workflow/fikra-workflow-thread-for "fix")'],
  ["the trust query", '(require-module fikra/modes) (fikra/modes/fikra-trust-has-p "x")'],
  ["the runtime mode", "(require-module fikra/modes) (fikra/modes/fikra-runtime-mode)"],
  ["the effective mode", "(require-module fikra/modes) (fikra/modes/fikra-effective-mode)"],
  ["the mode lighter", "(require-module fikra/modes) (fikra/modes/fikra-refresh-mode-lighter)"],
  ["the allow list", '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "s")'],
  ["the worktree", "(require-module fikra/worktree) (fikra/worktree/fikra-worktree-path) (fikra/worktree/fikra-worktree-active-p)"],
];
/** The writers of a record — the save and the session-id writer — and what leads to them. */
const WRITERS = [
  "(require-module fikra/thread) (fikra/thread/fikra-thread-save)",
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-session-id "sess-9")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-session-id-for "main" "sess-8")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-field "backend" "codex") (fikra/thread/fikra-thread-save)',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-turn-begin) (fikra/thread/fikra-thread-turn-end "completed") (fikra/thread/fikra-thread-save)',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-archive)',
];

const UNUSABLE = /cannot be read and was left as it is/;
/** A refused thread's state: the fresh record (its id, under the root it was found at). */
const FRESH: Record<string, string> = {
  backend: "nil:null", "session-id": "nil:null", "runtime-mode": "nil:null",
  trust: 'list:[]', worktree: "nil:null", "merged-via-patch": "nil:null", "worktree-base": "nil:null", archived: "nil:null",
  interaction: "nil:null", workflow: "nil:null", "turn-count": "number:0", "last-at": "nil:null", status: 'string:"idle"',
};

function expectRefusedState(editor: Editor, root: string, id: string, context: string): void {
  expect(e(editor, '(fikra/thread/fikra-thread-field "unusable")').value, "unusable").toBe(true);
  expect(str(editor, '(fikra/thread/fikra-thread-field "root")'), "root").toBe(root);
  expect(str(editor, '(fikra/thread/fikra-thread-field "id")'), "id").toBe(id);
  expect(str(editor, '(fikra/thread/fikra-thread-field "context-dir")'), "context-dir").toBe(context);
  for (const [field, value] of Object.entries(FRESH)) expect(shown(editor, field), field).toBe(value);
}

describe("#298: THE DOOR — the validator on every field and every shape", () => {
  t("guard: every field, every shape — one value of another shape refuses the WHOLE record; a value of its shape is handed on with the controls", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    process.chdir(daemon);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    const path = join(makeDir("fikra-rec-shape-"), "record.json");
    for (const field of FIELDS) {
      for (const shape of SHAPES) {
        const label = `${field} = ${JSON.stringify(shape)}`;
        writeRecord(path, withField(field, shape));
        const checked = validateFile(editor, path);
        if (taken(field, shape)) {
          expect(checked.type, `${label} is of the field's shape: taken`).toBe("list");
          // …with the field's value (a flag written as a string is the flag; null is no value) and the controls.
          expect(json(e(editor, `(fikra/thread/fikra-alist-get "${field}" (fikra/thread/fikra-thread-record-validate (json-read-from-string (read-file-content "${path}"))))`)), label).toEqual(handed(field, shape));
          const control = field === "workflow" ? "backend" : "workflow";
          expect(str(editor, `(fikra/thread/fikra-alist-get "${control}" (fikra/thread/fikra-thread-record-validate (json-read-from-string (read-file-content "${path}"))))`), label).toBe(String(CONTROLS[control]));
        } else {
          expect(checked.type, `${label} is of another shape: the record is refused`).toBe("nil");
        }
        // …and THE DOOR on the file itself says the same (fikra-thread-record-open).
        expect(verdictOf(editor, path), `${label}: the door`).toBe(taken(field, shape) ? "usable" : "unusable");
      }
      // JSON null is no value: the field is absent, the record stands.
      const without = { ...CONTROLS };
      delete without[field];
      writeRecord(path, without);
      expect(validateFile(editor, path).type, `${field} absent`).toBe("list");
    }
  });
});

describe("#298: the doors — a refused record is not read, not moved, not written", () => {
  // THE DOORS, end to end, for one bad record. Each case gets three fresh repositories;
  // BAD(root) is the record as a JSON text for a thread under that root. It is written
  // as the main thread's record (A), as its sibling "other", and as "later" under project
  // B, which a usable thread of its own establishes. Every door is passed, every reader
  // and writer is called, and then nothing may have moved or changed.
  async function throughTheDoors(bad: (root: string) => string): Promise<void> {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    const b = makeRepo("fikra-rec-b");
    process.chdir(daemon);
    const mainText = bad(a);
    const otherText = bad(a);
    const laterText = bad(b);
    writeText(record(a), mainText);
    writeText(record(a, "other"), otherText);
    writeText(record(b, "seed"), JSON.stringify({ ...CONTROLS, id: "seed", "context-dir": b }));
    writeText(record(b, "later"), laterText);
    const beforeMain = readFileSync(record(a), "utf8");
    const beforeOther = readFileSync(record(a, "other"), "utf8");
    const beforeLater = readFileSync(record(b, "later"), "utf8");
    const treeA = snapshot(a);
    const treeDaemon = snapshot(daemon);
    const treeB = snapshot(b);

    // B is established by a thread of its own (a record the session loaded from there).
    const editor = await editorFor(b);
    e(editor, '(fikra/thread/fikra-thread-focus "seed")');
    editor.setClientLaunchDir(a);
    // THE LOADER: the main thread's record is refused; the thread is a fresh one, marked.
    expect(str(editor, "(fikra/thread/fikra-thread-init)").trim()).toBe("main");
    expectRefusedState(editor, a, "main", a);
    expect(editor.getState().statusMessage ?? "").toMatch(UNUSABLE);
    // THE LAZY LOAD, under a root the session established (B): found there, refused, left there.
    e(editor, '(fikra/thread/fikra-thread-focus "later")');
    // Its context is B — the root it was found under (root and context agree) — not the client's.
    expectRefusedState(editor, b, "later", b);
    // THE ROW LOADER (the other thread's record, not loaded): no row.
    expect(e(editor, '(require-module fikra/thread) (fikra/thread/fikra-thread-load-row "other")').type).toBe("nil");
    // Every reader, on all of it: a throw fails the test with the form in its message.
    for (const [_what, form] of READERS) e(editor, form);
    // BOTH WRITERS, and what leads to them.
    for (const id of ["later", "main"]) {
      e(editor, `(require-module fikra/thread) (fikra/thread/fikra-thread-focus "${id}")`);
      for (const form of WRITERS) e(editor, form);
    }
    // Not read (no field of the controls is in a refused thread's state — expectRefusedState),
    // not moved, not written: the three files are byte for byte as they were, and no
    // project gained or lost a file (the daemon's and the thread's own included).
    expect(readFileSync(record(a), "utf8")).toBe(beforeMain);
    expect(readFileSync(record(a, "other"), "utf8")).toBe(beforeOther);
    expect(readFileSync(record(b, "later"), "utf8")).toBe(beforeLater);
    expect(snapshot(daemon)).toBe(treeDaemon);
    // Nothing in a project is changed or gone. (git rewrites its own index file when asked
    // for the root: git's doing, not the editor's.) The one thing the editor may add is
    // the event log it points at a thread's folder when it focuses that thread — and a log
    // that was there is never touched.
    const gitted = (line: string): boolean => line.startsWith(".git/index");
    const changedOrGoneIn = (root: string, before: string): string[] =>
      before.split("\n").filter((line) => !gitted(line) && !snapshot(root).split("\n").includes(line));
    const addedIn = (root: string, before: string): string[] =>
      snapshot(root).split("\n").filter((line) => !gitted(line) && !before.split("\n").includes(line))
        .filter((line) => !/\.tmax\/fikra\/threads\/[^/]+\/events\.jsonl /.test(line));
    expect(changedOrGoneIn(a, treeA), "the thread's own project: changed or gone").toEqual([]);
    expect(changedOrGoneIn(b, treeB), "the other project: changed or gone").toEqual([]);
    expect(addedIn(a, treeA), "the thread's own project: added").toEqual([]);
    expect(addedIn(b, treeB), "the other project: added").toEqual([]);
  }

  // One record per shape with EVERY field for which the shape is wrong set to it (the
  // other fields keep their controls): the refusal is never due to the first field only.
  for (const shape of SHAPES) {
    const wrongFields = FIELDS.filter((f) => !taken(f, shape));
    if (wrongFields.length === 0) continue;
    t(`guard: every wrong field = ${JSON.stringify(shape)} — the loader, the lazy load under another root, the row loader and both writers`, 180_000, async () => {
      const fields = Object.fromEntries(wrongFields.map((f) => [f, shape]));
      await throughTheDoors((root) => JSON.stringify({ ...CONTROLS, "context-dir": root, ...fields }));
    });
  }

  // A FIELD TWICE (the class of grading round 7). A hand-written array of pairs reads
  // like an object and can hold a field twice; so can an object written by hand — though
  // its tree then holds ONE value, the last (the TypeScript reader parses with
  // JSON.parse). The door takes the TEXT: the record is refused as a whole, whatever the
  // two values are — two good ones, a good one and a bad one, in either order, a null or
  // a false first. (Before: the door asked a getter for each field, saw the first value
  // only, took the record, and the next save dropped the second value.)
  const GOOD_JSON: Record<string, string> = {
    ...Object.fromEntries(FIELDS.map((f) => [f, JSON.stringify(CONTROLS[f])])),
    "context-dir": '"x"',
  };
  const BAD_JSON: Record<string, string> = {
    id: "5", "context-dir": "42", "approval-allow-list": "7", backend: "7", "session-id": "7", "runtime-mode": "7", trust: '"x"',
    worktree: "7", "merged-via-patch": '"yes"', "worktree-base": "7", archived: '"yes"', interaction: "7", workflow: "42",
    "turn-count": '"many"', "last-at": '"yesterday"', status: "42",
  };
  /** A record as a JSON OBJECT whose field FIELD is written twice (raw text: a writer of
   *  objects cannot produce it). */
  const twiceAsObject = (field: string, v1: string, v2: string, base: Record<string, unknown> = CONTROLS): string =>
    JSON.stringify(base).replace(/\}$/, `,"${field}":${v1},"${field}":${v2}}`);
  /** A record as an ARRAY OF PAIRS (which reads like an object), FIELD twice. */
  const twiceAsPairs = (field: string, v1: string, v2: string, base: Record<string, unknown> = CONTROLS): string =>
    `[${[...Object.entries(base).map(([k, v]): [string, string] => [k, JSON.stringify(v)]), [field, v1], [field, v2]]
      .map(([k, v]) => `[${JSON.stringify(k)},${v}]`).join(",")}]`;
  const TWICE: [string, string, string][] = [
    ["a good value twice", "G", "G"],
    ["a good value, then one of another shape", "G", "B"],
    ["a value of another shape, then a good one", "B", "G"],
    ["null, then a good value", "null", "G"],
    ["false, then a good value", "false", "G"],
  ];
  /** "G": a good JSON value for the field; "B": one of another shape; anything else is the
   *  JSON text itself (null, false). */
  const twiceValue = (field: string, which: string): string => (which === "G" ? GOOD_JSON[field]! : which === "B" ? BAD_JSON[field]! : which);

  t("red first: a field TWICE — every field, five pairs of values, the object form and the array-of-pairs form: the whole record is refused at the door", 120_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    process.chdir(daemon);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    const path = join(makeDir("fikra-rec-twice-"), "record.json");
    for (const field of FIELDS) {
      for (const [what, w1, w2] of TWICE) {
        for (const form of [twiceAsObject, twiceAsPairs]) {
          const text = form(field, twiceValue(field, w1), twiceValue(field, w2));
          writeText(path, text);
          // In the array-of-pairs form the tree holds both pairs and the walk sees them.
          // In the object form the tree holds ONE value: the TypeScript reader keeps the
          // last (JSON.parse). The door takes the text, so both forms are refused.
          if (form === twiceAsPairs) expect(validateFile(editor, path).type, `${field} twice (${what}, ${form.name}): the tree`).toBe("nil");
          expect(verdictOf(editor, path), `${field} twice (${what}, ${form.name}): the door`).toBe("unusable");
        }
      }
    }
    // …and written three times, and with the field's own control value before the two.
    writeText(path, twiceAsObject("backend", '"codex"', "7"));
    expect(verdictOf(editor, path), "backend three times").toBe("unusable");
    // A field the editor does not know is not read, so twice is nothing: the record stands.
    writeText(path, twiceAsObject("a-field-it-does-not-know", "1", "2"));
    expect(verdictOf(editor, path), "an unknown field twice: the record stands").toBe("usable");
    // …and a key twice under a field the editor does not know is that field's business.
    writeText(path, JSON.stringify(CONTROLS).replace(/\}$/, `,"a-field-it-does-not-know":{"x":1,"x":2}}`));
    expect(verdictOf(editor, path), "a key twice under an unknown field: the record stands").toBe("usable");
    // A key twice INSIDE an allow-list entry is the same thing one level down.
    for (const entry of ['{"tool":"t","tool":"u","scope":"s"}', '[["tool","t"],["tool","u"],["scope","s"]]', '[["tool","t"],["scope","s"],["scope",""]]']) {
      writeText(path, JSON.stringify(CONTROLS).replace(/\}$/, `,"approval-allow-list":[${entry}]}`));
      expect(verdictOf(editor, path), `an entry with a key twice (${entry}): refused`).toBe("unusable");
    }
    writeText(path, JSON.stringify({ ...CONTROLS, "approval-allow-list": [[["tool", "t"], ["scope", "s"]], { tool: "u", scope: "" }] }));
    expect(verdictOf(editor, path), "entries with unique keys: taken").toBe("usable");
    // …and a text that is not an object at all is no record (the door answers nothing).
    for (const text of ["", "  ", "42", '"x"', "[1,2]", "{", "not json", "null"]) {
      writeText(path, text);
      expect(verdictOf(editor, path), `${JSON.stringify(text)}: no record`).toBe(null);
    }
  });

  for (const [what, w1, w2] of TWICE) {
    t(`guard: backend twice (${what}) — the loader, the lazy load under another root, the row loader and both writers: refused, not read, not moved, not written`, 180_000, async () => {
      await throughTheDoors((root) => twiceAsObject("backend", twiceValue("backend", w1), twiceValue("backend", w2), { ...CONTROLS, "context-dir": root }));
    });
  }

  t("guard: a whole record as an array of pairs with a field twice — through every door: refused, not read, not moved, not written", 180_000, async () => {
    await throughTheDoors((root) => twiceAsPairs("backend", '"claude"', "42", { ...CONTROLS, "context-dir": root }));
  });

  t("guard: a key twice INSIDE an allow-list entry — through every door: refused, not read, not moved, not written", 180_000, async () => {
    await throughTheDoors((root) => JSON.stringify({ ...CONTROLS, "context-dir": root, "approval-allow-list": [[["tool", "t"], ["tool", "u"], ["scope", "s"]]] }));
  });
  // Every field on its own, end to end: the other fields are valid controls, so the
  // refusal is that field's.
  const ONE_WRONG: Record<string, unknown> = {
    id: 5, "context-dir": 42, "approval-allow-list": 7, backend: 7, "session-id": 7, "runtime-mode": 7, trust: "x",
    worktree: 7, "merged-via-patch": "yes", "worktree-base": 7, archived: "yes", interaction: 7, workflow: 42,
    "turn-count": "many", "last-at": "yesterday", status: 42,
  };
  for (const field of FIELDS) {
    t(`guard: ${field} alone, of another shape — the record is refused: not read, not moved, not written`, 180_000, async () => {
      const daemon = makeRepo("fikra-rec-daemon");
      const a = makeRepo("fikra-rec-a");
      process.chdir(daemon);
      const main = { ...CONTROLS, "context-dir": a, [field]: ONE_WRONG[field] };
      writeRecord(record(a), main);
      writeRecord(record(a, "other"), field === "id" ? main : { ...main, id: "other" });
      const before = readFileSync(record(a), "utf8");
      const editor = await editorFor(a);
      e(editor, "(fikra/thread/fikra-thread-init)");
      expectRefusedState(editor, a, "main", a);
      expect(e(editor, '(require-module fikra/thread) (fikra/thread/fikra-thread-load-row "other")').type, "load-row").toBe("nil");
      for (const form of WRITERS) e(editor, form);
      expect(readFileSync(record(a), "utf8")).toBe(before);
      expect(existsSync(join(daemon, ".tmax"))).toBe(false);
    });
  }

  t("red first: a refused record with its archive flag set is not an archived record — the archive lookup reads through the door", 180_000, async () => {
    // Before: the lookup read the flag off the disk file with jq, whatever the rest of
    // the record was, and hid the thread from the list as archived.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a, "fix-1"), { id: "fix-1", "context-dir": a, archived: true, status: 42, backend: "claude" });
    writeRecord(record(a), { ...CONTROLS, "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(require-module fikra/threads)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    // The list names every thread that is not archived: the refused one is among them.
    expect(str(editor, "(buffer-text)")).toContain("fix-1");
  });

  t("guard: a USABLE record — every field of its shape — is used whole, saved, and read back the same", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...CONTROLS, "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(e(editor, '(fikra/thread/fikra-thread-field "unusable")').type).toBe("nil");
    for (const field of ["backend", "session-id", "runtime-mode", "worktree", "worktree-base", "interaction", "workflow", "status", "context-dir"]) {
      expect(str(editor, `(fikra/thread/fikra-thread-field "${field}")`), field).toBe(field === "context-dir" ? a : String(CONTROLS[field]));
    }
    expect(str(editor, '(fikra/thread/fikra-thread-field "turn-count")')).toBe("7");
    expect(str(editor, '(fikra/thread/fikra-thread-field "merged-via-patch")')).toBe("true");
    expect(e(editor, '(fikra/thread/fikra-thread-field "archived")').type, "a flag written false reads as no").toBe("nil");
    const fields = [...Object.keys(CONTROLS), "unusable"];
    const before = fields.map((f) => shown(editor, f));
    e(editor, "(fikra/thread/fikra-thread-save)");
    // A restart: the same thread, field for field. (The reader gives one value to several
    // shapes, so the file holds what the editor's writer makes of what it read.)
    const again = await editorFor(a);
    e(again, "(fikra/thread/fikra-thread-init)");
    expect(fields.map((f) => shown(again, f))).toEqual(before);
    expect(e(again, '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "s")').value).toBe(true);
  });

  t("guard: the root rule of #298 — a record whose context points at ANOTHER project keeps the root it was read from; that project's own record is untouched", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a"); // where the record is read from
    const b = makeRepo("fikra-rec-b"); // where its context points
    process.chdir(daemon);
    writeRecord(record(a), { ...CONTROLS, "context-dir": b });
    writeRecord(record(b), { ...CONTROLS, id: "main", "context-dir": b, backend: "pausing", "turn-count": 99 });
    const beforeB = readFileSync(record(b), "utf8");
    const treeB = snapshot(b);
    const treeDaemon = snapshot(daemon);
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(a); // not B
    e(editor, "(fikra/thread/fikra-thread-save)");
    expect(JSON.parse(readFileSync(record(a), "utf8"))["turn-count"]).toBe(7); // its history, where it lives
    expect(readFileSync(record(b), "utf8")).toBe(beforeB); // the other project's record: as it was
    expect(snapshot(b)).toBe(treeB);
    expect(snapshot(daemon)).toBe(treeDaemon);
  });

  t("guard: a context the editor cannot resolve — gone, or a file — keeps its root through a save and a reload", 180_000, async () => {
    for (const what of ["gone", "file"] as const) {
      const daemon = makeRepo("fikra-rec-daemon");
      const a = makeRepo("fikra-rec-a");
      process.chdir(daemon);
      const context = what === "gone" ? join(a, "gone") : join(a, "a-file");
      if (what === "gone") mkdirSync(context);
      else writeFileSync(context, "x");
      writeRecord(record(a), { ...CONTROLS, "context-dir": context, "turn-count": 2 });
      rmSync(join(a, "gone"), { recursive: true, force: true });
      const editor = await editorFor(a);
      e(editor, "(fikra/thread/fikra-thread-init)");
      expect(str(editor, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
      expect(str(editor, '(fikra/thread/fikra-thread-field "turn-count")')).toBe("2");
      e(editor, "(fikra/thread/fikra-thread-save)");
      const again = await editorFor(a);
      e(again, "(fikra/thread/fikra-thread-init)");
      expect(str(again, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
      expect(str(again, '(fikra/thread/fikra-thread-field "turn-count")')).toBe("2");
      expect(existsSync(join(daemon, ".tmax"))).toBe(false);
    }
  });

  t("guard: a child created as the first operation, over a LEGACY main, is born under the parent's root and reads back so; the legacy main stays as it was", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    const legacyMain = JSON.stringify({ id: "main", "turn-count": 4 }); // a record from before the fix: no context
    writeRecord(record(a), JSON.parse(legacyMain));
    const treeDaemon = snapshot(daemon);
    const editor = await editorFor(a);
    const id = str(editor, "(fikra/thread/fikra-thread-new)").trim();
    expect(id).toMatch(/^fix-[0-9]+$/);
    expect(existsSync(record(a, id))).toBe(true);
    expect(snapshot(daemon)).toBe(treeDaemon);
    const again = await editorFor(a);
    e(again, `(fikra/thread/fikra-thread-focus "${id}")`);
    expect(str(again, '(fikra/thread/fikra-thread-field "root")')).toBe(a);
    expect(e(again, '(fikra/thread/fikra-thread-field "legacy")').value).toBe(true);
    expect(readFileSync(record(a), "utf8")).toBe(legacyMain);
  });

  t("guard: registry order decides between two established roots (the spec's lookup order)", 180_000, async () => {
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
    expect(existsSync(join(now, ".tmax"))).toBe(false);
  });
});

describe("#298: R2 — the accessors are total", () => {
  t("guard: the readers that take a value answer no value for a wrong kind, whatever they are given", 120_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    process.chdir(daemon);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/threads)");
    e(editor, "(require-module fikra/thread)");
    const literals = ["nil", "42", '"x"', "t", "(list 1)", '(list "a" 1)', '(list (list "a" 1))', "(list)"];
    for (const literal of literals) {
      // The total alist getter (the one the workflow lookup uses): the value only for a pair.
      expect(e(editor, `(fikra/thread/fikra-alist-get "k" ${literal})`).type, `alist-get ${literal}`).toBe("nil");
      expect(json(e(editor, `(fikra/thread/fikra-alist-get "k" (list (list "k" ${literal})))`)), `the value of a pair ${literal}`)
        .toEqual(json(e(editor, literal)));
      // The thread-list helpers that read a row's fields.
      e(editor, `(fikra/threads/fikra-threads-last-ago ${literal})`);
      e(editor, `(fikra/threads/fikra-threads-level-of ${literal})`);
    }
    expect(str(editor, '(fikra/threads/fikra-threads-last-ago "x")')).toBe("-");
    expect(str(editor, '(fikra/threads/fikra-threads-level-of 42)')).toBe("-");
  });

  t("red first: the setter writes a value only of the field's shape — the validator's table — and a reader never throws", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...CONTROLS, "context-dir": a });
    const editor = await editorFor(a);
    e(editor, "(fikra/thread/fikra-thread-init)");
    // A Lisp literal of another shape for every field.
    const wrong: Record<string, string[]> = {
      id: ["42", "(list 1)"], "context-dir": ["42", "(list)"], "approval-allow-list": ["42", "(list 42)", "(list (list 1 2))"],
      backend: ["42", "t"], "session-id": ["42", "t"], "runtime-mode": ["42", "t"], trust: ["42", '(list "a" 1)', "(list 42)"],
      worktree: ["42", "t"], "merged-via-patch": ['"yes"'], "worktree-base": ["42", "t"], archived: ['"yes"'],
      interaction: ["42", "t"], workflow: ["42", "(list)"], "turn-count": ['"many"', "t"], "last-at": ['"yesterday"', "t"],
      status: ["42", "(list)"],
    };
    for (const [field, literals] of Object.entries(wrong)) {
      for (const literal of literals) {
        const before = shown(editor, field);
        e(editor, `(fikra/thread/fikra-thread-set-field "${field}" ${literal})`);
        expect(shown(editor, field), `${field} <- ${literal}`).toBe(before); // not written
        for (const [_what, form] of READERS) e(editor, form); // …and no reader throws
      }
    }
    // …and a value of the field's shape is written.
    e(editor, '(fikra/thread/fikra-thread-set-field "backend" "codex")');
    expect(str(editor, '(fikra/thread/fikra-thread-field "backend")')).toBe("codex");
    e(editor, '(fikra/thread/fikra-thread-set-field "archived" t)');
    expect(e(editor, '(fikra/thread/fikra-thread-field "archived")').value).toBe(true);
    e(editor, '(fikra/thread/fikra-thread-set-field "archived" nil)');
    expect(e(editor, '(fikra/thread/fikra-thread-field "archived")').type).toBe("nil");
    // A fresh allow-list entry is a hash-map in memory: of the field's shape too (the
    // validator's own predicate, on the Lisp side of the door).
    const shapeP = (shape: string, literal: string): string => e(editor, `(fikra/thread/fikra-thread-value-shape-p "${shape}" ${literal})`).type;
    expect(shapeP("entry-list", '(list (hashmap "tool" "t"))')).toBe("boolean");
    // A value of another kind INSIDE an entry is refused at the door too.
    expect(shapeP("entry-list", '(list (hashmap "tool" 5))')).toBe("nil");
    expect(shapeP("entry-list", '(list (list (list "tool" 5)))')).toBe("nil");
    expect(shapeP("entry-list", '(list (list (list 5 "t")))')).toBe("nil");
    expect(shapeP("entry-list", '(list (list (list "tool" "t")) (hashmap "scope" "s"))')).toBe("boolean");
    expect(shapeP("entry-list", "42")).toBe("nil");
    expect(shapeP("string-list", '(list "a" "b")')).toBe("boolean");
    expect(shapeP("string-list", '(list "a" 1)')).toBe("nil");
    expect(shapeP("flag", "false")).toBe("boolean");
    expect(shapeP("flag", "nil")).toBe("nil");
    expect(shapeP("any", '(list 1 2 3)')).toBe("boolean");
  });

  t("red first: an allow-list entry without a scope does not match a request with an empty scope", 180_000, async () => {
    // The reader used to answer "" for a missing value — and "" equals an empty request.
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { id: "main", "context-dir": a, "approval-allow-list": [[["tool", "t"]]] }); // an entry with a tool, no scope
    const editor = await editorFor(a);
    e(editor, "(require-module fikra/backend-pausing)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    expect(e(editor, '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "")').type).toBe("nil");
    expect(e(editor, '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "s")').type).toBe("nil");
  });

  // The class of grading round 7: a flag has more than one accepted form (true, false and
  // their strings). The record loader converted them to the editor's form (t or nil) and
  // the setter did not: a flag set to the string "false" in a live state read as YES
  // until the next load. One conversion serves the door and the setter now.
  for (const field of ["archived", "merged-via-patch"]) {
    t(`red first: ${field} set to each of its accepted forms — the same meaning live, in the file, and after a reload`, 180_000, async () => {
      const daemon = makeRepo("fikra-rec-daemon");
      const a = makeRepo("fikra-rec-a");
      process.chdir(daemon);
      // The record starts with the flag the OTHER way round, so every write changes it.
      const start = field === "archived" ? true : false;
      writeRecord(record(a), { ...CONTROLS, "context-dir": a, [field]: start });
      const forms: [string, "yes" | "no"][] = [["t", "yes"], ["false", "no"], ['"true"', "yes"], ['"false"', "no"], ["nil", "no"]];
      const editor = await editorFor(a);
      e(editor, "(fikra/thread/fikra-thread-init)");
      const live = (ed: Editor): "yes" | "no" => (e(ed, `(fikra/thread/fikra-thread-field "${field}")`).value === true ? "yes" : "no");
      for (const [literal, meaning] of forms) {
        e(editor, `(fikra/thread/fikra-thread-set-field "${field}" ${literal})`);
        expect(live(editor), `${field} <- ${literal}, live`).toBe(meaning);
        e(editor, "(fikra/thread/fikra-thread-save)");
        // In the file: the editor's own writer makes a flag true or null.
        expect(JSON.parse(readFileSync(record(a), "utf8"))[field], `${field} <- ${literal}, in the file`).toBe(meaning === "yes" ? true : null);
        // …and a reload of that file reads the same.
        const again = await editorFor(a);
        e(again, "(fikra/thread/fikra-thread-init)");
        expect(live(again), `${field} <- ${literal}, after a reload`).toBe(meaning);
      }
    });
  }

  t("guard: the reader of one allow-list entry answers no value for a wrong kind and never throws, whatever it is given", 120_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    process.chdir(daemon);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/backend-pausing)");
    const read = (entry: string): TLisp => e(editor, `(fikra/backend-pausing/fikra-pausing-pair-field ${entry} "tool")`);
    // An entry of another kind, an entry that is no entry, a key that is missing, a value of
    // another kind: no value, never a throw.
    for (const entry of ["nil", "42", '"tool"', "t", "false", "(list 1)", '(list "a" 1)', "(list)", "(list (list 5 6))", "(list (list \"tool\"))", '(list (list "tool" 5))', '(list (list 5 "t"))', '(hashmap "scope" "s")', '(hashmap "tool" 5)']) {
      expect(read(entry).type, `the tool of ${entry}`).toBe("nil");
    }
    // …and the value when it is a string, in both forms of an entry (and only the first
    // pair counts: the door refuses a key twice).
    expect(str(editor, '(fikra/backend-pausing/fikra-pausing-pair-field (hashmap "tool" "hammer" "scope" "s") "tool")')).toBe("hammer");
    expect(str(editor, '(fikra/backend-pausing/fikra-pausing-pair-field (list (list "scope" "s") (list "tool" "saw")) "tool")')).toBe("saw");
    // The total getter stops at the FIRST pair whose key matches, whatever its value.
    expect(e(editor, '(fikra/thread/fikra-alist-get "k" (list (list "k" nil) (list "k" "later")))').type).toBe("nil");
    expect(e(editor, '(fikra/thread/fikra-alist-get "k" (list (list "k" false) (list "k" "later")))').value).toBe(false);
    expect(str(editor, '(fikra/thread/fikra-alist-get "k" (list (list "k" "first") (list "k" "later")))')).toBe("first");
  });

  t("guard: a thread loaded this session is archived or not by its LIVE state, focused or not — its record is read only while it is not loaded", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...CONTROLS, "context-dir": a });
    writeRecord(record(a, "other"), { ...CONTROLS, id: "other", "context-dir": a, archived: false });
    const editor = await editorFor(a);
    e(editor, "(require-module fikra/threads)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    e(editor, '(fikra/thread/fikra-thread-focus "other")'); // loaded, not archived
    e(editor, '(fikra/thread/fikra-thread-focus "main")'); // …and not focused any more
    // Its record on disk says archived now (changed behind the editor's back). The thread
    // is loaded: the list goes by the live state, as it does for every other field of a row.
    writeRecord(record(a, "other"), { ...CONTROLS, id: "other", "context-dir": a, archived: true });
    e(editor, "(fikra/threads/fikra-threads-list-open)");
    expect(str(editor, "(buffer-text)")).toContain("other");
  });
});
