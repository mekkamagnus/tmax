/**
 * @file datatable-907.tmax-use.ts
 * @description SPEC-907 (#907): the prompt of the tags of the datatable (`t`), through the client door of the harness
 * of tmax-use. An EMPTY input shows the WHOLE list of tags again, with no row under the cursor; a tag already among
 * the words is marked `chosen` and `Tab` toggles it; Enter on an empty input writes nothing and closes the prompt;
 * the last row, `none`, clears every tag through the question of a heading with no state tag (on the disk, or in the
 * buffer that holds the file, where `u` gives the line back); with two rows marked, `none` clears each.
 *
 * The lists are proven against lists written HERE, from the tables of the fixture; the files are proven against a
 * copy kept before each step. This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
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
/** The list under the prompt as the SCREEN shows it: a tag already among the words of the input carries `chosen` two blanks after it, and the list ends with the row `none` and what it does beside it. */
const tagsListOf = (chosen: string[]): string[] => EVERY_TAG.map((tag) => (chosen.includes(tag) ? `${tag}  chosen` : tag)).concat('none  remove every tag');
/** The rows of the view at the opening, written by hand from the two tables (its file, the line of its heading, its state, its tags). */
const ROWS = ['daily.md:0:todo:tmax', 'note.md:2:todo:learning', 'daily.md:1:next:errand', 'note.md:0:next:tmax', 'daily.md:3:doing:', 'daily.md:2:completed:tmax', 'note.md:1:cancelled:'];
/** daily.md after `none` on the two rows marked (the first two tasks of the file). */
const DAILY_CLEARED = ['## fix the parser crash', '## call the bank', ...DAILY.slice(2)];

type Frame = { eval: (form: string) => Promise<unknown>; keys: (sequence: string) => Promise<unknown>; capture: (opts?: { width?: number; height?: number }) => Promise<{ lines: readonly string[] }>; bufferName: () => Promise<string>; bufferText: () => Promise<string>; statusLine: () => Promise<string>; openFile: (path: string) => Promise<void> };

const linesOf = async (path: string): Promise<string[]> => (await fs.readFile(path, 'utf-8')).split('\n');
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const expectThat = (ok: boolean, what: string, got?: unknown): void => { if (!ok) throw new Error(`expected ${what}${got === undefined ? '' : `, got ${JSON.stringify(got)}`}`); };

/** One line by row of the view, read from the rows it built: its file, the line of its heading, its state and its tags. */
const rowsOf = async (frame: Frame, folder: string): Promise<string[]> => {
  // the rows are an exported VARIABLE of the module: read as a symbol, never called
  const rows = await frame.eval('(string-join "\\n" (mapcar (lambda (row) (concat (hashmap-get (nth 2 row) "file") ":" (number-to-string (hashmap-get (nth 2 row) "line")) ":" (hashmap-get (nth 2 row) "state") ":" (string-join "," (hashmap-get (nth 2 row) "tags")))) (editor/commands/markdown/datatable/markdown-datatable-rows)))');
  return String(rows).split('\n').filter((one) => one.length > 0).map((one) => (one.startsWith(folder) ? one.slice(folder.length + 1) : one));
};
/** The session of the prompt as one string, `input|selection|candidates`, parted by blanks: a tag holds no blank. */
const session = async (frame: Frame): Promise<string> =>
  String(await frame.eval('(let ((s (minibuffer-state-get))) (concat (hashmap-get s "input") " " (number-to-string (hashmap-get s "selection")) " " (number-to-string (length (hashmap-get s "matches")))))'));
const promptOf = async (frame: Frame): Promise<{ open: boolean; prompt: string; input: string }> => ({
  // the door answers a text: t for true, nil for false
  open: ['t', 'true'].includes(String(await frame.eval('(minibuffer-active)'))),
  prompt: String(await frame.eval('(if (minibuffer-active) (hashmap-get (minibuffer-state-get) "prompt") "")')),
  input: String(await frame.eval('(if (minibuffer-active) (hashmap-get (minibuffer-state-get) "input") "")')),
});
/** The list under the line of the prompt as the SCREEN shows it: (the rows under it, the places under the cursor). The status line must be the last row of the screen. */
const listOnScreen = async (frame: Frame): Promise<{ rows: string[]; selected: number[] }> => {
  const raw = (await frame.capture({ width: WIDTH, height: HEIGHT })).lines;
  const promptRow = raw.findIndex((line) => plain(line).startsWith('Tags'));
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
  return { rows, selected };
};
const mustBe = (what: string, got: unknown, expected: unknown): void => {
  if (JSON.stringify(got) !== JSON.stringify(expected)) throw new Error(`expected ${what}, got ${JSON.stringify(got)}`);
};

test('SPEC-907: t shows the whole list under an empty input; Tab toggles a tag marked chosen; Enter on an empty input writes nothing; the row none clears every tag (on the disk, or in a buffer where u gives the line back; on two rows marked)', async ({ frame, tmpDir, artifactsDir }) => {
  const folder = join(tmpDir, 'journal');
  await fs.mkdir(folder, { recursive: true });
  const daily = join(folder, 'daily.md');
  const note = join(folder, 'note.md');
  await fs.writeFile(daily, `${DAILY.join('\n')}\n`, 'utf-8');
  await fs.writeFile(note, `${NOTE.join('\n')}\n`, 'utf-8');
  const start = join(tmpDir, 'start.txt');
  await fs.writeFile(start, 'the buffer the user is in\n', 'utf-8');
  await frame.openFile(start);
  await frame.eval(`(markdown-datatable-folders-set (list ${literal(folder)}))`);

  const openTheView = async (): Promise<void> => {
    // the view, opened the way a user opens it
    await frame.keys(' ');
    await frame.keys(';');
    await frame.keys('markdown-datatable');
    await frame.keys('<Enter>');
    // the command asks which view to open: Enter on the empty prompt opens the default view
    await frame.keys('<Enter>');
    if ((await frame.bufferName()) !== '*Datatable*') throw new Error(`expected the view, got ${JSON.stringify(await frame.bufferName())}`);
  };
  const backspaces = async (count: number): Promise<void> => { for (let i = 0; i < count; i += 1) await frame.keys('<Backspace>'); };
  const downs = async (count: number): Promise<void> => { for (let i = 0; i < count; i += 1) await frame.keys('<Down>'); };
  const screenKept = async (name: string): Promise<void> => {
    await fs.writeFile(join(artifactsDir, name), `${(await frame.capture({ width: WIDTH, height: HEIGHT })).lines.map(plain).join('\n')}\n`, 'utf-8');
  };
  const firstLineOfTheView = async (): Promise<string> => ((await frame.bufferText()).split('\n')[0] ?? '');

  await openTheView();
  mustBe('the setup: the seven rows of the fixture', await rowsOf(frame, folder), ROWS);
  const dailyBefore = await linesOf(daily);
  const noteBefore = await linesOf(note);

  // ── the list: chosen, the whole list under an empty input, Tab toggles; nothing written ──
  await frame.keys('t');
  let prompt = await promptOf(frame);
  expectThat(prompt.open && prompt.input === 'todo tmax', 'the prompt of the tags after t, on the tags of the first row', prompt);
  let list = await listOnScreen(frame);
  mustBe('every tag under the input, todo and tmax marked chosen and the row none last; no row under the cursor', [list.rows, list.selected], [tagsListOf(['todo', 'tmax']), []]);
  await screenKept('datatable-907-opened.txt');

  await backspaces(9);
  mustBe('the input empty after nine Backspace', (await promptOf(frame)).input, '');
  list = await listOnScreen(frame);
  mustBe('the WHOLE list back under the EMPTY input: nothing chosen, the row none last, no row under the cursor', [list.rows, list.selected, await session(frame)], [tagsListOf([]), [], ' -1 9']);
  await screenKept('datatable-907-empty-input.txt');

  // from no row, Down goes to the first tag; Tab puts it into the empty input
  await frame.keys('<Down>');
  await frame.keys('<Tab>');
  list = await listOnScreen(frame);
  mustBe('Tab on the first tag with the input empty: todo in the input, marked chosen; no row under the cursor', [await session(frame), list.rows, list.selected], ['todo -1 9', tagsListOf(['todo']), []]);
  // tmax is the sixth row of the list: from no row, six presses of Down
  await downs(6);
  await frame.keys('<Tab>');
  mustBe('Tab on tmax, not among the words: added', [await session(frame), (await listOnScreen(frame)).rows], ['todo tmax -1 9', tagsListOf(['todo', 'tmax'])]);
  // todo is the first row, and among the words now: Tab takes it out
  await frame.keys('<Down>');
  await frame.keys('<Tab>');
  mustBe('Tab on todo, already among the words: TAKEN OUT, its mark gone', [await session(frame), (await listOnScreen(frame)).rows], ['tmax -1 9', tagsListOf(['tmax'])]);
  await downs(6);
  await frame.keys('<Tab>');
  mustBe('Tab on tmax too: the input empty again, the whole list under it', [await session(frame), (await listOnScreen(frame)).rows], [' -1 9', tagsListOf([])]);
  await frame.keys('<Escape>');
  expectThat(!(await promptOf(frame)).open, 'the prompt closed after Escape');
  mustBe('nothing written by a prompt left with Escape: daily.md as it was', await linesOf(daily), dailyBefore);
  mustBe('the rows of the view as they were after Escape', await rowsOf(frame, folder), ROWS);

  // ── Enter on an empty input writes nothing and closes the prompt ──
  await frame.keys('t');
  await backspaces(9);
  expectThat((await promptOf(frame)).input === '', 'the input empty again', (await promptOf(frame)).input);
  await frame.keys('<Enter>');
  prompt = await promptOf(frame);
  expectThat(!prompt.open, 'the empty answer closes the prompt and asks nothing', prompt);
  expectThat(String(await frame.statusLine()).includes('Nothing was written: the answer is empty'), 'the status line says why nothing was written', await frame.statusLine());
  mustBe('daily.md unchanged by the empty answer', await linesOf(daily), dailyBefore);
  mustBe('the rows of the view unchanged by the empty answer', await rowsOf(frame, folder), ROWS);

  // ── the row none: Tab makes it the input; Enter asks; anything but y changes nothing ──
  await frame.keys('t');
  await backspaces(9);
  await downs(9); // none is the ninth row of the list
  await frame.keys('<Tab>');
  list = await listOnScreen(frame);
  mustBe('Tab on the row none: the input none, the row alone under the cursor', [await session(frame), list.rows, list.selected], ['none 0 1', ['none  remove every tag'], [0]]);
  await screenKept('datatable-907-none.txt');
  await frame.keys('<Enter>');
  prompt = await promptOf(frame);
  expectThat(prompt.open && prompt.prompt.startsWith('No state tag:'), 'the question of a heading with no state tag', prompt);
  mustBe('nothing written before y', await linesOf(daily), dailyBefore);
  await frame.keys('<Escape>');
  expectThat(!(await promptOf(frame)).open, 'the prompt closed after Escape in the question');
  mustBe('daily.md unchanged by none left with Escape', await linesOf(daily), dailyBefore);

  // ── a file a buffer holds: none and y change the line in ITS buffer, and u gives it back ──
  await frame.openFile(note);
  expectThat((await frame.bufferName()) === note, 'the buffer of note.md', await frame.bufferName());
  await openTheView();
  await frame.keys('j'); // the second row: note.md, line 2
  await frame.keys('t');
  prompt = await promptOf(frame);
  expectThat(prompt.prompt === 'Tags: ' && prompt.input === 'todo learning', 'the prompt of a file that is open (no write without undo), on the tags of the second row', prompt);
  await backspaces('todo learning'.length);
  await downs(9);
  await frame.keys('<Tab>');
  await frame.keys('<Enter>');
  prompt = await promptOf(frame);
  expectThat(prompt.open && prompt.prompt.startsWith('No state tag:'), 'the question for the line of the buffer', prompt);
  await frame.keys('y');
  await frame.keys('<Enter>');
  expectThat(!(await promptOf(frame)).open, 'the prompt closed after y');
  expectThat((await frame.bufferName()) === '*Datatable*', 'the view current after the write', await frame.bufferName());
  mustBe('note.md on the disk as it was: the write went to the buffer', await linesOf(note), noteBefore);
  await frame.openFile(note);
  let inTheBuffer = (await frame.bufferText()).split('\n');
  expectThat(inTheBuffer[2] === '## read the chapter', 'the line of the buffer without its tags', inTheBuffer[2]);
  await frame.keys('u');
  inTheBuffer = (await frame.bufferText()).split('\n');
  expectThat(same(inTheBuffer, NOTE), 'the line back after u, in one step', inTheBuffer);

  // ── two rows marked that share no tag: the prompt opens empty, and none clears each ──
  await openTheView();
  await frame.keys('x'); // daily.md, line 0
  await frame.keys('j');
  await frame.keys('j'); // daily.md, line 1 (the third row)
  await frame.keys('x');
  expectThat((await firstLineOfTheView()) === 'Marked: 2 rows', 'two rows marked', await firstLineOfTheView());
  await frame.keys('t');
  prompt = await promptOf(frame);
  expectThat(prompt.prompt.startsWith('Tags of 2 rows') && prompt.input === '', 'the prompt of the marked rows, on an empty input: they share no tag', prompt);
  list = await listOnScreen(frame);
  mustBe('the whole list under the empty input of the marked rows, no row under the cursor', [list.rows, list.selected], [tagsListOf([]), []]);
  await downs(9);
  await frame.keys('<Tab>');
  await frame.keys('<Enter>');
  prompt = await promptOf(frame);
  expectThat(prompt.open && prompt.prompt.startsWith('No state tag:'), 'the question for the two marked rows', prompt);
  await frame.keys('y');
  await frame.keys('<Enter>');
  expectThat(!(await promptOf(frame)).open, 'the prompt closed after y');
  mustBe('daily.md after none on the two rows: each heading without its tags, every other line as it was', await linesOf(daily), [...DAILY_CLEARED, '']);
  mustBe('note.md untouched', await linesOf(note), noteBefore);
  expectThat(!(await firstLineOfTheView()).startsWith('Marked'), 'the marks cleared after the write', await firstLineOfTheView());
  mustBe('the five rows left (the first and the third gone)', await rowsOf(frame, folder), [ROWS[1], ROWS[3], ROWS[4], ROWS[5], ROWS[6]]);
  await screenKept('datatable-907-after-none-on-two-rows.txt');

  // ── q closes the view ──
  await frame.keys('q');
  if ((await frame.bufferName()) === '*Datatable*') throw new Error('expected the view closed after q');
});
