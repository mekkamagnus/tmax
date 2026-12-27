/**
 * @file datatable-853.tmax-use.ts
 * @description #853 (RFC-063, section 13.4 part 2, section 15): the saved views of the datatable, through the client
 * door of the harness of tmax-use — `M-x markdown-datatable` asks which view to open, with the list of the views on the
 * screen before a key; a view of three blocks opens in `*Datatable: gtd*` with the header and the count of each block on
 * the screen; a block that selects nothing is not on the screen; `j` and `k` step over a header; `Enter`, `t`, `x` and
 * `R` in the second block act on the task under the cursor; the default view opens with no header.
 *
 * What each block keeps is written here, from the tables of the fixture; the files on the disk are compared with a
 * copy kept before a key changes them.
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test, expect, type PromiseFrame } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';
const literal = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const plain = (line: string): string => line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');

/** The lines of the two files of the fixture: a heading by line, its place in the file the row names. */
const DAILY = [
  '## fix the parser crash #todo #tmax',
  '## call the bank #next #errand',
  '## write the RFC #completed #tmax',
];
const NOTE = [
  '## Write the renderer spike #next #tmax',
  '## file the issue #cancelled',
  '## read the chapter #todo #learning',
];
/** What each block keeps, as (its file as given, the line of its heading), read by hand from the tables. */
const KEPT: Record<string, [string, number][]> = {
  todo: [['daily.md', 0], ['note.md', 2]],
  next: [['daily.md', 1], ['note.md', 0]],
  completed: [['daily.md', 2]],
  tmax: [['daily.md', 0], ['note.md', 0], ['daily.md', 2]],
  waiting: [],
};
const M = 'editor/commands/markdown/datatable';

const screen = async (frame: Frame): Promise<string[]> =>
  (await frame.capture({ width: 80, height: 30 })).lines.map(plain);
const mustBe = (what: string, got: unknown, want: unknown): void => {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
};
const mustHave = (what: string, lines: string[], text: string): void => {
  if (!lines.some((line) => line.includes(text))) throw new Error(`${what}: expected ${JSON.stringify(text)} on the screen:\n${lines.join('\n')}`);
};
const mustNotHave = (what: string, lines: string[], text: string): void => {
  if (lines.some((line) => line.includes(text))) throw new Error(`${what}: expected no ${JSON.stringify(text)} on the screen:\n${lines.join('\n')}`);
};
const rowsOf = async (frame: Frame, folder: string): Promise<string[]> => {
  // the rows are read through the function the module exports, markdown-datatable-rows (a variable before the row engine: the engine keeps them now); one line by row
  const rows = await frame.eval('(string-join "\\n" (mapcar (lambda (row) (concat (hashmap-get (nth 2 row) "file") ":" (number-to-string (hashmap-get (nth 2 row) "line")))) (editor/commands/markdown/datatable/markdown-datatable-rows)))');
  return String(rows).split('\n').filter((one) => one.length > 0).map((one) => one.startsWith(folder) ? one.slice(folder.length + 1) : one);
};
type Frame = PromiseFrame;
/** M-x by the keys a user presses, from a buffer that is not a view (a view takes its keys over: the space bar is a key of the view). The command asks the view: the screen shows its prompt before anything is read of it. */
const mx = async (frame: Frame, command: string, answers: string[] = []): Promise<void> => {
  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys(command);
  await frame.keys('<Enter>');
  await expect(frame).screenContains('View: ');
  for (const answer of answers) {
    await frame.keys(answer);
    await frame.keys('<Enter>');
  }
};
/** The prompt that is open: whether one is, its text and its input — "" for both when none is open (the state of the minibuffer is nil then). */
const promptOf = async (frame: Frame): Promise<{ open: boolean; text: string; input: string }> => {
  // the door answers a text: true or false
  const open = String(await frame.eval('(minibuffer-active)'));
  const text = String(await frame.eval('(if (minibuffer-state-get) (hashmap-get (minibuffer-state-get) "prompt") "")'));
  const input = String(await frame.eval('(if (minibuffer-state-get) (hashmap-get (minibuffer-state-get) "input") "")'));
  return { open: open === 'true', text, input };
};
const cursorLine = async (frame: Frame): Promise<number> => Number(await frame.eval('(cursor-line)'));
const lineUnderCursor = async (frame: Frame): Promise<string> => String(await frame.eval('(buffer-line (cursor-line))'));
const statusOf = async (frame: Frame): Promise<string> => String(await frame.eval('(editor-status)'));

test('#853: M-x markdown-datatable asks which view to open, with the list on the screen; a view of three blocks opens in *Datatable: gtd* with its headers and counts; a block that selects nothing is not drawn; j and k step over a header', async ({ frame, tmpDir, artifactsDir }) => {
  const folder = join(tmpDir, 'journal');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(join(folder, 'daily.md'), `${DAILY.join('\n')}\n`, 'utf-8');
  await fs.writeFile(join(folder, 'note.md'), `${NOTE.join('\n')}\n`, 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(${M}/markdown-datatable-folders-set (list ${literal(folder)}))`);
  await frame.eval(`(${M}/markdown-datatable-define-view "gtd" "GTD" '(("To Refile" "todo") ("Next" "next") ("Done" "completed") ("Waiting For" "waiting")))`);

  // the command asks the view: the prompt is open and its list is on the screen BEFORE a key, under the input line and above the status line
  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys('markdown-datatable');
  await frame.keys('<Enter>');
  // the prompt opens from the accept of the prompt of M-x: the screen says when it is there
  await expect(frame).screenContains('View: ');
  const opened = await promptOf(frame);
  mustBe('the prompt of the view after Enter on the command', [opened.open, opened.text, opened.input], [true, 'View: ', '']);
  const list = await screen(frame);
  mustHave('the list of the views before a key', list, 'tasks');
  mustHave('the list of the views before a key', list, 'gtd');
  const inputLine = list.findIndex((line) => line.includes('View: '));
  const firstRow = list.findIndex((line) => line.trim() === 'tasks');
  const statusLine = list.findIndex((line) => /--[A-Z-]+--/.test(line));
  if (!(inputLine >= 0 && firstRow > inputLine && statusLine > firstRow)) throw new Error(`expected the list under the input line and above the status line (input ${inputLine}, first row ${firstRow}, status ${statusLine}):\n${list.join('\n')}`);
  await fs.writeFile(join(artifactsDir, 'datatable-853-the-prompt-of-the-view.txt'), `${list.join('\n')}\n`, 'utf-8');

  // a name typed narrows the list; Enter opens the view under the cursor, in its own buffer
  await frame.keys('gt');
  await expect(frame).screenContains('View: gt');
  const narrowed = await screen(frame);
  mustHave('the list narrowed by a name typed', narrowed, 'gtd');
  mustNotHave('the list narrowed by a name typed', narrowed, 'tasks');
  await frame.keys('<Enter>');
  mustBe('the prompt closed after Enter', (await promptOf(frame)).open, false);
  mustBe('the buffer of the view', await frame.bufferName(), '*Datatable: gtd*');
  const gtd = await screen(frame);
  await fs.writeFile(join(artifactsDir, 'datatable-853-gtd.txt'), `${gtd.join('\n')}\n`, 'utf-8');
  for (const header of ['GTD: ', 'To Refile (2)', 'Next (2)', 'Done (1)']) mustHave('the view gtd on the screen', gtd, header);
  mustNotHave('a block that selects nothing is not on the screen', gtd, 'Waiting For');
  mustBe('the rows of the three blocks, in the order of the view', await rowsOf(frame, folder), [...KEPT.todo!, ...KEPT.next!, ...KEPT.completed!].map(([file, line]) => `${file}:${line}`));
  // the FACE of a header, on the real screen: a capture with its colours kept (the face help-heading draws bold)
  const coloured = (await frame.capture({ width: 80, height: 30 })).lines;
  await fs.writeFile(join(artifactsDir, 'datatable-853-gtd-colours.json'), `${JSON.stringify(coloured, null, 1)}\n`, 'utf-8');
  const view = coloured.slice(coloured.findIndex((line) => plain(line).includes('GTD: ')), coloured.findIndex((line) => /--[A-Z-]+--/.test(plain(line))));
  const bold = (line: string): boolean => /\x1b\[1m/.test(line);
  mustBe('the lines of the view that carry bold: its three headers alone, in their order', view.filter(bold).map((line) => plain(line).trimEnd()), ['To Refile (2)', 'Next (2)', 'Done (1)']);

  // j and k move from row to row and step over the headers and the blank lines: line 3, 4, then 7 (the second block), 8, then 11 (the third)
  mustBe('the cursor on the first row', await cursorLine(frame), 3);
  await frame.keys('k');
  mustBe('k on the first row stays there', await cursorLine(frame), 3);
  await frame.keys('jj');
  mustBe('j steps over the blank line and the header of the second block', await cursorLine(frame), 7);
  mustBe('the line under the cursor is a row', (await lineUnderCursor(frame)).includes('call the bank'), true);
  await frame.keys('jj');
  mustBe('j steps over the header of the third block', await cursorLine(frame), 11);
  await frame.keys('k');
  mustBe('k steps back over the header', await cursorLine(frame), 8);
  mustBe('the row under the cursor after k', (await lineUnderCursor(frame)).includes('Write the renderer spike'), true);

  // q closes this view alone: the buffer the user was in is shown
  await frame.keys('q');
  mustBe('the buffer after q', (await frame.bufferName()).endsWith('start.txt'), true);
});

test('#853: Enter, t, x and R in the second block act on the task under the cursor; the default view opens with no header', async ({ frame, tmpDir, artifactsDir }) => {
  const folder = join(tmpDir, 'journal');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(join(folder, 'daily.md'), `${DAILY.join('\n')}\n`, 'utf-8');
  await fs.writeFile(join(folder, 'note.md'), `${NOTE.join('\n')}\n`, 'utf-8');
  const dailyBefore = await fs.readFile(join(folder, 'daily.md'), 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(${M}/markdown-datatable-folders-set (list ${literal(folder)}))`);
  // a view where one task is in two blocks, and one block selects nothing
  await frame.eval(`(${M}/markdown-datatable-define-view "both" "Both" '(("Todo" "todo") ("Tmax" "tmax") ("Waiting" "waiting")))`);
  await mx(frame, 'markdown-datatable', ['both']);
  mustBe('the buffer of the view', await frame.bufferName(), '*Datatable: both*');
  const both = await screen(frame);
  await fs.writeFile(join(artifactsDir, 'datatable-853-both.txt'), `${both.join('\n')}\n`, 'utf-8');
  for (const header of ['Both: ', 'Todo (2)', 'Tmax (3)']) mustHave('the view both on the screen', both, header);
  mustNotHave('a block that selects nothing is not on the screen', both, 'Waiting');
  mustBe('a task that two blocks select is two rows', await rowsOf(frame, folder), [...KEPT.todo!, ...KEPT.tmax!].map(([file, line]) => `${file}:${line}`));

  // the rows: line 3, 4 (the block Todo), 7, 8, 9 (the block Tmax); the cursor is on line 3
  // t in the second block asks the tags of the task under the cursor, and Enter writes them to ITS heading (the file
  // is open in no buffer: the write goes to the disk)
  await frame.keys('jjj');
  mustBe('the cursor on note.md:0 in the second block', await cursorLine(frame), 8);
  await frame.keys('t');
  const tags = await promptOf(frame);
  mustBe('the prompt of the tags', [tags.open, tags.input], [true, 'next tmax']);
  await frame.keys(' extra');
  await frame.keys('<Enter>');
  mustBe('the write is said on the status line', (await statusOf(frame)).includes('Tags written to 1 heading'), true);
  mustBe('the heading of the task in its file', (await fs.readFile(join(folder, 'note.md'), 'utf-8')).split('\n')[0]!, '## Write the renderer spike #next #tmax #extra');
  mustBe('the other file is as it was', await fs.readFile(join(folder, 'daily.md'), 'utf-8'), dailyBefore);
  mustBe('the cursor stays in its block', await cursorLine(frame), 8);
  mustBe('the row shows its tags', (await lineUnderCursor(frame)).includes(':tmax:extra:'), true);

  // x in the second block marks the task under the cursor: its star stands on each of its rows (the task is in two blocks)
  await frame.keys('k');
  mustBe('the cursor on daily.md:0 in the second block', await cursorLine(frame), 7);
  await frame.keys('x');
  mustBe('the mark is said', await statusOf(frame), 'Marked: 1 row');
  const marked = await screen(frame);
  await fs.writeFile(join(artifactsDir, 'datatable-853-marked-in-the-second-block.txt'), `${marked.join('\n')}\n`, 'utf-8');
  const starred = marked.filter((line) => line.startsWith('* TODO'));
  mustBe('a star on each of the two rows of the task', starred.length, 2);
  mustBe('the cursor stays in its block', await cursorLine(frame), 8);
  await frame.keys('X');
  mustBe('the unmark is said', await statusOf(frame), 'Unmarked: 0 rows marked');

  // R in the second block moves the task under the cursor: the last row, daily.md:2, to note.md
  await frame.keys('G');
  mustBe('the cursor on the last row', (await lineUnderCursor(frame)).includes('write the RFC'), true);
  await frame.keys('R');
  const refile = await promptOf(frame);
  mustBe('the prompt of the refile', [refile.open, refile.text.startsWith('Refile')], [true, true]);
  await frame.keys('note.md');
  await frame.keys('<Enter>');
  mustBe('the move is said', (await statusOf(frame)).includes('Refiled: 1 heading to note.md'), true);
  mustBe('the source after the move', (await fs.readFile(join(folder, 'daily.md'), 'utf-8')).split('\n').slice(0, -1), [DAILY[0], DAILY[1]]);
  mustBe('the destination after the move: its three lines, a blank line, the block', (await fs.readFile(join(folder, 'note.md'), 'utf-8')).split('\n').slice(0, -1), [NOTE[0]!.replace(' #tmax', ' #tmax #extra'), NOTE[1], NOTE[2], '', DAILY[2]]);
  mustBe('the rows after the move', await rowsOf(frame, folder), [['daily.md', 0], ['note.md', 2], ['daily.md', 0], ['note.md', 0], ['note.md', 4]].map(([file, line]) => `${file}:${line}`));

  // Enter in the second block opens the file of the task under the cursor on its heading: k puts the cursor on note.md:0
  await frame.keys('k');
  mustBe('the cursor on note.md:0 in the second block', await cursorLine(frame), 8);
  await frame.keys('<Enter>');
  mustBe('the file of the task under the cursor', (await frame.bufferName()).endsWith('note.md'), true);
  mustBe('the cursor on its heading', await lineUnderCursor(frame), '## Write the renderer spike #next #tmax #extra');
  // back to the view: it is still open, with its rows, and q closes it
  await frame.eval('(buffer-switch "*Datatable: both*")');
  await frame.keys('C-l');
  mustBe('the rows of the view after the turn', await rowsOf(frame, folder), [['daily.md', 0], ['note.md', 2], ['daily.md', 0], ['note.md', 0], ['note.md', 4]].map(([file, line]) => `${file}:${line}`));
  await frame.keys('q');

  // the default view opens on the empty prompt, with no header
  await mx(frame, 'markdown-datatable', ['']);
  mustBe('the buffer of the default view', await frame.bufferName(), '*Datatable*');
  const defaultView = await screen(frame);
  await fs.writeFile(join(artifactsDir, 'datatable-853-the-default-view.txt'), `${defaultView.join('\n')}\n`, 'utf-8');
  mustHave('the title line of the default view', defaultView, 'Datatable: ');
  mustNotHave('no header in the default view', defaultView, 'Tasks (');
  mustBe('the rows of the default view', await rowsOf(frame, folder), [['daily.md', 0], ['note.md', 2], ['daily.md', 1], ['note.md', 0], ['note.md', 4], ['note.md', 1]].map(([file, line]) => `${file}:${line}`));
});
