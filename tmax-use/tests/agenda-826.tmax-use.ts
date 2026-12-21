/**
 * @file agenda-826.tmax-use.ts
 * @description #826 (RFC-063, piece 1): the agenda opened through the real client as a user does.
 *
 * One measure. The daemon is started by the runner of tmax-use on a private socket. The view is opened by the keys a
 * user presses for a command of M-x (`SPC ;`, the name, Enter): no key is bound to the agenda. Then on the view:
 * `j` and `Enter` open the file of a task on its heading, `g` reads the files again after a change on the disk, and `q`
 * closes the view.
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';

const literal = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

test('#826: M-x markdown-agenda opens the agenda; Enter jumps to the heading; g reads the files again; q closes the view', async ({ frame, tmpDir }) => {
  const lines = ['# Daily', '', '## call the bank #next', '', '### a subtask of the bank #todo #tmax', ''];
  const folder = join(tmpDir, 'journal');
  const file = join(folder, 'daily.md');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(file, `${lines.join('\n')}\n`, 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(markdown-agenda-folders-set (list ${literal(folder)}))`);

  // the keys of a user: the prefix of M-x, the name of the command, Enter
  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys('markdown-agenda');
  await frame.keys('<Enter>');

  const shown = await frame.bufferName();
  if (shown !== '*Agenda*') throw new Error(`expected the buffer *Agenda* after M-x markdown-agenda, got ${JSON.stringify(shown)}`);
  const mode = await frame.majorMode();
  if (mode !== 'agenda') throw new Error(`expected the major mode agenda, got ${JSON.stringify(mode)}`);
  const text = await frame.bufferText();
  for (const row of [`Agenda: ${folder} (2 tasks)`, 'Todo (1)', '#todo  #tmax  daily.md:5  a subtask of the bank', 'Next (1)', '#next  daily.md:3  call the bank']) {
    if (!text.includes(row)) throw new Error(`the agenda does not hold the row ${JSON.stringify(row)}; it holds:\n${text}`);
  }
  let cursor = await frame.cursor();
  if (cursor.line !== 3) throw new Error(`expected the cursor on the first task (line 3), got ${JSON.stringify(cursor)}`);

  // j and k move by a line in the view (keys of the normal state): down to the title of a group and back to the task
  await frame.keys('j');
  cursor = await frame.cursor();
  if (cursor.line !== 4) throw new Error(`expected the cursor on line 4 after j, got ${JSON.stringify(cursor)}`);
  await frame.keys('k');
  // Enter opens the file of the task under the cursor on its heading
  await frame.keys('<Enter>');
  const opened = await frame.bufferName();
  if (opened !== file) throw new Error(`expected the file of the task after Enter, got ${JSON.stringify(opened)}`);
  cursor = await frame.cursor();
  if (cursor.line !== lines.indexOf('### a subtask of the bank #todo #tmax')) throw new Error(`expected the cursor on the heading (line 4), got ${JSON.stringify(cursor)}`);

  // a task typed into the file by another program: g reads the files again
  await frame.eval('(switch-to-buffer "*Agenda*")');
  await fs.appendFile(file, '\n## read the paper #todo\n', 'utf-8');
  const onDisk = (await fs.readFile(file, 'utf-8')).split('\n');
  const row = `#todo  daily.md:${onDisk.indexOf('## read the paper #todo') + 1}  read the paper`;
  await frame.keys('g');
  const again = await frame.bufferText();
  if (await frame.bufferName() !== '*Agenda*') throw new Error(`expected the agenda after g, got ${JSON.stringify(await frame.bufferName())}`);
  if (!again.includes('Agenda: ') || !again.includes(row)) throw new Error(`the view does not hold the row ${JSON.stringify(row)} after g; it holds:\n${again}`);

  // q closes the view
  await frame.keys('q');
  const after = await frame.bufferName();
  if (after === '*Agenda*') throw new Error('expected the agenda closed after q');
  const left = await frame.eval('(if (member "*Agenda*" (buffer-list)) "still there" "gone")');
  if (left.trim() !== '"gone"' && left.trim() !== 'gone') throw new Error(`expected no buffer *Agenda* after q, got ${JSON.stringify(left)}`);
});
