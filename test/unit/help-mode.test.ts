/**
 * @file help-mode.test.ts
 * @description SPEC-110 (#177) — help-mode cross-references + history in *Help*.
 *   *Help* is now read-only in major-mode "help"; RET follows symbols; TAB
 *   cycles [name] references; l/r navigate history; q buries. Reference
 *   detection via help-scan-references on [name] patterns in the text.
 */
import { test, expect, beforeEach, afterEach } from 'bun:test';
import { Editor } from '../../src/editor/editor.ts';
import { TerminalIOImpl } from '../../src/core/terminal.ts';
import { FileSystemImpl } from '../../src/core/filesystem.ts';
import { TmaxServer } from '../../src/server/server.ts';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

let savedHome: string | undefined;
let fakeHome: string;

beforeEach(() => {
  fakeHome = mkdtempSync(join(tmpdir(), 'tmax-helpmode-home-'));
  savedHome = process.env.HOME;
  process.env.HOME = fakeHome;
});

afterEach(() => {
  process.env.HOME = savedHome;
  rmSync(fakeHome, { recursive: true, force: true });
});

async function startedEditor(): Promise<{ editor: Editor; server: TmaxServer }> {
  const editor = new Editor(new TerminalIOImpl(true), new FileSystemImpl());
  const server = new TmaxServer(undefined, true, editor, undefined, true);
  await server.startEditor();
  return { editor, server };
}

function evalStr(editor: Editor, expr: string): any {
  const r = editor.getInterpreter().execute(expr);
  if (r?._tag !== 'Right') throw new Error(`${expr} failed: ${(r as any)?.left?.message ?? r}`);
  return (r as any).right.value;
}

test('*Help* is in major-mode "help" after describe-function', async () => {
  const { editor, server } = await startedEditor();
  try {
    editor.executeCommand('(describe-function "save-buffer")');
    editor.executeCommand('(buffer-switch "*Help*")');
    const major = editor.getState().currentMajorMode ?? '';
    expect(major).toBe('help');
    // The *Help* buffer should contain the describe-function output.
    const text = evalStr(editor, '(buffer-text)');
    expect(text).toContain('save-buffer');
  } finally {
    try { await server.shutdown(); } catch { /* best-effort */ }
  }
}, 30_000);

test('help-scan-references finds [name] patterns in apropos output', async () => {
  const { editor, server } = await startedEditor();
  try {
    editor.executeCommand('(apropos-run "save")');
    editor.executeCommand('(buffer-switch "*Help*")');
    const refs = editor.getInterpreter().execute('(help-scan-references)');
    expect(refs?._tag).toBe('Right');
    const refList = ((refs as any)?.right?.value ?? []) as any[];
    expect(refList.length).toBeGreaterThan(0);
    const names = refList.map((r) => r.value?.[1]?.value);
    expect(names.some((n: string) => /save/i.test(n))).toBe(true);
  } finally {
    try { await server.shutdown(); } catch { /* best-effort */ }
  }
}, 30_000);

test('help-follow describes the symbol at point', async () => {
  const { editor, server } = await startedEditor();
  try {
    // Render apropos output with [name] references.
    editor.executeCommand('(apropos-run "save")');
    editor.executeCommand('(buffer-switch "*Help*")');
    // Move cursor to a line with [save-buffer] and follow.
    // apropos-run puts the buffer in help-mode with references detected.
    // Find the first reference and move to it.
    const refs = editor.getInterpreter().execute('(help-scan-references)');
    const refList = ((refs as any)?.right?.value ?? []) as any[];
    if (refList.length > 0) {
      const line = refList[0].value[0].value as number;
      editor.executeCommand(`(cursor-move ${line} 1)`);
      // help-follow should describe the symbol and re-render *Help*.
      editor.executeCommand('(help-follow)');
      const text = evalStr(editor, '(buffer-text)');
      // *Help* should now show a describe-function page (not apropos list).
      expect(text).toContain('Function:');
    }
  } finally {
    try { await server.shutdown(); } catch { /* best-effort */ }
  }
}, 30_000);

test('help-mode bindings are scoped to major-mode "help"', async () => {
  const src = await Bun.file('src/tlisp/core/commands/describe.tlisp').text();
  expect(src).toContain('(key-bind "RET" "(help-follow)" "normal" "help")');
  expect(src).toContain('(key-bind "TAB" "(help-next-ref)" "normal" "help")');
  expect(src).toContain('(key-bind "l" "(help-back)" "normal" "help")');
  expect(src).toContain('(key-bind "r" "(help-forward)" "normal" "help")');
  expect(src).toContain('(key-bind "q" "(help-bury)" "normal" "help")');
});
