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
 *   - a key that is written TWICE is two values for one field, and the editor cannot say
 *     which the file means. The plain reader cannot even show them: it parses with
 *     JSON.parse, which keeps the last. So the door does not read the tree the plain
 *     reader gives. It reads the text with `json-read-keeping-duplicates` — the same
 *     reading, with every member of an object as its pair — and checks THAT ONE tree.
 *     (Grading rounds 7 and 8 each found the door standing on two descriptions of the
 *     record that disagreed: a walk of the text's keys beside a walk of the pairs.) A
 *     field the editor knows twice refuses the whole record, in the record or inside an
 *     allow-list entry, whatever the two values are and whatever form the text has — an
 *     object, or an array of pairs, at the top or in an entry. Under a field the editor
 *     does not know, a key twice changes nothing: that field is neither read nor refused.
 *   - `status` is not any string: it is one of the five states of the thread's state
 *     machine (idle, running, error, interrupted, confirming). A thread loaded with
 *     another status could never start a turn — the machine refused the transition, a
 *     throw for the user. The door refuses a record with such a status, and the setter
 *     does not write one.
 *
 *   THE MATRIX (R3), `throughEveryDoor`. Every case is ONE record, with nothing else
 *   wrong in it, so no other field can cause the answer. Each passes through every door a
 *   record enters by: the door on the text (`fikra-thread-record-open`); the row loader
 *   (the thread list and the workflow lookup read a thread that is not loaded); the thread
 *   list while the thread is still not loaded (the archive lookup reads the record); the
 *   lazy load, under the client's root and under a root the session established; 17 reader
 *   calls; the thread list again, now from the live state; six writer calls (the save,
 *   the session-id writer, a field set and saved, a turn, the archive). Then the files: a
 *   refused record is byte for byte as it was; a taken one reads back from the file,
 *   field for field, what the editor holds; and no other file changed, is gone or was
 *   added. The cases:
 *   - every field against every shape, ALONE: 16 fields × 34 shapes (null, both
 *     booleans, their strings, three numbers, ten strings — the five states
 *     among them — fifteen lists and objects, and four values given as raw text,
 *     because no writer of values can write them: two numbers out of range, the
 *     other zero, a string with a lone surrogate);
 *   - every field written twice, with five pairs of values (two good ones, a good one and
 *     a bad one in either order, a null or a false first), as an object and as an array of
 *     pairs — each duplicate isolated from its field's control value;
 *   - a key twice inside a value: in an entry in each form, under an unknown field at
 *     each level in each form, under a known field; the same key in two entries; texts
 *     that are no record at all;
 *   - every outcome of reading a file: a file whose text could not be obtained (bytes
 *     that are not UTF-8, a file the editor may not read, a directory in its place) is
 *     KEPT; a sound record nested deeper than the readers convert is KEPT, and a depth
 *     they convert is judged by the table; a value the writer cannot carry back is
 *     refused; an entry with a `__proto__` key, a lone surrogate, or the empty string
 *     is taken and read back as it was held.
 *   The loader of the main thread (init) has its own test per field below.
 *
 *   RED FIRST. At the commit before the door (5e644950) 45 of the first 50 tests of this
 *   file fail; the five that passed there are guards of what already held: the usable
 *   record, the root rule of the issue, a context that is gone or a file, a child of a
 *   legacy main, and the lookup order. At the commit round 7 graded (d5d73ad1) the 12
 *   tests of that round fail. At the commit round 8 graded (66aa8647) 20 of the 49 fail;
 *   among them, at the door itself: a repeated key inside an entry of an array-of-pairs
 *   record is taken there, and so is a status that is no state of the machine. At the
 *   commit round 9 graded (d17c67a8) the 5 tests of that round fail: the door answers
 *   "no record" for a sound record nested too deep, "usable" for a number out of range
 *   and for a file whose text could not be obtained, and the setter writes what the
 *   writer cannot carry back.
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
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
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
        // A file the test itself cannot read (mode 0) is named so, not read.
        let digest: string;
        try {
          digest = createHash("sha1").update(readFileSync(join(dir, entry.name))).digest("hex");
        } catch {
          digest = "<unreadable>";
        }
        out.push(`${prefix}${entry.name} ${digest}`);
      }
    }
  };
  walk(root, "");
  return out.join("\n");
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
/** A value given as RAW JSON TEXT: no writer of values can write it as it is (a number out
 *  of range becomes null, a negative zero becomes zero, a lone surrogate is escaped). */
type RawShape = { raw: string };
const isRaw = (shape: unknown): shape is RawShape => typeof shape === "object" && shape !== null && "raw" in shape;
/** A shape as the JSON side reads it — a raw shape is read from its text. */
const shapeValue = (shape: unknown): unknown => (isRaw(shape) ? JSON.parse(shape.raw) : shape);

function read(v: unknown): Json {
  if (v === null || typeof v !== "object") return v as Json;
  if (Array.isArray(v)) return v.map(read);
  return Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, read(x)]);
}
const isString = (v: Json): boolean => typeof v === "string";
// A number the editor's writer carries back: a finite one (one too large for the format
// reads as infinity and is written back as null).
const isNumber = (v: Json): boolean => typeof v === "number" && Number.isFinite(v);
const isFlag = (v: Json): boolean => v === true || v === false || v === "true" || v === "false";
const isList = (v: Json): v is Json[] => Array.isArray(v);
const isStringPairs = (v: Json): boolean => isList(v) && v.every((p) => isList(p) && p.length === 2 && isString(p[0] as Json) && isString(p[1] as Json));
const isStringList = (v: Json): boolean => isList(v) && v.every(isString);
const isEntryList = (v: Json): boolean => isList(v) && v.every(isStringPairs);

/** The validator's table, as the JSON side sees it: a field and the shapes it takes. */
const SHAPE_OF: Record<string, (v: Json) => boolean> = {
  id: isString, "context-dir": isString, backend: isString, "session-id": isString, "runtime-mode": isString,
  worktree: isString, "worktree-base": isString, interaction: isString, workflow: isString,
  status: (v) => isString(v) && ["idle", "running", "error", "interrupted", "confirming"].includes(v as string),
  "turn-count": isNumber, "last-at": isNumber, archived: isFlag, "merged-via-patch": isFlag,
  trust: isStringList, "approval-allow-list": isEntryList,
};
/** The validator's answer for a field of this shape: taken. JSON null reads as nil, like an
 *  absent field: no value, so the record stands with the field absent. */
const taken = (field: string, shape: unknown): boolean => isRaw(shape) || shape !== null ? SHAPE_OF[field]!(read(shapeValue(shape))) : true;
/** What the validator hands on for a taken value, in the form the editor holds it. A flag
 *  is held as t or nil (JSON null here) — so `false`, and the string "false", both read as
 *  no; the two zeros are one zero. */
const handed = (field: string, shape: unknown): unknown => {
  const v = read(shapeValue(shape));
  if (SHAPE_OF[field] === isFlag) return v === true || v === "true" ? true : null;
  if (SHAPE_OF[field] === isNumber && v === 0) return 0;
  return v;
};

/** The shapes every field is run against: the wrong ones and the right ones. */
const SHAPES: unknown[] = [
  null, false, true, "true", "false", 0, 1.5, -3, "", "x",
  "idle", "running", "error", "interrupted", "confirming", // the five states of the status field
  [], [1], ["a"], [[]], [{}],
  ["a", 1], [["a", 1]], [[["a", 1]]], // a pair, a list of one pair, a list of one list of one pair
  {}, { k: 1 }, { k: "v" }, { k: [1, { j: 2 }] }, { tool: "t", scope: "s" }, { tool: 5, scope: "s" }, [["tool", 5]],
  { raw: "1e400" }, { raw: "-1e400" }, // numbers out of range: infinity
  { raw: "-0" }, // the other zero
  { raw: '"\\ud800"' }, // a string with a lone surrogate
];
/** A record like the controls, with FIELD set to SHAPE, as a JSON text — the controls'
 *  context being ROOT when one is given. A raw shape is spliced in as it is. */
function recordText(field: string, shape: unknown, root?: string): string {
  const base: Record<string, unknown> = { ...CONTROLS, ...(root === undefined ? {} : { "context-dir": root }) };
  if (!isRaw(shape)) return JSON.stringify({ ...base, [field]: shape });
  delete base[field];
  const member = `${JSON.stringify(field)}:${shape.raw}`;
  return Object.keys(base).length === 0 ? `{${member}}` : `${JSON.stringify(base).slice(0, -1)},${member}}`;
}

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
/** The fields the door hands on for a record file, as the JSON side reads them (an absent
 *  or null field is null). One read of the file for all of them. */
const doorFields = (editor: Editor, path: string): Record<string, unknown> => {
  const text = str(editor, `(json-encode (fikra/thread/fikra-thread-record-fields-of (fikra/thread/fikra-thread-record-open (read-file-content "${path}"))))`);
  const value = read(JSON.parse(text));
  return Array.isArray(value) ? Object.fromEntries(value as [string, Json][]) : {};
};

/** Calls that READ a thread's fields — the editor's own readers of the FOCUSED thread,
 *  each through its exported name. `{ID}` is the thread under test. */
const READERS = [
  "(require-module fikra/thread) (fikra/thread/fikra-thread-status)",
  "(require-module fikra/thread) (fikra/thread/fikra-thread-turn-count)",
  "(require-module fikra/thread) (fikra/thread/fikra-thread-session-id)",
  "(require-module fikra/thread) (fikra/thread/fikra-thread-log-path)",
  "(require-module fikra/thread) (fikra/thread/fikra-thread-working-dir)",
  "(require-module fikra/thread) (fikra/thread/fikra-thread-compute-changes)",
  '(require-module fikra/thread) (fikra/thread/fikra-thread-working-dir-of "{ID}")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-session-id-for "{ID}")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-load-row "other")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-working-dir-of "other")',
  '(require-module fikra/workflow) (fikra/workflow/fikra-workflow-thread-for "fix")',
  '(require-module fikra/modes) (fikra/modes/fikra-trust-has-p "x")',
  "(require-module fikra/modes) (fikra/modes/fikra-runtime-mode)",
  "(require-module fikra/modes) (fikra/modes/fikra-effective-mode)",
  "(require-module fikra/modes) (fikra/modes/fikra-refresh-mode-lighter)",
  '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "t" "s")',
  "(require-module fikra/worktree) (fikra/worktree/fikra-worktree-path) (fikra/worktree/fikra-worktree-active-p)",
];
/** Every writer of a record — the save, the session-id writer, the archive — and what
 *  leads to them. */
const WRITERS = [
  "(require-module fikra/thread) (fikra/thread/fikra-thread-save)",
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-session-id "sess-9")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-session-id-for "{ID}" "sess-8")',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-set-field "backend" "codex") (fikra/thread/fikra-thread-save)',
  '(require-module fikra/thread) (fikra/thread/fikra-thread-turn-begin) (fikra/thread/fikra-thread-turn-end "completed") (fikra/thread/fikra-thread-save)',
  "(require-module fikra/thread) (fikra/thread/fikra-thread-archive)",
];

const UNUSABLE = /cannot be read and was left as it is/;
/** A refused thread's state: the fresh record (its id, under the root it was found at). */
const FRESH: Record<string, string> = {
  backend: "nil:null", "session-id": "nil:null", "runtime-mode": "nil:null",
  trust: "list:[]", worktree: "nil:null", "merged-via-patch": "nil:null", "worktree-base": "nil:null", archived: "nil:null",
  interaction: "nil:null", workflow: "nil:null", "turn-count": "number:0", "last-at": "nil:null", status: 'string:"idle"',
};

function expectRefusedState(editor: Editor, root: string, id: string, context: string): void {
  expect(e(editor, '(fikra/thread/fikra-thread-field "unusable")').value, "unusable").toBe(true);
  expect(str(editor, '(fikra/thread/fikra-thread-field "root")'), "root").toBe(root);
  expect(str(editor, '(fikra/thread/fikra-thread-field "id")'), "id").toBe(id);
  expect(str(editor, '(fikra/thread/fikra-thread-field "context-dir")'), "context-dir").toBe(context);
  for (const [field, value] of Object.entries(FRESH)) expect(shown(editor, field), field).toBe(value);
}

/** One record to run through every door. */
type Case = {
  /** The thread's id: each case is a thread of its own, so one editor runs many. */
  id: string;
  /** The project the record lies in: A (the client's) or B (another one the session established). */
  project: "a" | "b";
  /** The record as a JSON text, as a file holds it. */
  text: string;
  /** "usable": the door takes the record. "unusable": the door refuses it and the file is
   *  left as it is. null: the text is no object at all — the thread recovers in place. */
  expect: "usable" | "unusable" | null;
  /** A file that is there but is not a text the editor can obtain: bytes that are not
   *  UTF-8, a file it may not read (mode 0), a directory in the file's place. */
  file?: "bytes" | "unreadable" | "directory";
  bytes?: Uint8Array;
  /** For a usable record: what the thread's state must then hold, field by field, as the
   *  JSON side reads it (a flag as true or null). */
  fields?: Record<string, unknown>;
};

/** THE MATRIX'S ENGINE. Every case is one record; each passes through every door a record
 *  enters by, ALONE (no other field of the record is wrong, so nothing else can cause the
 *  answer): the door on the text; the row loader (the thread list and the workflow lookup
 *  read a thread that is not loaded); the lazy load (a thread focused for the first time),
 *  under the client's root and under a root the session established; every reader; the
 *  thread list, which the archive lookup filters; every writer. Then the files: a refused
 *  record is byte for byte as it was, a taken one reads back from the file what the editor
 *  holds, and no other file changed. */
async function throughEveryDoor(cases: Case[], title: string): Promise<void> {
  const daemon = makeRepo("fikra-rec-daemon");
  const a = makeRepo("fikra-rec-a");
  const b = makeRepo("fikra-rec-b");
  process.chdir(daemon);
  const rootOf = (project: "a" | "b"): string => (project === "a" ? a : b);
  const fileOf = (c: Case): string => record(rootOf(c.project), c.id);
  const label = (c: Case, what: string): string => `${title} › ${c.id} (${JSON.stringify(c.text).slice(0, 110)}): ${what}`;
  const live = (editor: Editor, field: string): unknown => json(e(editor, `(fikra/thread/fikra-thread-field "${field}")`));
  /** The thread list is in its buffer: what it says about one thread. An archived thread is
   *  not in it — that is the archive lookup at work. */
  const inTheList = (c: Case): boolean => new RegExp(`(?:^|\\n).{3}${c.id}\\s`).test(str(editor, "(buffer-text)"));
  const expectListed = (c: Case, when: string): void => {
    const archived = c.expect === "usable" && c.fields?.archived === true;
    expect(inTheList(c), label(c, `${when}: ${archived ? "the thread list hides it: archived" : "the thread list names it"}`)).toBe(!archived);
  };

  // Each project has a sound thread of its own (an "anchor"), loaded before any case is:
  // B is established by its thread, and the row loader and the thread list read a project
  // through the thread that is FOCUSED — so one of that project is focused first.
  const anchor = { a: "anchor", b: "seed" } as const;
  const anchorFields: Record<"a" | "b", Record<string, unknown>> = { a: { ...CONTROLS, id: "anchor", "context-dir": a }, b: { ...CONTROLS, id: "seed", "context-dir": b } };
  writeText(record(b, "seed"), JSON.stringify(anchorFields.b));
  writeText(record(a, "anchor"), JSON.stringify(anchorFields.a));
  const editor = await editorFor(b);
  e(editor, "(require-module fikra/threads)");
  e(editor, '(fikra/thread/fikra-thread-focus "seed")');
  editor.setClientLaunchDir(a);
  e(editor, '(fikra/thread/fikra-thread-focus "anchor")');
  // The thread list's buffer is the one shown from here on (the list is rendered into the
  // buffer that is current).
  e(editor, "(fikra/threads/fikra-threads-list-open)");

  // Every record is written first: what each file holds now is the reference. (A file the
  // test cannot read is known by that fact; a directory by being one.)
  for (const c of cases) {
    if (c.file === "directory") mkdirSync(fileOf(c), { recursive: true });
    else if (c.file !== undefined && c.bytes !== undefined) {
      writeText(fileOf(c), "");
      writeFileSync(fileOf(c), c.bytes);
      if (c.file === "unreadable") chmodSync(fileOf(c), 0o000);
    } else writeText(fileOf(c), c.text);
  }
  const fingerprint = (c: Case): string => {
    if (statSync(fileOf(c)).isDirectory()) return "<a directory>";
    try {
      return readFileSync(fileOf(c), "utf8");
    } catch {
      return "<unreadable>";
    }
  };
  const before = new Map(cases.map((c) => [c.id, fingerprint(c)] as const));
  const treeA = snapshot(a);
  const treeB = snapshot(b);
  const treeDaemon = snapshot(daemon);

  for (const c of cases) {
    const root = rootOf(c.project);
    // 1. THE DOOR on the text.
    expect(verdictOf(editor, fileOf(c)), label(c, "the door")).toBe(c.expect);
    // 2. THE ROW LOADER, with a thread of the record's project focused (that is how the
    //    editor picks the project): the thread is not loaded — a row only for a taken record.
    e(editor, `(fikra/thread/fikra-thread-focus "${anchor[c.project]}")`);
    expect(e(editor, `(fikra/thread/fikra-thread-load-row "${c.id}")`).type, label(c, "the row loader")).toBe(c.expect === "usable" ? "list" : "nil");
    //    And the THREAD LIST while the thread is still not loaded: its row, and whether the
    //    archive lookup hides it, are read from the record.
    e(editor, "(fikra/threads/fikra-threads-render)");
    expectListed(c, "not loaded");
    // 3. THE LAZY LOAD: focused for the first time.
    e(editor, `(fikra/thread/fikra-thread-focus "${c.id}")`);
    if (c.expect === "usable") {
      expect(e(editor, '(fikra/thread/fikra-thread-field "unusable")').type, label(c, "taken: not marked")).toBe("nil");
      expect(str(editor, '(fikra/thread/fikra-thread-field "root")'), label(c, "taken: root")).toBe(root);
      for (const [field, value] of Object.entries(c.fields!)) expect(live(editor, field), label(c, `taken: ${field}`)).toEqual(value);
    } else if (c.expect === "unusable") {
      // Its context is the root it was found under (root and context agree).
      expectRefusedState(editor, root, c.id, c.project === "a" ? a : root);
      expect(editor.getState().statusMessage ?? "", label(c, "the message")).toMatch(UNUSABLE);
    } else {
      // Not an object at all: a fresh record in its place, NOT marked (it recovers on save).
      expect(e(editor, '(fikra/thread/fikra-thread-field "unusable")').type, label(c, "no record: not marked")).toBe("nil");
      expect(str(editor, '(fikra/thread/fikra-thread-field "root")'), label(c, "no record: root")).toBe(root);
      for (const [field, value] of Object.entries(FRESH)) expect(shown(editor, field), label(c, `no record: ${field}`)).toBe(value);
    }
    // 4. EVERY READER. A throw fails the test with the form in its message.
    for (const form of READERS) e(editor, form.replace("{ID}", c.id));
  }

  // 5. THE THREAD LIST — and so the archive lookup — once per project, over every case
  //    in it: each row is the live state of a loaded thread.
  e(editor, "(fikra/threads/fikra-threads-list-open)");
  for (const project of ["a", "b"] as const) {
    const inProject = cases.filter((c) => c.project === project);
    if (inProject.length === 0) continue;
    e(editor, `(fikra/thread/fikra-thread-focus "${anchor[project]}")`);
    e(editor, "(fikra/threads/fikra-threads-render)");
    for (const c of inProject) expectListed(c, "loaded");
  }

  // 6. EVERY WRITER.
  for (const c of cases) {
    e(editor, `(fikra/thread/fikra-thread-focus "${c.id}")`);
    for (const writer of WRITERS) e(editor, writer.replace("{ID}", c.id));
  }

  // 7. THE FILES.
  for (const c of cases) {
    if (c.expect === "unusable") {
      expect(fingerprint(c), label(c, "the file after every writer")).toBe(before.get(c.id)!);
    } else {
      // Taken, or NO RECORD AT ALL (a text that was read and holds no object): the editor
      // wrote it in its own form — and what it wrote reads back, field for field, as what
      // the editor holds. Only that outcome, and a text that is not JSON, may replace a file.
      expect(verdictOf(editor, fileOf(c)), label(c, "the file after the save")).toBe("usable");
      e(editor, `(fikra/thread/fikra-thread-focus "${c.id}")`);
      const written = doorFields(editor, fileOf(c));
      for (const field of FIELDS) {
        const writtenField: unknown = written[field] ?? null;
        expect(writtenField, label(c, `${field}: the file reads back as the editor holds it`)).toEqual(live(editor, field));
      }
    }
  }
  // The anchors are sound threads the editor focused many times, and fikra mode started
  // in the buffer of one of them (the allow-list reader loads a backend): the editor
  // saves a sound thread's record in its own form then. So they are compared by what
  // they hold, not by their bytes — a round trip of a sound record through the editor.
  for (const project of ["a", "b"] as const) {
    const path = record(rootOf(project), anchor[project]);
    expect(verdictOf(editor, path), `${title}: the anchor of ${project} is still a sound record`).toBe("usable");
    const written = doorFields(editor, path);
    for (const field of FIELDS) {
      // What the editor holds for it: a flag written false is held as nil.
      const held: unknown = written[field] ?? null;
      const wanted: unknown = handed(field, anchorFields[project][field]);
      expect(held, `${title}: the anchor of ${project}, ${field}`).toEqual(wanted);
    }
  }
  // Nothing else changed or is gone, and nothing was added. Not compared: the records
  // under test and the anchors' (each was compared on its own above), the event logs
  // (the editor's own files, which it appends to while a thread is focused) and git's
  // index (git rewrites it when asked for the root).
  const ownRecord = new RegExp(`\\.tmax/fikra/threads/(${[...cases.map((c) => c.id), ...Object.values(anchor)].join("|")})/state\\.json[ /]`);
  const notOwn = (line: string): boolean => !ownRecord.test(line) && !line.startsWith(".git/index") && !/\.tmax\/fikra\/threads\/[^/]+\/events\.jsonl /.test(line);
  for (const [root, tree, name] of [[a, treeA, "project A"], [b, treeB, "project B"], [daemon, treeDaemon, "the daemon's folder"]] as const) {
    const now = snapshot(root).split("\n");
    const changedOrGone = tree.split("\n").filter((line) => notOwn(line) && !now.includes(line));
    expect(changedOrGone, `${title}: ${name}: changed or gone`).toEqual([]);
    const added = now.filter((line) => !tree.includes(line) && notOwn(line));
    expect(added, `${title}: ${name}: added`).toEqual([]);
  }
}

describe("#298: THE DOOR — the validator on every field and every shape", () => {
  t("guard: every field, every shape — one value of another shape refuses the WHOLE record; a value of its shape is handed on with the controls", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    process.chdir(daemon);
    const editor = await createStartedEditor("");
    e(editor, "(require-module fikra/thread)");
    const path = join(makeDir("fikra-rec-shape-"), "record.json");
    const treeOf = (): TLisp => e(editor, `(fikra/thread/fikra-thread-record-validate (json-read-keeping-duplicates (read-file-content "${path}")))`);
    const handedOn = (field: string): TLisp => e(editor, `(fikra/thread/fikra-alist-get "${field}" (fikra/thread/fikra-thread-record-validate (json-read-keeping-duplicates (read-file-content "${path}"))))`);
    for (const field of FIELDS) {
      for (const shape of SHAPES) {
        const label = `${field} = ${JSON.stringify(shape)}`;
        writeText(path, recordText(field, shape));
        if (taken(field, shape)) {
          expect(treeOf().type, `${label} is of the field's shape: taken`).toBe("list");
          // …with the field's value (a flag written as a string is the flag; null is no value)…
          expect(json(handedOn(field)), label).toEqual(handed(field, shape));
          // …and the controls.
          const control = field === "workflow" ? "backend" : "workflow";
          expect(String(handedOn(control).value), label).toBe(String(CONTROLS[control]));
        } else {
          expect(treeOf().type, `${label} is of another shape: the record is refused`).toBe("nil");
        }
        // …and THE DOOR on the file itself says the same (fikra-thread-record-open).
        expect(verdictOf(editor, path), `${label}: the door`).toBe(taken(field, shape) ? "usable" : "unusable");
      }
    }
  });
});

describe("#298: the doors — every field against every shape, ALONE, through every door", () => {
  let n = 0;
  /** A folder as it goes into a JSON text. */
  const inJson = (root: string): string => JSON.stringify(root).slice(1, -1);

  // ── EVERY FIELD × EVERY SHAPE ────────────────────────────────────────
  /** What a fresh thread holds for a field it was given no value for. */
  const DEFAULT: Record<string, unknown> = {
    backend: null, "session-id": null, "runtime-mode": null, trust: [], worktree: null, "merged-via-patch": null,
    "worktree-base": null, archived: null, interaction: null, workflow: null, "turn-count": 0, "last-at": null, status: "idle",
    "approval-allow-list": null,
  };
  /** One case per shape for FIELD: a record like the controls with that one field set to
   *  the shape and nothing else wrong; under A and under B in turn. */
  const shapeCases = (field: string): Case[] => SHAPES.map((shape): Case => {
    n += 1;
    const id = `s${n}`;
    const project: "a" | "b" = n % 2 === 1 ? "a" : "b";
    const root = project === "a" ? "A" : "B";
    const text = recordText(field, shape, root);
    // What the editor must then hold, field by field.
    const fields: Record<string, unknown> = {};
    for (const f of FIELDS) {
      if (f === "id") fields[f] = id; // the id is the one the file was found under
      else if (f === "context-dir" && field === "context-dir" && (shape === null || shape === "")) fields[f] = null; // no context: a legacy record, its seeded context cleared
      else if (f === field && shape === null) fields[f] = f === "context-dir" ? root : DEFAULT[f]!; // null is no value: the fresh default stands
      else if (f === "status" && shape === "running") fields[f] = "idle"; // a persisted "running" is a crash artifact (#213): idle after the load
      else fields[f] = handed(f, f === field ? shape : f === "context-dir" ? root : CONTROLS[f]);
    }
    return { id, project, text, expect: taken(field, shape) ? "usable" : "unusable", fields };
  });

  for (const field of FIELDS) {
    t(`${field} × every shape (${SHAPES.length}), alone: the door, the row loader, the lazy load under both roots, every reader, the thread list, every writer, the files`, 240_000, async () => {
      await throughEveryDoor(shapeCases(field), field);
    });
  }

  // ── A FIELD TWICE (grading rounds 7 and 8) ───────────────────────────
  // A hand-written array of pairs reads like an object, and an object written by hand can
  // hold a key twice too. The door reads the text WHOLE (json-read-keeping-duplicates: a
  // repeated key is two pairs) and checks that ONE tree — so the form of the text makes no
  // difference, at the top or inside an entry. A key twice under a field the editor knows
  // refuses the record, whatever the two values are; under a field it does not know,
  // nothing changes. Every duplicate here is ISOLATED: its field is taken out of the
  // controls before the two values go in. (Round 7 found the door reading one value per
  // field; round 8 found the fix checking two descriptions of the record that disagreed:
  // a repeated key inside an entry, in an array-of-pairs record, was missed, and the same
  // under an unknown field was refused.)
  const WITHOUT = (field: string): Record<string, unknown> => {
    const base: Record<string, unknown> = { ...CONTROLS, "context-dir": "@ROOT@" };
    delete base[field];
    return base;
  };
  /** A JSON text with the folder put where the text has @ROOT@. */
  const withRoot = (text: string, root: string): string => text.split("@ROOT@").join(inJson(root));
  /** The controls as a JSON OBJECT, with the given members appended. */
  const asObject = (base: Record<string, unknown>, ...members: string[]): string => `${JSON.stringify(base).slice(0, -1)}${members.length === 0 ? "" : ","}${members.join(",")}}`;
  /** The controls as an ARRAY OF PAIRS, with the given pairs appended. */
  const asPairs = (base: Record<string, unknown>, ...pairs: string[]): string => {
    const head = Object.entries(base).map(([k, v]) => `[${JSON.stringify(k)},${JSON.stringify(v)}]`).join(",");
    return `[${[head, ...pairs].join(",")}]`;
  };
  const GOOD: Record<string, string> = { ...Object.fromEntries(FIELDS.map((f) => [f, JSON.stringify(CONTROLS[f])])), "context-dir": '"@ROOT@"' };
  const BAD: Record<string, string> = {
    id: "5", "context-dir": "42", "approval-allow-list": "7", backend: "7", "session-id": "7", "runtime-mode": "7", trust: '"x"',
    worktree: "7", "merged-via-patch": '"yes"', "worktree-base": "7", archived: '"yes"', interaction: "7", workflow: "42",
    "turn-count": '"many"', "last-at": '"yesterday"', status: '"not-a-state"',
  };
  const TWICE: [string, string, string][] = [
    ["a good value twice", "G", "G"],
    ["a good value, then one of another shape", "G", "B"],
    ["a value of another shape, then a good one", "B", "G"],
    ["null, then a good value", "null", "G"],
    ["false, then a good value", "false", "G"],
  ];
  const valueFor = (field: string, which: string): string => (which === "G" ? GOOD[field]! : which === "B" ? BAD[field]! : which);
  /** The next case: under A and under B in turn. */
  const nextCase = (expect: Case["expect"], textOf: (root: string) => string, fieldsOf?: (id: string, root: string) => Record<string, unknown>): Case => {
    n += 1;
    const id = `x${n}`;
    const project: "a" | "b" = n % 2 === 1 ? "a" : "b";
    const root = project === "a" ? "A" : "B";
    return { id, project, text: textOf(root), expect, fields: fieldsOf?.(id, root) };
  };
  /** What a taken record makes the editor hold: the controls, under ROOT, with the id it was found under. */
  const controlsHeld = (id: string, root: string): Record<string, unknown> =>
    Object.fromEntries(FIELDS.map((f) => [f, f === "id" ? id : f === "context-dir" ? root : handed(f, CONTROLS[f])]));

  for (const form of ["object", "pairs"] as const) {
    const twiceCases = (): Case[] => {
      const out: Case[] = [];
      for (const field of FIELDS) {
        for (const [_what, w1, w2] of TWICE) {
          out.push(nextCase("unusable", (root) => {
            const v1 = withRoot(valueFor(field, w1), root);
            const v2 = withRoot(valueFor(field, w2), root);
            return form === "object"
              ? withRoot(asObject(WITHOUT(field), `"${field}":${v1}`, `"${field}":${v2}`), root)
              : `${withRoot(asPairs(WITHOUT(field)), root).slice(0, -1)},["${field}",${v1}],["${field}",${v2}]]`;
          }));
        }
      }
      return out;
    };
    t(`a field TWICE, ${form === "object" ? "as an object" : "as an array of pairs"} — every field, five pairs of values, each isolated: refused through every door, the file left as it is`, 240_000, async () => {
      await throughEveryDoor(twiceCases(), `a field twice, ${form}`);
    });
  }

  // ── A KEY TWICE INSIDE A VALUE ───────────────────────────────────────
  /** A record without FIELD, with FIELD set to VALUE — as an object, and as an array of
   *  pairs (the whole record then is pairs). */
  const withFieldSetTo = (field: string, value: string): ((root: string, form: "object" | "pairs") => string) => (root, form) => {
    const v = withRoot(value, root);
    return form === "object" ? withRoot(asObject(WITHOUT(field), `"${field}":${v}`), root) : `${withRoot(asPairs(WITHOUT(field)), root).slice(0, -1)},["${field}",${v}]]`;
  };
  const bothForms = (
    expect: Case["expect"],
    textOf: (root: string, form: "object" | "pairs") => string,
    /** For a taken record: its fields that differ from the controls, as the JSON side reads the value. */
    differs?: (form: "object" | "pairs") => Record<string, unknown>,
  ): Case[] =>
    (["object", "pairs"] as const).flatMap((form) => [0, 1].map(() => nextCase(
      expect,
      (root) => textOf(root, form),
      expect === "usable" ? (id, root): Record<string, unknown> => ({ ...controlsHeld(id, root), ...differs?.(form) }) : undefined,
    )));
  /** A field holding a JSON value (as the JSON side reads it), the same in each form. */
  const holds = (field: string, value: unknown): ((form: "object" | "pairs") => Record<string, unknown>) => () => ({ [field]: read(value) });

  /** Texts that are no record at all: not an object. */
  const NO_RECORD = ["", " ", "42", "\"x\"", "[1,2]", "{", "not json", "null"];

  const structuralCases = (): Case[] => [
    // Grading round 8, finding 1: a repeated key INSIDE an entry, in each form of the record.
    ...bothForms("unusable", withFieldSetTo("approval-allow-list", '[{"tool":"a","tool":"b"}]')),
    ...bothForms("unusable", withFieldSetTo("approval-allow-list", '[[["tool","a"],["tool","b"]]]')),
    ...bothForms("unusable", withFieldSetTo("approval-allow-list", '[{"scope":"a","scope":"b"}]')),
    ...bothForms("unusable", withFieldSetTo("approval-allow-list", '[[["scope","a"],["scope","b"]]]')),
    ...bothForms("unusable", withFieldSetTo("approval-allow-list", '[{"tool":"a","tool":"b","scope":"s"}]')),
    // …and the same entries with every key once: taken (one key is enough for an entry).
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[{"tool":"a","scope":"s"}]'), holds("approval-allow-list", [{ tool: "a", scope: "s" }])),
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[[["tool","a"],["scope","s"]]]'), holds("approval-allow-list", [[["tool", "a"], ["scope", "s"]]])),
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[{"tool":"a"}]'), holds("approval-allow-list", [{ tool: "a" }])),
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[{},[["tool","b"]]]'), holds("approval-allow-list", [{}, [["tool", "b"]]])),
    // The same key in TWO entries is not a key twice: each entry is its own object.
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[{"tool":"a","scope":"s"},{"tool":"b","scope":"s"}]'), holds("approval-allow-list", [{ tool: "a", scope: "s" }, { tool: "b", scope: "s" }])),
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[[["tool","a"],["scope","s"]],[["tool","b"],["scope","s"]]]'), holds("approval-allow-list", [[["tool", "a"], ["scope", "s"]], [["tool", "b"], ["scope", "s"]]])),
    // Grading round 8, finding 2: a repeated key UNDER A FIELD THE EDITOR DOES NOT KNOW — at
    // the top of its value, one level down, in each form. The record stands.
    ...bothForms("usable", withFieldSetTo("a-field-it-does-not-know", '{"backend":1,"backend":2}')),
    ...bothForms("usable", withFieldSetTo("a-field-it-does-not-know", '[{"backend":1,"backend":2}]')),
    ...bothForms("usable", withFieldSetTo("a-field-it-does-not-know", '[["backend",1],["backend",2]]')),
    ...bothForms("usable", withFieldSetTo("a-field-it-does-not-know", '{"x":{"status":1,"status":2}}')),
    ...bothForms("usable", withFieldSetTo("a-field-it-does-not-know", '{"approval-allow-list":[{"tool":"a","tool":"b"}]}')),
    // An unknown field itself twice: the same.
    ...bothForms("usable", (root, form) => withRoot(form === "object" ? asObject(WITHOUT("zzz"), '"zzz":1,"zzz":2') : `${asPairs(WITHOUT("zzz")).slice(0, -1)},["zzz",1],["zzz",2]]`, root)),
    // A known field twice beside an unknown one twice: refused for the known one.
    ...bothForms("unusable", (root, form) => withRoot(form === "object" ? asObject(WITHOUT("backend"), '"backend":"claude","zzz":1,"backend":42,"zzz":2') : `${asPairs(WITHOUT("backend")).slice(0, -1)},["backend","claude"],["zzz",1],["backend",42],["zzz",2]]`, root)),
    // A repeated key one and two levels down INSIDE a field the editor knows: its value is
    // of another shape anyway, and the record is refused.
    ...bothForms("unusable", withFieldSetTo("backend", '{"x":1,"x":2}')),
    ...bothForms("unusable", withFieldSetTo("trust", '[{"a":1,"a":2}]')),
    ...bothForms("unusable", withFieldSetTo("turn-count", '{"x":{"y":1,"y":2}}')),
    // Texts that are no record at all (each under A and under B).
    ...NO_RECORD.flatMap((text) => [nextCase(null, () => text), nextCase(null, () => text)]),
  ];

  t("a key twice INSIDE a value — in an entry (each form), under an unknown field (each level, each form), under a known field; the same key in two entries; and texts that are no record", 300_000, async () => {
    await throughEveryDoor(structuralCases(), "a key twice inside a value");
  });
  /** An array nested so deep that the readers cannot convert it (the JSON parser accepts
   *  it), and one nested deep enough to show that the readers convert what they can. */
  const DEEP_BEYOND = `${"[".repeat(100_000)}${"]".repeat(100_000)}`;
  const DEEP_WITHIN = `${"[".repeat(200)}${"]".repeat(200)}`;
  /** The cases of grading round 9, through every door. */
  const roundNineCases = (): Case[] => [
    // A value the WRITER cannot carry back is not a value of the field. A number out of
    // range is among the shapes of every field above (a raw text: no writer of values can
    // write it). Here the allow list, whose entries have keys and values of their own: a
    // key such as __proto__, a lone surrogate, the empty string — all taken, and all read
    // back as they were held.
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[{"__proto__":"x","tool":"t","scope":"s"}]'), holds("approval-allow-list", JSON.parse('[{"__proto__":"x","tool":"t","scope":"s"}]'))),
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[{"tool":"\\ud800","scope":"s"}]'), holds("approval-allow-list", [{ tool: "\ud800", scope: "s" }])),
    ...bothForms("usable", withFieldSetTo("approval-allow-list", '[{"":""}]'), holds("approval-allow-list", [{ "": "" }])),
    // …and an entry whose __proto__ holds an object, or that gives a key twice: refused.
    ...bothForms("unusable", withFieldSetTo("approval-allow-list", '[{"__proto__":{"a":1},"tool":"t"}]')),
    ...bothForms("unusable", withFieldSetTo("approval-allow-list", '[{"tool":"a","tool":"b","scope":"s","__proto__":"x","__proto__":"y"}]')),

    // THE MAJOR FINDING: a SOUND record nested deeper than the readers convert. JSON.parse
    // accepts it; the reading fails; the file is KEPT. (Before: the door answered "no
    // record" for it, and the next save replaced it.) The same depth under a field the
    // editor knows — wrongly shaped, and past converting: kept. A depth the readers do
    // convert is judged by the table: sound under an unknown field, refused under a known one.
    ...bothForms("unusable", withFieldSetTo("a-field-it-does-not-know", DEEP_BEYOND)),
    ...bothForms("unusable", withFieldSetTo("trust", DEEP_BEYOND)),
    ...bothForms("usable", withFieldSetTo("a-field-it-does-not-know", DEEP_WITHIN)),
    ...bothForms("unusable", withFieldSetTo("trust", DEEP_WITHIN)),

    // THE SAME CLASS — THE OUTCOMES OF READING A FILE, each through every door. A file
    // that is there and whose text cannot be obtained is KEPT: it is not "no record".
    // (Before: it was replaced on the next save.) Only a text that is not JSON, or one
    // that holds no object, may be replaced — those are the NO_RECORD texts above.
    ...([
      ["bytes that are not UTF-8", Buffer.from([0xff, 0xfe, 0x7b])],
      ["JSON cut inside a multibyte character", Buffer.concat([Buffer.from('{"id":"x","backend":"claud'), Buffer.from([0xc3])])],
    ] as const).flatMap(([_what, bytes]) => [
      { ...nextCase("unusable", () => "<not UTF-8>"), file: "bytes" as const, bytes },
      { ...nextCase("unusable", () => "<not UTF-8>"), file: "bytes" as const, bytes },
    ]),
    // A sound record, in a file the editor may not read: kept unreadable — not replaced by a fresh one.
    { ...nextCase("unusable", () => "<mode 0>"), file: "unreadable" as const, bytes: Buffer.from(JSON.stringify({ ...CONTROLS, id: "main" })) },
    // A sound record, in a file the editor may not read: kept unreadable — not replaced by a fresh one.
    { ...nextCase("unusable", () => "<mode 0>"), file: "unreadable" as const, bytes: Buffer.from(JSON.stringify({ ...CONTROLS, id: "main" })) },
    { ...nextCase("unusable", () => "<a directory>"), file: "directory" as const },
    { ...nextCase("unusable", () => "<a directory>"), file: "directory" as const },

    // A sound record saved with a BYTE-ORDER MARK at its start (as editors on Windows
    // write): the mark is the encoding's, not the record's — taken like the same text
    // without it.
    ...bothForms("usable", (root, form) => `\ufeff${withRoot(form === "object" ? asObject({ ...CONTROLS, "context-dir": "@ROOT@" }) : asPairs({ ...CONTROLS, "context-dir": "@ROOT@" }), root)}`),
  ];

  t("grading round 9 — values the writer cannot carry back, deep nesting on both sides of the conversion, and every outcome of reading a file: kept or replaced", 300_000, async () => {
    await throughEveryDoor(roundNineCases(), "round 9");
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
      for (const form of WRITERS) e(editor, form.replace("{ID}", "main"));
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
        for (const form of READERS) e(editor, form.replace("{ID}", "main")); // …and no reader throws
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

  t("red first: the setter does not write a number the writer cannot carry back, makes the two zeros one, and holds an entry in the form the record holds it", 180_000, async () => {
    const daemon = makeRepo("fikra-rec-daemon");
    const a = makeRepo("fikra-rec-a");
    process.chdir(daemon);
    writeRecord(record(a), { ...CONTROLS, "context-dir": a, "turn-count": 3 });
    const editor = await editorFor(a);
    e(editor, "(require-module fikra/backend-pausing)");
    e(editor, "(fikra/thread/fikra-thread-init)");
    const fieldJson = (name: string): unknown => json(e(editor, `(fikra/thread/fikra-thread-field "${name}")`));
    // A number out of range (infinity) is a number — and the writer would write null for it.
    for (const field of ["turn-count", "last-at"]) {
      for (const literal of ['(string-to-number "1e400")', '(string-to-number "-1e400")']) {
        e(editor, `(fikra/thread/fikra-thread-set-field "${field}" 5)`);
        e(editor, `(fikra/thread/fikra-thread-set-field "${field}" ${literal})`);
        expect(fieldJson(field), `${field} <- ${literal}`).toBe(5); // not written
      }
    }
    // The other zero is the same number: it is held as the zero the writer writes.
    e(editor, '(fikra/thread/fikra-thread-set-field "turn-count" (string-to-number "-0"))');
    expect(Object.is(e(editor, '(fikra/thread/fikra-thread-field "turn-count")').value, 0), "the zero held is the zero written").toBe(true);
    // An entry given as a hash-map (as the editor makes a fresh one) is held as the pairs a
    // reload gives: what the editor holds is what its file holds.
    e(editor, '(fikra/thread/fikra-thread-set-field "approval-allow-list" (list (hashmap "tool" "hammer" "scope" "s1")))');
    expect(JSON.stringify(fieldJson("approval-allow-list"))).toBe(JSON.stringify([[["tool", "hammer"], ["scope", "s1"]]]));
    e(editor, "(fikra/thread/fikra-thread-save)");
    expect(JSON.parse(readFileSync(record(a), "utf8"))["approval-allow-list"]).toEqual([{ tool: "hammer", scope: "s1" }]);
    const again = await editorFor(a);
    e(again, "(require-module fikra/backend-pausing)");
    e(again, "(fikra/thread/fikra-thread-init)");
    expect(e(again, '(require-module fikra/backend-pausing) (fikra/backend-pausing/fikra-pausing-allow-matches-p "hammer" "s1")').value).toBe(true);
    expect(JSON.stringify(json(e(again, '(fikra/thread/fikra-thread-field "approval-allow-list")')))).toBe(JSON.stringify([[["tool", "hammer"], ["scope", "s1"]]]));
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
