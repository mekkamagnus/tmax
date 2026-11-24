#!/usr/bin/env python3
"""Hygiene (the r162 review's F5/F6): the fixtures stop leaking.

(a) test/helpers/editor-fixture.ts made a fresh log directory for EVERY
    editor and never removed one — 521,403 on disk across 206 test files.
    The directories are now swept when the test process exits.
(b) The ollama suite's stub server outlived a killed run (one was alive
    for 19 hours). It now exits when the runner's stdin pipe closes.
(c) fikra-thread-context.test.ts: the afterAll sat inside the FIRST
    describe, so the second leaked its directories (881 on disk).

Run from the worktree root. Every anchor must match before anything is
written; typecheck afterwards.
"""


def swap(text, old, new, label, count=1):
    n = text.count(old)
    assert n == count, "%s: anchor found %d times (expected %d)" % (label, n, count)
    return text.replace(old, new)


# ── (a) the shared fixture ────────────────────────────────────────────
p = "test/helpers/editor-fixture.ts"
s = open(p, encoding="utf-8").read()
s = swap(s, 'import { mkdtempSync } from "node:fs";', 'import { mkdtempSync, rmSync } from "node:fs";', "fixture import")
s = swap(s, '''function isolatedLogPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "tmax-test-log-"));
  return join(dir, "messages.log");
}''', '''// Every log directory made below, removed when the test process exits.
// None was ever removed: 521,403 had piled up in the temp directory when
// an independent review counted them (this helper serves 206 test files).
const isolatedLogDirs: string[] = [];
let isolatedLogSweepArmed = false;
function isolatedLogPath(): string {
  const dir = mkdtempSync(join(tmpdir(), "tmax-test-log-"));
  isolatedLogDirs.push(dir);
  if (!isolatedLogSweepArmed) {
    isolatedLogSweepArmed = true;
    process.on("exit", () => {
      for (const d of isolatedLogDirs) {
        try {
          rmSync(d, { recursive: true, force: true });
        } catch {
          /* a directory another hand already removed, or still busy */
        }
      }
    });
  }
  return join(dir, "messages.log");
}''', "isolatedLogPath")
open(p, "w", encoding="utf-8").write(s)

# ── (b) the stub dies with its runner ─────────────────────────────────
p = "test/unit/fikra-backend-ollama.test.ts"
s = open(p, encoding="utf-8").read()
s = swap(s, '''  writeFileSync(script, `
const fs = require("node:fs");
''', '''  writeFileSync(script, `
const fs = require("node:fs");
// Die with the test runner. It holds this process's stdin; when the
// runner goes — even killed -9 — the pipe closes and this exits. (A
// killed run used to leave a stub server alive for hours.)
process.stdin.on("end", () => process.exit(0));
process.stdin.resume();
''', "stub template")
s = swap(s, '''  stubProc = Bun.spawn(["bun", "run", script, bodiesFile], { stdout: "pipe", stderr: "inherit" });''',
            '''  stubProc = Bun.spawn(["bun", "run", script, bodiesFile], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });''', "stub spawn")
open(p, "w", encoding="utf-8").write(s)

# ── (c) thread-context: the cleanup covers every describe ─────────────
p = "test/unit/fikra-thread-context.test.ts"
s = open(p, encoding="utf-8").read()
s = swap(s, '''describe("#298 client-context thread roots", () => {
  afterAll(() => {
    process.chdir(originalCwd);
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });
''', '''// File scope, not the first describe's: inside it, the SECOND describe's
// directories were never removed (881 had piled up in the temp directory).
afterAll(() => {
  process.chdir(originalCwd);
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe("#298 client-context thread roots", () => {
''', "thread-context afterAll")
open(p, "w", encoding="utf-8").write(s)
print("hygiene applied")
