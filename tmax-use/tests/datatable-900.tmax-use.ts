/**
 * @file datatable-900.tmax-use.ts
 * @description SPEC-900 (the request of the user on #900): in the datatable, `/` opens the input box WITH THE LIST OF
 * TAGS UNDER IT from the start — through the client door of the harness of tmax-use. Before any key the list is on
 * the screen under the line of the prompt and above the status line, every tag the view scanned in its order, the
 * states first; no row is under the cursor; the arrows and `C-n` / `C-p` move in the list; `Tab` puts the tag under
 * the cursor into the input and the filter is NOT applied until Enter; Enter filters the rows the view already
 * holds — the rows drawn are compared with what the match string keeps, written here from the tables of the fixture
 * (a list is proven against the list it replaces); the list narrows while a term is typed and comes back whole when
 * a new term begins; `C-g` leaves the view as it was.
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';

const literal = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const plain = (line: string): string => line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');
/** The status line of a screen (the mode of the editor between two pairs of dashes). */
const STATUS = /--(?:[A-Z]+|M-X)--/;
/** The background the renderer gives the row under the cursor (the row `selected` of the minibuffer: bg blue). */
const SELECTED = /\x1b\[48;5;21m/;
const WIDTH = 80;
const HEIGHT = 30;

/** The lines of the two files of the fixture: a heading by line, its place in the file the row names. */
const DAILY = [
  '## fix the parser crash #todo #tmax',
  '## call the bank #next #errand',
  '## write the RFC #completed #tmax',
  '## learn C# #doing',
];
const NOTE = [
  '## Write the renderer spike #next #tmax',
  '## file the issue #cancelled',
  '## read the chapter #todo #learning',
];
/** Every tag the view knows, in the order of the list: the five states, then the scope tags in the order of first appearance. */
const EVERY_TAG = ['todo', 'next', 'doing', 'completed', 'cancelled', 'tmax', 'errand', 'learning'];
/** The list under the prompt of the tags (`t`) as the SCREEN shows it: a tag already among the words of the input carries `chosen` two blanks after it, and the list ends with the row `none` and what it does beside it. */
const tagsListOf = (chosen: string[]): string[] => EVERY_TAG.map((tag) => (chosen.includes(tag) ? `${tag}  chosen` : tag)).concat('none  remove every tag');
/** What each match string keeps, as (its file as given, the line of its heading), read by hand from the tables. */
const KEPT: Record<string, [string, number][]> = {
  'doing': [['daily.md', 3]],
  'todo tmax': [['daily.md', 0]],
};

type Frame = { eval: (form: string) => Promise<unknown>; keys: (sequence: string) => Promise<unknown>; capture: (opts?: { width?: number; height?: number }) => Promise<{ lines: readonly string[] }>; bufferName: () => Promise<string>; bufferText: () => Promise<string> };

/** The rows the view draws, as `file:line`, the folder of the fixture cut from the file. */
const rowsOf = async (frame: Frame, folder: string): Promise<string[]> => {
  // the rows are an exported VARIABLE of the module: read as a symbol, never called; one line by row
  const rows = await frame.eval('(string-join "\\n" (mapcar (lambda (row) (concat (hashmap-get (nth 2 row) "file") ":" (number-to-string (hashmap-get (nth 2 row) "line")))) (editor/commands/markdown/datatable/markdown-datatable-rows)))');
  return String(rows).split('\n').filter((one) => one.length > 0).map((one) => one.startsWith(folder) ? one.slice(folder.length + 1) : one);
};
/** The session of the prompt as one string, `input|selection|candidates`: a tag holds no blank, so the blank separates. */
const session = async (frame: Frame): Promise<string> =>
  String(await frame.eval('(let ((s (minibuffer-state-get))) (concat (hashmap-get s "input") " " (number-to-string (hashmap-get s "selection")) " " (number-to-string (length (hashmap-get s "matches")))))'));
const firstLine = async (frame: Frame): Promise<string> => (await frame.bufferText()).split('\n')[0] ?? '';
/** Whether the prompt is open: the answer of `minibuffer-active` as the harness gives it (the text `true`, or the boolean). */
const promptOpen = async (frame: Frame): Promise<boolean> => {
	const answer = await frame.eval('(minibuffer-active)');
	return answer === true || answer === 'true' || answer === 't';
};
const mustBe = (what: string, got: unknown, expected: unknown): void => {
  if (JSON.stringify(got) !== JSON.stringify(expected)) throw new Error(`expected ${what}, got ${JSON.stringify(got)}`);
};

/** The list of tags under the line of the prompt as the SCREEN shows it: (the number of the row of the prompt, the tags under it, the places under the cursor), read from the capture of the daemon. The status line must be the last row. PROMPT is how the line of the prompt begins (`Match: ` for the filter, `Tags` for the edit of the tags). */
const listOnScreen = async (frame: Frame, prompt = 'Match: '): Promise<{ promptRow: number; rows: string[]; selected: number[] }> => {
  const raw = (await frame.capture({ width: WIDTH, height: HEIGHT })).lines;
  const promptRow = raw.findIndex((line) => plain(line).startsWith(prompt));
  if (promptRow < 0) throw new Error(`no line of the prompt on the screen:\n${raw.map(plain).join('\n')}`);
  if (!STATUS.test(plain(raw[raw.length - 1]!))) throw new Error(`the status line is not the last row of the screen:\n${raw.map(plain).join('\n')}`);
  const rows: string[] = [];
  const selected: number[] = [];
  for (let row = promptRow + 1; row < raw.length - 1; row += 1) {
    const text = plain(raw[row]!).trim();
    if (text.length === 0) continue;
    if (STATUS.test(text)) throw new Error(`the status line inside the list:\n${raw.map(plain).join('\n')}`);
    if (SELECTED.test(raw[row]!)) selected.push(rows.length);
    rows.push(text);
  }
  return { promptRow, rows, selected };
};

test('SPEC-900: / opens the input box with the list of tags under it from the start; the arrows move; Tab takes the tag without applying; Enter filters; the list narrows and comes back whole', async ({ frame, tmpDir, artifactsDir }) => {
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
  mustBe('the view open', await frame.bufferName(), '*Datatable*');
  const before = await rowsOf(frame, folder);
  mustBe('the setup: the seven rows of the fixture', before, ['daily.md:0', 'note.md:2', 'daily.md:1', 'note.md:0', 'daily.md:3', 'daily.md:2', 'note.md:1']);

  // BEFORE any key: the list is on the screen under the line of the prompt, every tag in its order, no row under the cursor
  await frame.keys('/');
  mustBe('the prompt of the filter open after /', await promptOpen(frame), true);
  const opened = await listOnScreen(frame);
  await fs.writeFile(join(artifactsDir, 'datatable-900-opened.txt'), `${(await frame.capture({ width: WIDTH, height: HEIGHT })).lines.map(plain).join('\n')}\n`, 'utf-8');
  mustBe('every tag under the prompt before a key, in its order', opened.rows, EVERY_TAG);
  mustBe('no row under the cursor at the opening', opened.selected, []);
  // the prompt stands so that the list under it ends on the line above the status line
  mustBe('the row of the prompt on the screen', opened.promptRow, HEIGHT - 2 - EVERY_TAG.length);
  mustBe('the session at the opening: the input empty, no row, every candidate', await session(frame), ' -1 8');

  // the arrows and C-n / C-p move in the list: the first Down goes to the first tag
  await frame.keys('<Down>');
  mustBe('the first tag under the cursor after Down', (await listOnScreen(frame)).selected, [0]);
  await frame.keys('<C-n>');
  await frame.keys('<Down>');
  mustBe('the third tag under the cursor after two moves down', (await listOnScreen(frame)).selected, [2]);
  await frame.keys('<Up>');
  await frame.keys('<C-p>');
  mustBe('the first tag under the cursor after two moves up', (await listOnScreen(frame)).selected, [0]);

  // Tab takes the tag under the cursor into the input, and the filter is NOT applied: the prompt stays open, the view keeps its rows
  // (the cursor is on the first tag: two moves down put it on the third)
  await frame.keys('<Down>');
  await frame.keys('<Down>');
  await frame.keys('<Tab>');
  mustBe('the input doing (the third tag), one candidate, the cursor on it', await session(frame), 'doing 0 1');
  mustBe('the prompt still open after Tab', await promptOpen(frame), true);
  mustBe('the rows of the view unchanged after Tab (the filter waits for Enter)', await rowsOf(frame, folder), before);
  const narrowedByTab = await listOnScreen(frame);
  mustBe('the list narrowed to the tag taken, under the cursor', [narrowedByTab.rows, narrowedByTab.selected], [['doing'], [0]]);

  // Enter applies the filter to the rows the view holds: the rows that do not match are not drawn
  await frame.keys('<Enter>');
  mustBe('the prompt closed after Enter', await promptOpen(frame), false);
  mustBe('the filter named on the first line', await firstLine(frame), 'Filter: doing (1 of 7 tasks)');
  mustBe('the rows under doing', await rowsOf(frame, folder), KEPT['doing']!.map(([file, line]) => `${file}:${line}`));
  await fs.writeFile(join(artifactsDir, 'datatable-900-filtered.txt'), `${(await frame.capture({ width: WIDTH, height: HEIGHT })).lines.map(plain).join('\n')}\n`, 'utf-8');

  // a prompt opened with a filter standing starts with that string, its list narrowed to it, the tag under the cursor
  await frame.keys('/');
  mustBe('the standing filter as the input, its tag under the cursor', await session(frame), 'doing 0 1');
  await frame.keys('<Escape>');
  mustBe('the view kept after the prompt was left', await firstLine(frame), 'Filter: doing (1 of 7 tasks)');

  // from no filter: a typed term narrows the list with its cursor on the first row, and a new term brings the whole list back
  await frame.keys('\\');
  await frame.keys('/');
  await frame.keys('t');
  const narrowed = await listOnScreen(frame);
  mustBe('the four tags with a t under the prompt, the cursor on the first', [narrowed.rows, narrowed.selected], [['todo', 'next', 'completed', 'tmax'], [0]]);
  await frame.keys(' ');
  const wholeAgain = await listOnScreen(frame);
  mustBe('every tag back under the prompt after a blank, no row under the cursor', [wholeAgain.rows, wholeAgain.selected], [EVERY_TAG, []]);
  mustBe('the input kept, the list whole', await session(frame), 't  -1 8');
  // the term erased gives the whole list back from its start too
  await frame.keys('<Backspace>');
  await frame.keys('<Backspace>');
  mustBe('the whole list after the term was erased', await session(frame), ' -1 8');

  // a tag taken after the words of a match string: the words are kept, and Enter applies the whole string
  await frame.keys('todo');
  await frame.keys(' ');
  for (let i = 0; i < 6; i += 1) await frame.keys('<Down>'); // tmax is the sixth tag of the whole list
  await frame.keys('<Tab>');
  mustBe('the words before kept and the tag after them', await session(frame), 'todo tmax 0 1');
  await frame.keys('<Enter>');
  mustBe('the filter of the whole string named on the first line', await firstLine(frame), 'Filter: todo tmax (1 of 7 tasks)');
  mustBe('the rows under todo tmax', await rowsOf(frame, folder), KEPT['todo tmax']!.map(([file, line]) => `${file}:${line}`));

  // C-g leaves the view and its filter as they were
  await frame.keys('\\');
  mustBe('no filter after the clear', (await firstLine(frame)).startsWith('Filter:'), false);
  await frame.keys('/');
  await frame.keys('<Down>');
  await frame.keys('<C-g>');
  mustBe('the prompt closed after C-g', await promptOpen(frame), false);
  mustBe('no filter applied by a prompt left with C-g', (await firstLine(frame)).startsWith('Filter:'), false);
  mustBe('every row of the view after C-g', await rowsOf(frame, folder), before);

  // t (the edit of the tags) shows the SAME list through the same door: the first task of the view is `todo tmax`
  await frame.keys('t');
  mustBe('the prompt of the tags open after t', await promptOpen(frame), true);
  const editOpened = await listOnScreen(frame, 'Tags');
  mustBe('every tag under the input of t before a key, the two among the words marked chosen and the row none last; no row under the cursor', [editOpened.rows, editOpened.selected], [tagsListOf(['todo', 'tmax']), []]);
  mustBe('the input of t: the tags of the task as words', await session(frame), 'todo tmax -1 9');
  // errand is the seventh tag of the whole list: from no row, the seventh press of Down is on it
  for (let i = 0; i < 7; i += 1) await frame.keys('<Down>');
  await frame.keys('<Tab>');
  mustBe('Tab ADDS the tag as the next word, the prompt still open, the list whole again', [await session(frame), await promptOpen(frame), (await listOnScreen(frame, 'Tags')).rows], ['todo tmax errand -1 9', true, tagsListOf(['todo', 'tmax', 'errand'])]);
  await frame.keys('<Escape>');
  mustBe('the prompt of the tags closed after Escape and the editor back in the normal mode', [await promptOpen(frame), String(await frame.eval('(editor-mode)'))], [false, 'normal']);
  mustBe('nothing written by a prompt of the tags left with Escape', (await fs.readFile(join(folder, 'daily.md'), 'utf-8')).split('\n')[0], DAILY[0]);
  mustBe('the view as it was after the prompt of the tags', [(await firstLine(frame)).startsWith('Filter:'), await rowsOf(frame, folder)], [false, before]);

  // q closes the view
  await frame.keys('q');
  mustBe('the view closed after q', (await frame.bufferName()) === '*Datatable*', false);
});
