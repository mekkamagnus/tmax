/**
 * @file datatable-863.tmax-use.ts
 * @description SPEC-863 (the row engine), piece 1: the datatable stands on the engine of the rows, and through the
 * real client it answers its keys as before — and `q` gives the buffer the user was in back BY ITS IDENTITY, with its
 * cursor where it was when the view opened.
 *
 * The daemon is started by the runner of tmax-use on a private socket, from the tree of the worktree. Every key is
 * pressed by the key a terminal sends. The view is opened by the keys of a command of M-x.
 *
 * 1. `j`, `k` move by task; `x` marks (a star on the row); `X` unmarks it; `Tab` opens the task in the other window.
 * 2. `q`: the window shows the buffer the user was in, on the line and the column the cursor had there, and the status
 *    line is empty. Before the row engine `q` left the cursor at the top of that buffer.
 * 3. `q` again from a view opened while another buffer was current: that buffer is the one shown.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';

const literal = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const plain = (line: string): string => line.replace(/\x1b\[[0-9;;]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');

test('SPEC-863 piece 1: the datatable on the engine of the rows answers its keys; q gives the buffer before back with its cursor', async ({ frame, tmpDir, artifactsDir }) => {
  const daily = ['# Daily', '## call the bank #next', '### a subtask of the bank #todo'];
  const folder = join(tmpDir, 'journal');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(join(folder, 'daily.md'), `${daily.join('\n')}\n`, 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\nsecond line\nthird line\nfourth line\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(markdown-datatable-folders-set (list ${literal(folder)}))`);

  // the cursor of the user: the second line, the fourth cell, by the keys of the normal state
  await frame.keys('j');
  await frame.keys('lll');
  const before = await frame.cursor();
  if (before.line !== 1 || before.col !== 3) throw new Error(`the setup proves its cursor: ${JSON.stringify(before)} (line 1, column 3 wanted)`);

  // the keys of a user: the prefix of M-x, the name of the command, Enter; Enter on the empty prompt
  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys('markdown-datatable');
  await frame.keys('<Enter>');
  await frame.keys('<Enter>');
  if ((await frame.bufferName()) !== '*Datatable*') throw new Error(`expected the buffer *Datatable*, got ${JSON.stringify(await frame.bufferName())}`);

  // ── 1. the keys of the view, through the engine ──────────────────────────────────────────────────────
  const rowLine = async (): Promise<number> => (await frame.cursor()).line;
  const screen = async (): Promise<string[]> => (await frame.capture({ width: 80, height: 30 })).lines.map(plain);
  const rowOf = (lines: readonly string[], text: string): string => {
    const found = lines.find((line) => line.slice(2).includes(text));
    if (!found) throw new Error(`no row of the screen holds ${JSON.stringify(text)}:\n${lines.join('\n')}`);
    return found;
  };
  const first = await rowLine();
  await frame.keys('j');
  const second = await rowLine();
  if (!(second > first)) throw new Error(`j did not go to the row after: ${first} then ${second}`);
  await frame.keys('k');
  if ((await rowLine()) !== first) throw new Error(`k did not come back to the row before (${first})`);
  // the second row is the task the rest of the measure reads: call the bank
  await frame.keys('j');
  if (!rowOf([(await screen())[(await rowLine())] ?? ''], 'call the bank')) throw new Error('the second row is not the task expected');
  await frame.keys('x');
  // a line that says how many rows are marked stands now over the rows: the row moved one line down, the cursor with it
  let line = rowOf(await screen(), 'call the bank').slice(0, 1);
  if (line !== '*') throw new Error(`x did not put a star on the row under the cursor: ${JSON.stringify(line)}`);
  if (!rowOf([(await screen())[(await rowLine())] ?? ''], 'call the bank')) throw new Error('the star moved the cursor off the row of the task');
  await frame.keys('X');
  line = rowOf(await screen(), 'call the bank').slice(0, 1);
  if (line === '*') throw new Error('X did not take the star off the row');
  await frame.keys('<Tab>');
  if (!(await frame.bufferName()).endsWith('daily.md')) throw new Error(`Tab did not open the file of the task in the other window: ${JSON.stringify(await frame.bufferName())}`);
  const other = await frame.cursor();
  if (other.line !== 1) throw new Error(`Tab did not land on the heading of the task: ${JSON.stringify(other)}`);

  // back in the window of the list: the view is still there, with its rows (they are the engine's now)
  await frame.eval('(window-prev)');
  if ((await frame.bufferName()) !== '*Datatable*') throw new Error(`the list is not in its window: ${JSON.stringify(await frame.bufferName())}`);

  // ── 2. q: the buffer before, by its identity, with its cursor ────────────────────────────────────────
  await frame.keys('q');
  const shown = await frame.bufferName();
  if (shown !== start) throw new Error(`q did not show the buffer the user was in: ${JSON.stringify(shown)}`);
  const after = await frame.cursor();
  if (after.line !== before.line || after.col !== before.col) throw new Error(`q did not put the cursor back where it was: ${JSON.stringify(after)} against ${JSON.stringify(before)}`);
  if (String(await frame.eval('(editor-status)')) !== '') throw new Error(`the status line carries a message of the list after q: ${JSON.stringify(await frame.eval('(editor-status)'))}`);
  const lists = String(await frame.eval('(buffer-list)'));
  if (lists.includes('*Datatable*')) throw new Error(`the buffer of the view is still there after q: ${lists}`);

  // ── 3. a view opened from another buffer: that buffer is the one q shows ────────────────────────────
  const second_ = join(tmpDir, 'another.txt');
  await fs.writeFile(second_, 'another buffer\n', 'utf-8');
  await frame.openFile(second_);
  await frame.eval('(cursor-move 0 5)');
  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys('markdown-datatable');
  await frame.keys('<Enter>');
  await frame.keys('<Enter>');
  if ((await frame.bufferName()) !== '*Datatable*') throw new Error('the view did not open the second time');
  await frame.keys('q');
  if ((await frame.bufferName()) !== second_) throw new Error(`q did not show the buffer the view was opened from: ${JSON.stringify(await frame.bufferName())}`);
  const last = await frame.cursor();
  if (last.line !== 0 || last.col !== 5) throw new Error(`the cursor is not where it was in that buffer: ${JSON.stringify(last)}`);

  await fs.writeFile(join(artifactsDir, 'q.txt'), `before ${JSON.stringify(before)}; after ${JSON.stringify(after)}; last ${JSON.stringify(last)}\n`, 'utf-8');
});
