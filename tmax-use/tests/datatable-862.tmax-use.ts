/**
 * @file datatable-862.tmax-use.ts
 * @description #862 (RFC-063, sections 13.6 and 16): the refile of a task, through the client door of the harness of
 * tmax-use — `R` asks for a destination in the minibuffer with the list of the files under the input from the start;
 * Enter moves the task under the cursor WITH ITS WHOLE SUBTREE to that file, at its end or under a heading of it (one
 * level deeper); rows marked refile together; a file a buffer holds is changed in its buffer, where `u` gives the lines
 * back in one step; Escape changes nothing.
 *
 * The files are proven against copies kept before each move: every line that is not of the subtree is equal. What is
 * written where is written HERE, from the tables of the fixture.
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
  'notes on the crash',
  '### a subtask #todo',
  '- a note of the subtask',
  '## call the bank #next #errand',
  '## learn C# #doing',
];
const NOTE = ['# Journal', '## Work', '## Done'];
/** The subtree once it is under Work, a heading of level 2: every heading of it one level deeper. */
const UNDER_WORK = ['### fix the parser crash #todo #tmax', 'notes on the crash', '#### a subtask #todo', '- a note of the subtask'];
/** What a file holds after a move of this measure, read by hand. */
const DAILY_AFTER_THE_FIRST: string[] = ['## call the bank #next #errand', '## learn C# #doing'];
const NOTE_AFTER_THE_FIRST: string[] = ['# Journal', '## Work', '', ...UNDER_WORK, '', '## Done'];
const NOTE_AFTER_THE_MARKED: string[] = ['# Journal', '## Work', '', ...UNDER_WORK, '', '## Done', '', '## call the bank #next #errand', '', '## learn C# #doing'];
/** The files of the set as the list offers them, in the order of their names. */
const FILES = ['daily.md', 'note.md'];

type Door = { eval: (form: string) => Promise<unknown> }; // the rows are an exported variable of the module, read by one form

/** One line by row of the view, read from the rows it built: its file, the line of its heading, its state and its tags. */
/** The rows of the view, as `file:line:state:tags`, the file named from the folder of the fixture: the scan holds the canonical path of a file, and the folder of the test may be spelled otherwise. */
const rowsOf = async (frame: Door): Promise<string[]> => {
  // the rows are read through the function the module exports, markdown-datatable-rows (a variable before the row engine: the engine keeps them now)
  const rows = await frame.eval('(string-join "\\n" (mapcar (lambda (row) (concat (hashmap-get (nth 2 row) "file") ":" (number-to-string (hashmap-get (nth 2 row) "line")) ":" (hashmap-get (nth 2 row) "state") ":" (string-join "," (hashmap-get (nth 2 row) "tags")))) (editor/commands/markdown/datatable/markdown-datatable-rows)))');
  return String(rows).split('\n').filter((one) => one.length > 0).map((one) => one.slice(one.lastIndexOf('/journal/') + '/journal/'.length));
};
const linesOf = async (path: string): Promise<string[]> => (await fs.readFile(path, 'utf-8')).split('\n');
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const expectThat = (ok: boolean, what: string, got?: unknown): void => { if (!ok) throw new Error(`expected ${what}${got === undefined ? '' : `, got ${JSON.stringify(got)}`}`); };

test('#862: R asks for a destination with the list of the files under the input from the start; Enter moves the task with its whole subtree (at the end of the file, or under a heading one level deeper); rows marked refile together; a file open in a buffer is changed there and u gives the lines back; Escape changes nothing', async ({ frame, tmpDir, artifactsDir }) => {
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

  await openTheView();
  const before = await rowsOf(frame);
  if (before.join(' | ') !== 'daily.md:0:todo:tmax | daily.md:2:todo: | daily.md:4:next:errand | daily.md:5:doing:') throw new Error(`the setup proves its view: the four tasks of daily.md, in the order of the view, got ${JSON.stringify(before)}`);
  const dailyBefore = await linesOf(daily);
  const noteBefore = await linesOf(note);

  // ── R opens the prompt and the list of the files is on the screen BEFORE a key, under the input line and above the status line ──
  await frame.keys('R');
  let prompt = await promptOf();
  expectThat(prompt.open, 'the prompt of the refile after R');
  expectThat(prompt.prompt === 'Refile (1 file not open in the editor: no undo): ', 'the prompt to say how many files of the row are not open', prompt.prompt);
  expectThat(prompt.input === '', 'the input empty at the opening', prompt.input);
  const screenAtOpening = (await frame.capture({ width: 80, height: 30 })).lines.map(plain);
  const inputRow = screenAtOpening.findIndex((line) => line.includes('Refile: ') || line.includes('Refile ('));
  expectThat(inputRow >= 0 && inputRow < 29, 'the line of the input on the screen', screenAtOpening.slice(-6));
  const underTheInput = screenAtOpening.slice(inputRow + 1, 29).map((line) => line.trimEnd());
  const places = FILES.map((file) => underTheInput.findIndex((line) => line.trimStart().startsWith(file)));
  for (const [index, file] of FILES.entries()) expectThat(places[index]! >= 0, `the list under the input to offer ${file} before a key`, underTheInput);
  // no buffer holds a file of the fixture: each line of the list says so, before the move
  for (const place of places) expectThat(underTheInput[place]!.includes('not open: no undo'), 'a file no buffer holds to carry not open: no undo', underTheInput[place]);
  expectThat(places[0]! < places[1]!, 'the files in the order of their names', underTheInput);
  await fs.writeFile(join(artifactsDir, 'datatable-862-the-list-from-the-start.txt'), `${screenAtOpening.join('\n')}\n`, 'utf-8');

  // ── Escape changes nothing ──
  await frame.keys('<Escape>');
  expectThat(!(await promptOf()).open, 'the prompt closed after Escape');
  expectThat(same(await linesOf(daily), dailyBefore) && same(await linesOf(note), noteBefore), 'no file changed by Escape');

  // ── a destination taken with the arrows and Tab, under a heading: the subtree moves, one level deeper ──
  await frame.keys('R');
  await frame.keys('<Down>'); // daily.md
  await frame.keys('<Down>'); // note.md
  await frame.keys('<Tab>');
  prompt = await promptOf();
  expectThat(prompt.open && prompt.input === 'note.md', 'Tab puts the file under the cursor into the input', prompt);
  await frame.keys(' :: Wo');
  await frame.keys('<Tab>');
  prompt = await promptOf();
  expectThat(prompt.input === 'note.md :: Work', 'Tab puts the heading under the cursor into the input', prompt);
  await frame.keys('<Enter>');
  expectThat(!(await promptOf()).open, 'the prompt closed after Enter');
  expectThat(same(await linesOf(daily), [...DAILY_AFTER_THE_FIRST, '']), 'daily.md after the first move: the subtree is gone, its two other tasks stand', await linesOf(daily));
  expectThat(same(await linesOf(note), [...NOTE_AFTER_THE_FIRST, '']), 'note.md after the first move: the subtree under Work, one level deeper, a blank line parting it', await linesOf(note));
  const afterFirst = await rowsOf(frame);
  expectThat(afterFirst.join(' | ') === 'note.md:3:todo:tmax | note.md:5:todo: | daily.md:0:next:errand | daily.md:1:doing:', 'the rows after the first move: the task and its subtask under note.md', afterFirst);
  const rowLine = Number(await frame.eval('(nth 0 (nth 0 (editor/commands/markdown/datatable/markdown-datatable-rows)))'));
  const cursorAt = (await frame.cursor()) as { line: number; col: number }; // the door names the column col
  expectThat(cursorAt.line === rowLine && cursorAt.col === 0, 'the cursor on the row of the task refiled', { cursorAt, rowLine });
  expectThat(String(await frame.statusLine()).includes('Refiled: 1 heading to note.md (under Work)'), 'the status line to say what moved', await frame.statusLine());
  await fs.writeFile(join(artifactsDir, 'datatable-862-after-the-first-move.txt'), `${(await frame.capture({ width: 80, height: 30 })).lines.map(plain).join('\n')}\n`, 'utf-8');

  // ── two rows marked refile together, to the end of the file; the marks are cleared ──
  await frame.keys('j'); // the second task of note.md (its subtask)
  await frame.keys('j'); // daily.md, the next one
  await frame.keys('x');
  await frame.keys('j'); // daily.md, the one doing
  await frame.keys('x');
  let text = await frame.bufferText();
  expectThat(text.split('\n')[0] === 'Marked: 2 rows', 'two rows marked', text.split('\n')[0]);
  await frame.keys('R');
  prompt = await promptOf();
  expectThat(prompt.prompt === 'Refile 2 rows (1 file not open in the editor: no undo): ', 'the prompt of the marked rows: two rows of one file, that file not open', prompt.prompt);
  await frame.keys('note');
  prompt = await promptOf();
  expectThat(prompt.input === 'note', 'a text typed narrows the list', prompt);
  await frame.keys('<Enter>');
  expectThat(same(await linesOf(daily), ['']), 'daily.md after the marked rows: empty, and still there', await linesOf(daily));
  expectThat(same(await linesOf(note), [...NOTE_AFTER_THE_MARKED, '']), 'note.md after the marked rows: the two tasks at its end, in the order they were marked', await linesOf(note));
  text = await frame.bufferText();
  expectThat(!(text.split('\n')[0] ?? '').startsWith('Marked'), 'the marks cleared after the move', text.split('\n')[0]);
  expectThat(String(await frame.statusLine()).includes('Refiled: 2 headings to note.md'), 'the status line to count the headings', await frame.statusLine());

  // ── a file a buffer holds is changed in ITS buffer, and the move undoes there in one step ──
  // the task is put back in daily.md on the disk, as at the start; note.md stays as the move of the marked rows left it
  await fs.writeFile(daily, `${DAILY.join('\n')}\n`, 'utf-8');
  await frame.openFile(note); // note.md is open in a buffer: the disk and the buffer are the same here
  expectThat((await frame.bufferName()) === note, 'the buffer of note.md', await frame.bufferName());
  const noteKept = await linesOf(note);
  await openTheView();
  // the cursor is on the first row: the task of daily.md (a todo one stands before the two of note.md, by file)
  await frame.keys('R');
  await frame.keys('not');
  await frame.keys('<Tab>'); // note.md
  prompt = await promptOf();
  expectThat(prompt.prompt === 'Refile (1 file not open in the editor: no undo): ' && prompt.input === 'note.md', 'the prompt of the task whose file is not open, and Tab taking note.md', prompt);
  await frame.keys('<Enter>');
  expectThat((await frame.bufferName()) === '*Datatable*', 'the view current after the move', await frame.bufferName());
  expectThat(same(await linesOf(daily), [...DAILY_AFTER_THE_FIRST, '']), 'daily.md on the disk: the subtree gone', await linesOf(daily));
  expectThat(same(await linesOf(note), noteKept), 'note.md on the disk as it was: the move went into its buffer', await linesOf(note));
  expectThat(String(await frame.statusLine()).includes('in 1 buffer not saved'), 'the status line to name the buffer not saved', await frame.statusLine());
  await frame.openFile(note);
  let inTheBuffer = (await frame.bufferText()).split('\n');
  expectThat(inTheBuffer.join('\n') === [...NOTE_AFTER_THE_MARKED, '', DAILY[0], 'notes on the crash', '### a subtask #todo', '- a note of the subtask'].join('\n'), 'the subtree at the end of the buffer of note.md, its level as it was', inTheBuffer);
  await frame.keys('u');
  inTheBuffer = (await frame.bufferText()).split('\n');
  expectThat(same(inTheBuffer, NOTE_AFTER_THE_MARKED), 'the lines back after u, in one step', inTheBuffer);

  // ── q closes the view ──
  await openTheView();
  await frame.keys('q');
  if ((await frame.bufferName()) === '*Datatable*') throw new Error('expected the view closed after q');
});
