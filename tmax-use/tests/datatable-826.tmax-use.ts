/**
 * @file datatable-826.tmax-use.ts
 * @description #826 (RFC-063, piece 1): the headings that carry a state tag, opened through the real client as a user
 * does — renamed with the datatable by #851 (the view is the flat list of #851).
 *
 * One measure. The daemon is started by the runner of tmax-use on a private socket. The view is opened by the keys a
 * user presses for a command of M-x (`SPC ;`, the name, Enter). Then on the view: `j` and `Enter` open the file of a task
 * on its heading, `g` reads the files again after a change on the disk, and `q` closes the view.
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';

const literal = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

test('#826: M-x markdown-datatable opens the datatable; Enter jumps to the heading; g reads the files again; q closes the view', async ({ frame, tmpDir }) => {
  const lines = ['# Daily', '', '## call the bank #next', '', '### a subtask of the bank #todo #tmax', ''];
  const folder = join(tmpDir, 'journal');
  const file = join(folder, 'daily.md');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(file, `${lines.join('\n')}\n`, 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(markdown-datatable-folders-set (list ${literal(folder)}))`);

  // the keys of a user: the prefix of M-x, the name of the command, Enter
  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys('markdown-datatable');
  await frame.keys('<Enter>');
  // the command asks which view to open: Enter on the empty prompt opens the default view
  await frame.keys('<Enter>');

  const shown = await frame.bufferName();
  if (shown !== '*Datatable*') throw new Error(`expected the buffer *Datatable* after M-x markdown-datatable, got ${JSON.stringify(shown)}`);
  const mode = await frame.majorMode();
  if (mode !== 'datatable') throw new Error(`expected the major mode datatable, got ${JSON.stringify(mode)}`);
  const text = await frame.bufferText();
  for (const row of [`Datatable: ${folder} (2 tasks)`, 'TODO      daily.md:       a subtask of the bank', 'NEXT      daily.md:       call the bank']) {
    if (!text.includes(row)) throw new Error(`the datatable does not hold the row ${JSON.stringify(row)}; it holds:\n${text}`);
  }
  if (text.includes('Todo (1)') || text.includes('Next (1)')) throw new Error(`the datatable still groups its rows under state headers (#851: one list):\n${text}`);
  let cursor = await frame.cursor();
  const first = text.split('\n').findIndex((line) => line.includes('a subtask of the bank'));
  if (first < 0 || cursor.line !== first) throw new Error(`expected the cursor on the first task (line ${first}), got ${JSON.stringify(cursor)}`);

  // j moves by task in the view (the key of the datatable now, not the key of the normal state), k comes back
  await frame.keys('j');
  cursor = await frame.cursor();
  const second = text.split('\n').findIndex((line) => line.includes('call the bank'));
  if (cursor.line !== second) throw new Error(`expected the cursor on line ${second} after j, got ${JSON.stringify(cursor)}`);
  await frame.keys('k');
  // Enter opens the file of the task under the cursor on its heading
  await frame.keys('<Enter>');
  const opened = await frame.bufferName();
  if (opened !== file) throw new Error(`expected the file of the task after Enter, got ${JSON.stringify(opened)}`);
  cursor = await frame.cursor();
  if (cursor.line !== lines.indexOf('### a subtask of the bank #todo #tmax')) throw new Error(`expected the cursor on the heading (line 4), got ${JSON.stringify(cursor)}`);

  // a task typed into the file by another program: g reads the files again
  await frame.eval('(switch-to-buffer "*Datatable*")');
  await fs.appendFile(file, '\n## read the paper #todo\n', 'utf-8');
  const row = `TODO      daily.md:       read the paper`;
  await frame.keys('g');
  const again = await frame.bufferText();
  if (await frame.bufferName() !== '*Datatable*') throw new Error(`expected the datatable after g, got ${JSON.stringify(await frame.bufferName())}`);
  if (!again.includes('Datatable: ') || !again.includes(row)) throw new Error(`the view does not hold the row ${JSON.stringify(row)} after g; it holds:\n${again}`);

  // q closes the view
  await frame.keys('q');
  const after = await frame.bufferName();
  if (after === '*Datatable*') throw new Error('expected the datatable closed after q');
  const left = await frame.eval('(if (member "*Datatable*" (buffer-list)) "still there" "gone")');
  if (left.trim() !== '"gone"' && left.trim() !== 'gone') throw new Error(`expected no buffer *Datatable* after q, got ${JSON.stringify(left)}`);
  if (after !== start) throw new Error(`expected the buffer the user was in after q, got ${JSON.stringify(after)}`);
});
