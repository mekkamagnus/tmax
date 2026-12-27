/**
 * @file datatable-860.tmax-use.ts
 * @description #860 (RFC-063, sections 13.6 and 16): the edit of the tags of a task, through the client door of the
 * harness of tmax-use — `t` asks the tags of the row in the minibuffer, with completion; Enter writes them to the ONE
 * line of the heading (on the disk when no buffer holds the file, in the buffer when one does); `x` and `X` mark and
 * unmark a row, and `t` edits every marked row at once; Escape and an empty answer change nothing.
 *
 * The files are proven against a copy kept before each write: every line that is not the heading edited is equal.
 * What is written where is written HERE, from the tables of the fixture.
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';
const literal = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const plain = (line: string): string => line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');

/** The lines of the two files of the fixture. */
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
/** What a file holds after a write of this measure, read by hand: its lines that change, by the name of the write. */
const AFTER: Record<string, string[]> = {
  'daily after the first write': ['## fix the parser crash #todo #home', ...DAILY.slice(1)],
  'daily after the marked rows': ['## fix the parser crash #doing', '## call the bank #doing', ...DAILY.slice(2)],
};

type Door = { eval: (form: string) => Promise<unknown> }; // the rows are an exported variable of the module, read by one form

/** One line by row of the view, read from the rows it built: its file, the line of its heading, its state and its tags. */
const rowsOf = async (frame: Door, folder: string): Promise<string[]> => {
  // the rows are read through the function the module exports, markdown-datatable-rows (a variable before the row engine: the engine keeps them now)
  const rows = await frame.eval('(string-join "\\n" (mapcar (lambda (row) (concat (hashmap-get (nth 2 row) "file") ":" (number-to-string (hashmap-get (nth 2 row) "line")) ":" (hashmap-get (nth 2 row) "state") ":" (string-join "," (hashmap-get (nth 2 row) "tags")))) (editor/commands/markdown/datatable/markdown-datatable-rows)))');
  return String(rows).split('\n').filter((one) => one.length > 0).map((one) => (one.startsWith(folder) ? one.slice(folder.length + 1) : one));
};
const linesOf = async (path: string): Promise<string[]> => (await fs.readFile(path, 'utf-8')).split('\n');
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const expectThat = (ok: boolean, what: string, got?: unknown): void => { if (!ok) throw new Error(`expected ${what}${got === undefined ? '' : `, got ${JSON.stringify(got)}`}`); };

test('#860: t asks the tags of the row with completion; Enter writes the one line of the heading (on the disk, or in the buffer that holds the file); an empty answer and Escape change nothing; x, X and t on marked rows', async ({ frame, tmpDir, artifactsDir }) => {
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
  const promptOf = async (): Promise<{ open: boolean; prompt: string; input: string }> => ({
    // the door answers a text: t for true, nil for false
    open: ['t', 'true'].includes(String(await frame.eval('(minibuffer-active)'))),
    prompt: String(await frame.eval('(if (minibuffer-active) (hashmap-get (minibuffer-state-get) "prompt") "")')),
    input: String(await frame.eval('(if (minibuffer-active) (hashmap-get (minibuffer-state-get) "input") "")')),
  });
  const backspaces = async (count: number): Promise<void> => { for (let i = 0; i < count; i++) await frame.keys('<Backspace>'); };

  await openTheView();
  const before = await rowsOf(frame, folder);
  if (before.length !== 6) throw new Error(`the setup proves its view: 6 rows (three tasks in each file), got ${JSON.stringify(before)}`);
  const firstDaily = await linesOf(daily);
  const firstNote = await linesOf(note);

  // ── t opens the prompt with the tags of the row under the cursor, the state first ──
  await frame.keys('t');
  let prompt = await promptOf();
  expectThat(prompt.open, 'the prompt of the tags after t');
  expectThat(prompt.prompt === 'Tags (1 file not open in the editor: no undo): ', 'the prompt to say how many files are not open', prompt.prompt);
  expectThat(prompt.input === 'todo tmax', 'the tags of the first row as the input', prompt.input);

  // the completion shows while you type: the last word alone is matched
  await backspaces(4);
  await frame.keys('hom');
  const screen = (await frame.capture({ width: 80, height: 30 })).lines.map(plain);
  expectThat(screen.some((line) => line.includes('home')) === false, 'no candidate the files do not carry');
  await frame.keys('e');
  prompt = await promptOf();
  expectThat(prompt.input === 'todo home', 'the input todo home', prompt.input);
  await frame.keys('<Enter>');
  prompt = await promptOf();
  expectThat(!prompt.open, 'the prompt closed after Enter');
  // the file on the disk: its first line holds the tags given, the state first; every other line is as it was
  expectThat(same(await linesOf(daily), [...AFTER['daily after the first write']!, '']), 'daily.md after the first write', await linesOf(daily));
  expectThat(same(await linesOf(note), firstNote), 'note.md untouched by the first write', await linesOf(note));
  // the row of the view shows them, and the task did not move: the cursor is on its row
  const afterFirst = await rowsOf(frame, folder);
  expectThat(afterFirst[0] === 'daily.md:0:todo:home', 'the first row with its new tag', afterFirst[0]);
  expectThat(same(afterFirst.slice(1), before.slice(1)), 'every other row as it was', afterFirst.slice(1));
  // and the cursor is on the first line of the row written (read from the rows the view built)
  const rowLine = Number(await frame.eval('(nth 0 (nth 0 (editor/commands/markdown/datatable/markdown-datatable-rows)))'));
  const cursorAt = (await frame.cursor()) as { line: number; col: number }; // the door names the column col
  expectThat(cursorAt.line === rowLine && cursorAt.col === 0, 'the cursor on the first line, at column 0, of the row written', { cursorAt, rowLine });
  expectThat(String(await frame.statusLine()).includes('Tags written to 1 heading'), 'the status line to say what was written', await frame.statusLine());
  await fs.writeFile(join(artifactsDir, 'datatable-860-after-the-write.txt'), `${(await frame.capture({ width: 80, height: 30 })).lines.map(plain).join('\n')}\n`, 'utf-8');

  // ── x marks the row and X unmarks it ──
  await frame.keys('x');
  let text = await frame.bufferText();
  expectThat(text.split('\n')[0] === 'Marked: 1 row', 'the first line to count the marked rows', text.split('\n')[0]);
  expectThat(text.split('\n').some((line) => line.startsWith('* TODO')), 'a star in the first cell of the marked row');
  await frame.keys('X');
  text = await frame.bufferText();
  expectThat(!(text.split('\n')[0] ?? '').startsWith('Marked'), 'no line of the marks after X', text.split('\n')[0]);

  // ── an empty answer changes nothing: it closes the prompt and asks nothing ──
  await frame.keys('t');
  await backspaces('todo home'.length);
  prompt = await promptOf();
  expectThat(prompt.input === '', 'the input emptied', prompt.input);
  await frame.keys('<Enter>');
  prompt = await promptOf();
  expectThat(!prompt.open, 'the empty answer closes the prompt and asks nothing', prompt);
  expectThat(same(await linesOf(daily), [...AFTER['daily after the first write']!, '']), 'daily.md unchanged by the empty answer');

  // ── the answer none asks, and anything but y changes nothing ──
  await frame.keys('t');
  await backspaces('todo home'.length);
  await frame.keys('none');
  prompt = await promptOf();
  expectThat(prompt.input === 'none', 'the input none', prompt.input);
  await frame.keys('<Enter>');
  prompt = await promptOf();
  expectThat(prompt.open && prompt.prompt.startsWith('No state tag:'), 'the question of the answer none', prompt);
  await frame.keys('<Escape>');
  expectThat(same(await linesOf(daily), [...AFTER['daily after the first write']!, '']), 'daily.md unchanged by the answer none left with Escape');

  // ── Escape changes nothing ──
  await frame.keys('t');
  await frame.keys(' zzz');
  await frame.keys('<Escape>');
  expectThat(!(await promptOf()).open, 'the prompt closed after Escape');
  expectThat(same(await linesOf(daily), [...AFTER['daily after the first write']!, '']), 'daily.md unchanged by Escape');
  expectThat((await frame.bufferName()) === '*Datatable*', 'the view after Escape', await frame.bufferName());

  // ── a file a buffer holds is changed in ITS buffer, and the write undoes there in one step ──
  await frame.openFile(note);
  expectThat((await frame.bufferName()) === note, 'the buffer of note.md', await frame.bufferName());
  await openTheView();
  await frame.keys('j'); // the second row: note.md, line 2
  await frame.keys('t');
  prompt = await promptOf();
  expectThat(prompt.prompt === 'Tags: ', 'the prompt of a file that is open (no write without undo)', prompt.prompt);
  expectThat(prompt.input === 'todo learning', 'the tags of the second row', prompt.input);
  await backspaces('todo learning'.length);
  await frame.keys('next');
  await frame.keys('<Enter>');
  expectThat((await frame.bufferName()) === '*Datatable*', 'the view current after the write', await frame.bufferName());
  expectThat(same(await linesOf(note), firstNote), 'note.md on the disk as it was');
  expectThat(String(await frame.statusLine()).includes('in 1 buffer not saved'), 'the status line to name the buffer not saved', await frame.statusLine());
  await frame.openFile(note);
  let inTheBuffer = (await frame.bufferText()).split('\n');
  expectThat(inTheBuffer[2] === '## read the chapter #next', 'the line changed in the buffer', inTheBuffer[2]);
  await frame.keys('u');
  inTheBuffer = (await frame.bufferText()).split('\n');
  expectThat(same(inTheBuffer, NOTE), 'the line back after u, in one step', inTheBuffer);
  await frame.keys('<C-r>');
  inTheBuffer = (await frame.bufferText()).split('\n');
  expectThat(inTheBuffer[2] === '## read the chapter #next', 'the line written again after redo', inTheBuffer[2]);

  // ── rows marked: t asks their tags together and Enter writes the set to each ──
  await openTheView();
  await frame.keys('x'); // daily.md, line 0
  await frame.keys('j');
  await frame.keys('j'); // daily.md, line 1 (the third row)
  await frame.keys('x');
  text = await frame.bufferText();
  expectThat(text.split('\n')[0] === 'Marked: 2 rows', 'two rows marked', text.split('\n')[0]);
  await frame.keys('t');
  prompt = await promptOf();
  expectThat(prompt.prompt === 'Tags of 2 rows (1 file not open in the editor: no undo): ', 'the prompt of the marked rows', prompt.prompt);
  expectThat(prompt.input === '', 'the tags they share: none (todo and next, tmax and errand)', prompt.input);
  await frame.keys('doing');
  await frame.keys('<Enter>');
  expectThat(same(await linesOf(daily), [...AFTER['daily after the marked rows']!, '']), 'daily.md after the write on the marked rows', await linesOf(daily));
  expectThat(same(await linesOf(note), firstNote), 'note.md untouched by the write on the marked rows');
  text = await frame.bufferText();
  expectThat(!(text.split('\n')[0] ?? '').startsWith('Marked'), 'the marks cleared after the write', text.split('\n')[0]);
  const afterMarked = await rowsOf(frame, folder);
  expectThat(afterMarked.filter((one) => one.startsWith('daily.md:0:') || one.startsWith('daily.md:1:')).join(' | ') === 'daily.md:0:doing: | daily.md:1:doing:', 'the two rows with the set written', afterMarked);
  await fs.writeFile(join(artifactsDir, 'datatable-860-after-the-marked-rows.txt'), `${(await frame.capture({ width: 80, height: 30 })).lines.map(plain).join('\n')}\n`, 'utf-8');

  // ── q closes the view ──
  await frame.keys('q');
  if ((await frame.bufferName()) === '*Datatable*') throw new Error('expected the view closed after q');
});
