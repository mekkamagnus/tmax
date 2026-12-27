/**
 * @file datatable-852.tmax-use.ts
 * @description #852 (RFC-063, section 13.4, part 1): the filter of the datatable, through the client door of the
 * harness of tmax-use — `/` asks the match string in the minibuffer with completion, Enter filters the rows the view
 * already holds, `\` clears, and a wrong match string is refused with the part named, the view kept and the prompt
 * open again.
 *
 * The rows the view draws are proven against the rows it drew before the filter: the rows are read from the view
 * (the tasks of its rows, by the file and the line of the heading) before the filter stands and under it, and what
 * the match string keeps is written here, from the tables of the fixture — a list is proven against the list it
 * replaces.
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test } from '../test/index.ts';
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
  '## read the chapter #todo #learning',
];
/** What each match string keeps, as (its file as given, the line of its heading), read by hand from the tables. */
const KEPT: Record<string, [string, number][]> = {
  'todo': [['daily.md', 0], ['note.md', 1]],
  '-completed': [['daily.md', 0], ['note.md', 1], ['daily.md', 1], ['note.md', 0]],
};

const rowsOf = async (frame: { eval: (form: string) => Promise<unknown> }, folder: string): Promise<string[]> => {
  // the rows are read through the function the module exports, markdown-datatable-rows (a variable before the row engine: the engine keeps them now); one line by row
  const rows = await frame.eval('(string-join "\\n" (mapcar (lambda (row) (concat (hashmap-get (nth 2 row) "file") ":" (number-to-string (hashmap-get (nth 2 row) "line")))) (editor/commands/markdown/datatable/markdown-datatable-rows)))');
  return String(rows).split('\n').filter((one) => one.length > 0).map((one) => one.startsWith(folder) ? one.slice(folder.length + 1) : one);
};

test('#852: / asks the match string of the datatable with completion; Enter filters the rows in place; \\ clears; a wrong string is refused with the view kept and the prompt back', async ({ frame, tmpDir, artifactsDir }) => {
  const folder = join(tmpDir, 'journal');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(join(folder, 'daily.md'), `${DAILY.join('\n')}\n`, 'utf-8');
  await fs.writeFile(join(folder, 'note.md'), `${NOTE.join('\n')}\n`, 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(markdown-datatable-folders-set (list ${literal(folder)}))`);

  // the view, opened the way a user opens it
  await frame.keys(' ');
  await frame.keys(';');
  await frame.keys('markdown-datatable');
  await frame.keys('<Enter>');
  // the command asks which view to open: Enter on the empty prompt opens the default view
  await frame.keys('<Enter>');
  if ((await frame.bufferName()) !== '*Datatable*') throw new Error(`expected the view, got ${JSON.stringify(await frame.bufferName())}`);
  const before = await rowsOf(frame, folder);
  if (before.length !== 5) throw new Error(`the setup proves its view: 5 rows, got ${JSON.stringify(before)}`);

  // / opens the prompt of the filter
  await frame.keys('/');
  if (!(await frame.eval('(minibuffer-active)'))) throw new Error('expected the prompt of the filter after /');
  const prompt = String(await frame.eval('(hashmap-get (minibuffer-state-get) "prompt")'));
  if (prompt !== 'Match: ') throw new Error(`expected the prompt Match: , got ${JSON.stringify(prompt)}`);

  // the completion shows while you type: a letter narrows the tags the view scanned
  await frame.keys('tod');
  const screen = (await frame.capture({ width: 80, height: 30 })).lines.map(plain);
  if (!screen.some((line) => line.includes('todo'))) throw new Error(`expected the candidate todo on the screen of the prompt:\n${screen.join('\n')}`);
  const withInput = String(await frame.eval('(hashmap-get (minibuffer-state-get) "input")'));
  if (withInput !== 'tod') throw new Error(`expected the input tod, got ${JSON.stringify(withInput)}`);

  // Enter applies the filter to the rows the view holds: the rows that do not match are not drawn
  await frame.keys('<Enter>');
  if (!(await frame.eval('(minibuffer-active)'))) throw new Error('expected the prompt closed after Enter');
  if ((await frame.bufferName()) !== '*Datatable*') throw new Error(`expected the view after Enter, got ${JSON.stringify(await frame.bufferName())}`);
  const firstLine = (await frame.bufferText()).split('\n')[0];
  if (firstLine !== 'Filter: todo (2 of 5 tasks)') throw new Error(`expected the filter named on the first line, got ${JSON.stringify(firstLine)}`);
  const kept = await rowsOf(frame, folder);
  const expected = KEPT['todo']!.map(([file, line]) => `${file}:${line}`);
  if (JSON.stringify(kept) !== JSON.stringify(expected)) throw new Error(`expected the rows ${JSON.stringify(expected)} under todo, got ${JSON.stringify(kept)}`);
  await fs.writeFile(join(artifactsDir, 'datatable-852-filtered.txt'), `${(await frame.capture({ width: 80, height: 30 })).lines.map(plain).join('\n')}\n`, 'utf-8');

  // a wrong match string: refused with the part named, the view kept, the prompt open again with the string
  await frame.keys('/');
  await frame.keys(' &');
  await frame.keys('<Enter>');
  if (!(await frame.eval('(minibuffer-active)'))) throw new Error('expected the prompt open again after a wrong string');
  const refused = String(await frame.eval('(hashmap-get (minibuffer-state-get) "prompt")'));
  if (!refused.includes('Refused:') || !refused.includes('"&"')) throw new Error(`expected the refusal to name the mark, got ${JSON.stringify(refused)}`);
  if (String(await frame.eval('(hashmap-get (minibuffer-state-get) "input")')) !== 'todo &') throw new Error('expected the refused string as the input of the prompt');
  if ((await frame.bufferText()).split('\n')[0] !== 'Filter: todo (2 of 5 tasks)') throw new Error('expected the view kept under the refusal');
  await frame.keys('<Escape>');
  if ((await frame.bufferText()).split('\n')[0] !== 'Filter: todo (2 of 5 tasks)') throw new Error('expected the view kept after the prompt was left');

  // a negated term, typed raw (the words of the match string are not completed); the standing filter is cleared first
  await frame.keys('\\');
  await frame.keys('/');
  await frame.keys(' -completed');
  await frame.keys('<Enter>');
  const keptTwo = await rowsOf(frame, folder);
  const expectedTwo = KEPT['-completed']!.map(([file, line]) => `${file}:${line}`);
  if (JSON.stringify(keptTwo) !== JSON.stringify(expectedTwo)) throw new Error(`expected the rows ${JSON.stringify(expectedTwo)} under -completed, got ${JSON.stringify(keptTwo)}`);

  // \\ clears: every row back, the first line the line of the folders again
  await frame.keys('\\');
  const filterNow = String(await frame.eval('editor/commands/markdown/datatable/markdown-datatable-filter'));
  if (filterNow !== 'nil' && filterNow !== 'null') throw new Error(`expected no filter after \\, got ${JSON.stringify(filterNow)}`);
  const cleared = await rowsOf(frame, folder);
  if (JSON.stringify(cleared) !== JSON.stringify(before)) throw new Error(`expected every row back after \\, got ${JSON.stringify(cleared)}`);
  if ((await frame.bufferText()).split('\n')[0]!.startsWith('Filter:')) throw new Error('expected no filter line after \\');

  // q closes the view
  await frame.keys('q');
  if ((await frame.bufferName()) === '*Datatable*') throw new Error('expected the view closed after q');
});
