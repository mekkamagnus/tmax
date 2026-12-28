/**
 * @file multi-step.tmax-use.ts
 * @description Multi-step integration scenario: open file, enter insert mode,
 *   type text, escape, save, verify buffer. Exercises the full Frame API
 *   chain against a real daemon.
 */
import { test, expect } from '../test/index.ts';
import type { PromiseFrame } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';

// #499. A question of `read-string` typed as a user does, through the real client: one key by one key. Before it
// `SPC p s` searched at once with the empty pattern (every line of the project was listed) and `, f` made the sparse
// tree with the empty word: no question opened.
/** A text as the literal of a T-Lisp string. */
const literal = (text: string): string => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
/** What the editor answers for a form: the text of a string, with or without the quotes the client may print around it. */
const unquoted = (answer: string): string => {
  const trimmed = answer.trim();
  return /^".*"$/.test(trimmed) ? trimmed.slice(1, -1) : trimmed;
};
/** The question that is open: the state of the editor, the prompt and the text typed in it. Read while a question is open alone. */
async function question(frame: PromiseFrame): Promise<{ state: string; prompt: string; input: string }> {
  return {
    state: unquoted(await frame.mode()),
    prompt: unquoted(await frame.eval('(hashmap-get (minibuffer-state-get) "prompt")')),
    input: unquoted(await frame.eval('(hashmap-get (minibuffer-state-get) "input")')),
  };
}
/** Why the question open is not the one expected (the blank the code prints after a prompt is not compared); "" when it is. */
function difference(found: { state: string; prompt: string; input: string }, state: string, prompt: string, input: string): string {
  return found.state === state && found.prompt.replace(/ +$/, "") === prompt && found.input === input ? "" : `got ${JSON.stringify(found)}`;
}

test('#499: SPC p s asks for the pattern in the minibuffer; the pattern typed, then Enter, is the pattern searched', async ({ frame, tmpDir }) => {
  const root = join(tmpDir, 'project');
  await fs.mkdir(join(root, 'keep'), { recursive: true });
  await fs.writeFile(join(root, 'a.txt'), 'alpha has it\n', 'utf-8');
  await fs.writeFile(join(root, 'keep', 'b.txt'), 'beta has it\n', 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(project-root-set ${literal(root)})`);

  // the keys of a user: SPC, p, s. The question opens and nothing is searched before the answer
  await frame.keys(' ');
  await frame.keys('p');
  await frame.keys('s');
  // the screen shows the question (what the user sees); the session says which question it is
  await expect(frame).screenContains('Search:');
  const opened = await question(frame);
  const openedNot = difference(opened, "mx", "Search:", "");
  if (openedNot) throw new Error(`expected the question "Search: " open with nothing typed, ${openedNot}`);
  if (await frame.bufferName() !== start) throw new Error(`expected the buffer of the user shown while the question is open, got ${JSON.stringify(await frame.bufferName())}`);
  await frame.keys('beta');
  await expect(frame).screenContains('Search: beta');
  const typed = await question(frame);
  const typedNot = difference(typed, "mx", "Search:", "beta");
  if (typedNot) throw new Error(`expected "beta" typed in the question, ${typedNot}`);
  await frame.keys('<Enter>');
  if (await frame.mode() !== 'normal') throw new Error(`expected the normal state after Enter, got ${JSON.stringify(await frame.mode())}`);
  if (await frame.bufferName() !== '*Search Results*') throw new Error(`expected the buffer *Search Results* after Enter, got ${JSON.stringify(await frame.bufferName())}`);
  const results = await frame.bufferText();
  // SPEC-863 (piece 3): *Search Results* is a list of the row engine now. A row is the line format — two blanks, the
  // path of the file RELATIVE TO THE ROOT of the project in its band of 15 cells with its colon, a blank, the number of
  // its line right-aligned in its band of 6 cells with its colon, a blank, the text —, where this row once read the
  // loose line `<root>/keep/b.txt:1: beta has it` of main
  const line = `  ${'keep/b.txt:'.padEnd(15)} ${'1:'.padStart(6)} beta has it`;
  if (!results.includes(line)) throw new Error(`the results do not hold the line ${JSON.stringify(line)}; they hold:\n${results}`);
  if (results.includes('alpha has it')) throw new Error(`the results hold a line the pattern typed is not in; they hold:\n${results}`);

  // Escape closes the question and searches nothing: the results of the search before are shown as they were
  await frame.keys(' ');
  await frame.keys('p');
  await frame.keys('s');
  await frame.keys('alp');
  await frame.keys('<Esc>');
  if (await frame.mode() !== 'normal') throw new Error(`expected the normal state after Escape, got ${JSON.stringify(await frame.mode())}`);
  if (await frame.bufferName() !== '*Search Results*') throw new Error(`expected the buffer *Search Results* after Escape, got ${JSON.stringify(await frame.bufferName())}`);
  if ((await frame.bufferText()).includes('alpha has it')) throw new Error('the search ran after Escape');
});

test('#499: , f asks for the word in the minibuffer; the word typed, then Enter, is the word the sparse tree is made with', async ({ frame, tmpDir }) => {
  const file = join(tmpDir, 'notes.md');
  await fs.writeFile(file, '# Title\n## Important\ncontent\n## Other\nmore content\n', 'utf-8');
  await frame.openFile(file);
  if (await frame.majorMode() !== 'markdown') throw new Error(`expected the major mode markdown, got ${JSON.stringify(await frame.majorMode())}`);

  await frame.keys(',');
  await frame.keys('f');
  await expect(frame).screenContains('Filter:');
  const opened = await question(frame);
  const openedNot = difference(opened, "mx", "Filter:", "");
  if (openedNot) throw new Error(`expected the question "Filter: " open with nothing typed, ${openedNot}`);
  await frame.keys('Important');
  await expect(frame).screenContains('Filter: Important');
  const typed = await question(frame);
  const typedNot = difference(typed, "mx", "Filter:", "Important");
  if (typedNot) throw new Error(`expected "Important" typed in the question, ${typedNot}`);
  await frame.keys('<Enter>');
  if (await frame.mode() !== 'normal') throw new Error(`expected the normal state after Enter, got ${JSON.stringify(await frame.mode())}`);
  if (await frame.bufferName() !== file) throw new Error(`expected the buffer of the note after Enter, got ${JSON.stringify(await frame.bufferName())}`);
  const status = await frame.statusLine();
  if (!status.includes('Sparse tree: matching Important')) throw new Error(`expected the note of the sparse tree with the word typed, got ${JSON.stringify(status)}`);
  // the heading that does not hold the word is folded (it was not with the empty word)
  const folded = (await frame.eval('(fold-is-collapsed 3)')).trim();
  if (folded !== 'true' && folded !== 't') throw new Error(`expected the heading "Other" folded, got ${JSON.stringify(folded)}`);
});

// The command has no key: it is reached as a user reaches any command, by M-x (SPC ;, the name, Enter). Before #499
// it went on with the empty string and said Cancelled at once: no question opened and nothing was inserted.
test('#499: M-x markdown-insert-link-to-file asks the name in the minibuffer; the name typed, then Enter, inserts the wiki link', async ({ frame, tmpDir }) => {
  const file = join(tmpDir, 'links.md');
  await fs.writeFile(file, 'one\n', 'utf-8');
  await frame.openFile(file);

  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys('markdown-insert-link-to-file');
  await frame.keys('<Enter>');
  await expect(frame).screenContains('Link to:');
  const opened = await question(frame);
  const openedNot = difference(opened, "mx", "Link to:", "");
  if (openedNot) throw new Error(`expected the question "Link to: " open with nothing typed, ${openedNot}`);
  await frame.keys('note-b');
  await expect(frame).screenContains('Link to: note-b');
  const typed = await question(frame);
  const typedNot = difference(typed, "mx", "Link to:", "note-b");
  if (typedNot) throw new Error(`expected "note-b" typed in the question, ${typedNot}`);
  await frame.keys('<Enter>');
  if (await frame.mode() !== 'normal') throw new Error(`expected the normal state after Enter, got ${JSON.stringify(await frame.mode())}`);
  const text = await frame.bufferText();
  if (!text.includes('[[note-b]]') || text.replace('[[note-b]]', '').trim() !== 'one') throw new Error(`expected the link [[note-b]] inserted in the note and nothing else; the note holds:\n${text}`);
});

test('open → insert → type → escape → verify buffer', async ({ frame, tmpDir }) => {
  const path = join(tmpDir, 'multi.txt');
  await fs.writeFile(path, 'AAA\nBBB\nCCC\n', 'utf-8');
  await frame.openFile(path);
  await frame.eval('(cursor-move 0 0)');

  // Move to end of first line, enter insert mode, type.
  await frame.keys('j');          // down a line
  await frame.keys('A');          // append at end of line
  await frame.keys(', inserted'); // type text
  await frame.keys('<Esc>');      // back to normal

  // Verify buffer now contains the inserted text.
  await expect(frame).toHaveBufferTextContaining(', inserted');
});

test('navigation across lines via hjkl', async ({ frame, tmpDir }) => {
  const path = join(tmpDir, 'nav.txt');
  await fs.writeFile(path, 'aaaa\nbbbb\ncccc\n', 'utf-8');
  await frame.openFile(path);
  await frame.eval('(cursor-move 0 0)');

  // j moves down.
  await frame.keys('j');
  let cursor = await frame.cursor();
  if (cursor.line !== 1) throw new Error(`expected line 1 after j, got ${cursor.line}`);

  // Another j moves down again.
  await frame.keys('j');
  cursor = await frame.cursor();
  if (cursor.line !== 2) throw new Error(`expected line 2 after second j, got ${cursor.line}`);

  // k moves back up.
  await frame.keys('k');
  cursor = await frame.cursor();
  if (cursor.line !== 1) throw new Error(`expected line 1 after k, got ${cursor.line}`);
});

test('eval returns T-Lisp evaluation result', async ({ frame }) => {
  const r = await frame.eval('(length "hello")');
  if (r.trim() !== '5') throw new Error(`expected "5", got ${JSON.stringify(r)}`);
});
