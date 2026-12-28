/**
 * @file search-results-863.tmax-use.ts
 * @description SPEC-863 (the row engine), piece 3: the search results of the project are a face on the engine of
 * the rows. Through the REAL client, over a journal MADE FOR THE MEASURE (the journal of the user is never scanned
 * by a tab): five files of the journal, 500 matching lines in all, a marker of a project in the folder of the
 * journal, so that the door's own detection finds the root as it does for a user.
 *
 * The daemon is started by the runner of tmax-use on a private socket, from the tree of the worktree. Every key is
 * pressed by the bytes a terminal sends.
 *
 * 1. `SPC p s`, a pattern and Enter open the list: its first line and 500 rows, every text on one column at 80 cells;
 *    the time from the Enter of the prompt to the list is written in `artifactsDir/search-500.txt`.
 * 2. `j`, `k`, `G`, `Home` and `End` move by row; Enter on the last row lands in its file, on its line, at the first
 *    character of the line that is no blank; `Tab` lands the same in the other window, with the list open in its
 *    window; the space bar shows the line there and the cursor stays in the list.
 * 3. `x` marks a row; `g` runs the search again: the row of the cursor and its mark stay, and a line that began to
 *    match is a new row.
 * 4. No key of the normal state fires inside the list: `i` enters no insert state and `d` deletes nothing.
 * 5. `q` gives the buffer back with its cursor where it was, and the status line is empty.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';

const literal = (text: string): string => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const plain = (line: string): string => line.replace(/\x1b\[[0-9;;]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');
const LIST = '*Search Results*';
const FILES = 5;
const PER_FILE = 100;
const MATCHING = FILES * PER_FILE;

test('SPEC-863 piece 3: the search results of the project are a face on the engine of the rows; 500 rows over a journal made for the measure, through the real client', async ({ frame, tmpDir, artifactsDir }) => {
  // the journal made for the measure: five files, 100 matching lines in each — the match on a column that changes
  // with the number of the line — and a line that does not between every two; a marker of a project in the folder,
  // so that the detection of the door finds the root of the journal and not the root of the repository
  const journal = join(tmpDir, 'journal');
  await fs.mkdir(journal, { recursive: true });
  await fs.writeFile(join(journal, '.tmax.project'), 'the journal made for the measure\n', 'utf-8');
  for (let f = 0; f < FILES; f++) {
    const lines: string[] = [];
    for (let i = 0; i < PER_FILE; i++) {
      lines.push(`line ${i + 1} of the file ${f + 1} has TARGET here`);
      lines.push(`filler ${i + 1} of the file ${f + 1}`);
    }
    await fs.writeFile(join(journal, `page-${f + 1}.txt`), `${lines.join('\n')}\n`, 'utf-8');
  }
  // the buffer the user was in: a note of the journal, so that the detection reads the root of the journal from it
  const note = join(journal, 'notes.txt');
  await fs.writeFile(note, 'a note of the journal\nsecond line\n', 'utf-8');
  await frame.openFile(note);
  const source = await frame.bufferName();
  if (!source.endsWith('notes.txt')) throw new Error(`the buffer of the note: ${JSON.stringify(source)}`);

  // the cursor of the user: the second line, the fourth cell, by the keys of the normal state
  await frame.keys('j');
  await frame.keys('lll');
  const before = await frame.cursor();
  if (before.line !== 1 || before.col !== 3) throw new Error(`the setup proves its cursor: ${JSON.stringify(before)} (line 1, column 3 wanted)`);
  // the root the door will find (the detection reads it from the note of the journal)
  const root = String(await frame.eval('(project-root)'));
  if (!root.endsWith('journal')) throw new Error(`the detection of the project found ${JSON.stringify(root)}, not the folder of the journal`);

  // ── 1. the door and the list ─────────────────────────────────────────────────────────────────────────────────
  await frame.keys(' ');
  await frame.keys('p');
  await frame.keys('s');
  const prompt = await frame.eval('(hashmap-get (minibuffer-state-get) "prompt")');
  if (String(prompt) !== 'Search: ') throw new Error(`SPC p s did not open the prompt of the search: ${JSON.stringify(prompt)}; the status line: ${JSON.stringify(await frame.eval('(editor-status)'))}`);
  for (const ch of 'TARGET') await frame.keys(ch);
  const began = performance.now();
  await frame.keys('<Enter>');
  const opened = String(await frame.bufferName());
  const ms = Math.round(performance.now() - began);
  if (opened !== LIST) throw new Error(`Enter at the prompt did not open the list: ${JSON.stringify(opened)}; the status line: ${JSON.stringify(await frame.eval('(editor-status)'))}`);
  const rows = Number(await frame.eval(`(length (editor/commands/rows/rows-rows ${literal(LIST)}))`));
  const count = [String(await frame.eval('(buffer-line 0)')), Number(await frame.eval('(buffer-line-count)')), String(await frame.eval('(major-mode-get)')), String(await frame.eval('(editor-status)'))];
  if (rows !== MATCHING) throw new Error(`the list holds ${rows} rows, wanted ${MATCHING}`);
  if (count[1] !== MATCHING + 2 || !String(count[0]).startsWith(`${MATCHING} matches for "TARGET" in `) || !String(count[0]).endsWith(':')) throw new Error(`the first line of the list and its count of lines: ${JSON.stringify(count)}`);
  if (count[2] !== 'search-results') throw new Error(`the list is not in the mode search-results: ${JSON.stringify(count[2])}`);
  if (count[3] !== `Found ${MATCHING} matches`) throw new Error(`the status line does not say the count: ${JSON.stringify(count[3])}`);

  // every text on one column at 80 cells: the rows the screen shows (the path of the file relative to the root
  // of the journal in the band of the file, cut from its end when it is longer than the band)
  const lines = (await frame.capture({ width: 80, height: 40 })).lines.map(plain);
  const onTheScreen = lines.filter((line) => /^ {2}\S/.test(line) && !line.includes('matches for'));
  if (onTheScreen.length < 20) throw new Error(`the screen shows ${onTheScreen.length} rows at 80 cells:\n${lines.join('\n')}`);
  for (const line of onTheScreen) {
    const at = line.search(/line \d+ of the file \d+ has TARGET here/);
    if (at !== 25) throw new Error(`a text does not begin on column 25 (it begins on ${at}): ${JSON.stringify(line)}`);
    if (!/^ {2}page-\d\.txt: +\d+: line /.test(line)) throw new Error(`a row is not the line format over the relative path: ${JSON.stringify(line)}`);
  }
  const rowLine = async (): Promise<number> => (await frame.cursor()).line;
  /** The record of the row that begins on LINE of the list: its target and the line of its file. */
  const recordAt = async (line: number): Promise<{ target: string; line: number }> => {
    const record = await frame.eval(`(let ((r (nth 2 (editor/commands/rows/rows-row-of-line ${literal(LIST)} ${line})))) (list (hashmap-get r "target") (hashmap-get r "line")))`);
    const parts = String(record).replace(/^\[|\]$/g, '').split(',').map((part) => part.trim().replace(/^"|"$/g, ''));
    return { target: parts[0]!, line: Number(parts[1]) };
  };
  const recordOfRow = async (): Promise<{ target: string; line: number }> => recordAt(await rowLine());
  const inList = async (what: string): Promise<void> => {
    const name = await frame.bufferName();
    if (name !== LIST) throw new Error(`${what}: the buffer current is ${JSON.stringify(name)}, not the list`);
  };

  // ── 2. the keys that move and the three jumps ────────────────────────────────────────────────────────────────
  if ((await rowLine()) !== 1) throw new Error(`the cursor is not on the first row after the list opened: ${await rowLine()}`);
  await frame.keys('j');
  if ((await rowLine()) !== 2) throw new Error(`j did not go to the row after: ${await rowLine()}`);
  await frame.keys('k');
  if ((await rowLine()) !== 1) throw new Error(`k did not come back: ${await rowLine()}`);
  await frame.keys('G');
  if ((await rowLine()) !== MATCHING) throw new Error(`G did not go to the last row: ${await rowLine()}`);
  await frame.keys('<Home>');
  const firstRecord = await recordOfRow();
  // the FIRST row (the line 1 of the list, under its first line) and the first matching line of a file (the line 0)
  if ((await rowLine()) !== 1 || firstRecord.line !== 0) throw new Error(`Home did not go back to the first row: ${JSON.stringify([await rowLine(), firstRecord])}`);
  await frame.keys('<End>');
  const last = await recordOfRow();
  // the LAST row (the line MATCHING of the list), and its record names the last matching line of a file (the line 198):
  // the row of any OTHER file's last line would read the same, so the row before the last file (MATCHING - 100: the last
  // row of the file before it in the order of the search) must be of ANOTHER file — the walk answers the folder in its
  // own order, so the file is not named here, only told from the one before it
  const beforeTheLastFile = await recordAt(MATCHING - PER_FILE);
  if ((await rowLine()) !== MATCHING || last.line !== PER_FILE * 2 - 2) throw new Error(`End did not go to the last row: ${JSON.stringify([await rowLine(), last])}`);
  if (last.target === beforeTheLastFile.target) throw new Error(`the last ${PER_FILE} rows are of one file, so the last row is not told from the last row of the file before: ${JSON.stringify([beforeTheLastFile, last])}`);

  // Enter on the LAST row: its file, its line, at the first character of the line that is no blank
  await frame.keys('<Enter>');
  const landed: [string, { line: number; col: number }] = [await frame.bufferName(), await frame.cursor()];
  if (landed[0] !== last.target) throw new Error(`Enter on the last row opened ${JSON.stringify(landed[0])}, not its file ${JSON.stringify(last.target)}`);
  if (landed[1].line !== last.line || landed[1].col !== 0) throw new Error(`Enter on the last row landed on ${JSON.stringify(landed[1])}, wanted line ${last.line} at its first character that is no blank`);
  await frame.eval(`(switch-to-buffer ${literal(LIST)})`);
  await frame.eval('(cursor-move 1 0)');

  // Tab on the LAST row: the other window, and the cursor goes there; the list stays open in its window
  await frame.keys('G');
  await frame.keys('<Tab>');
  const afterTab: [string, { line: number; col: number }, number] = [await frame.bufferName(), await frame.cursor(), Number(await frame.eval('(window-count)'))];
  if (afterTab[0] !== last.target || afterTab[1].line !== last.line || afterTab[1].col !== 0 || afterTab[2] !== 2) throw new Error(`Tab on the last row landed on ${JSON.stringify(afterTab)} (two windows, its file, its line, its first character that is no blank wanted)`);
  await frame.eval('(window-prev)');
  await inList('after Tab, back in the window of the list');

  // the space bar on the LAST row: the other window shows its file; the cursor stays in the list, on its row
  const onTheRow = await rowLine();
  await frame.keys(' ');
  await inList('after the space bar');
  if ((await rowLine()) !== onTheRow) throw new Error(`the space bar moved the cursor in the list: ${await rowLine()}, was ${onTheRow}`);
  await frame.eval('(window-next)');
  const shown = [await frame.bufferName(), await frame.cursor()];
  await frame.eval('(window-prev)');
  if (shown[0] !== last.target || (shown[1] as { line: number }).line !== last.line) throw new Error(`the other window does not show the file and the line of the last row: ${JSON.stringify(shown)}`);
  await inList('back in the window of the list');

  // back to the second row for the mark and g
  await frame.keys('<Home>');
  await frame.keys('j');
  const second = await recordOfRow();
  const rowOfTheSecond = await rowLine();

  // ── 3. a mark, and g ────────────────────────────────────────────────────────────────────────────────────────
  await frame.keys('x');
  const afterMark = String(await frame.eval('(buffer-line (cursor-line))'));
  if (!afterMark.startsWith('* ')) throw new Error(`x did not put a star on the row under the cursor: ${JSON.stringify(afterMark)}`);
  // a line that did not match begins to match, in one file of the journal (written on the disk, as a user writes it)
  // the cursor is put back on the second row, where the user left it (a buffer shown again has its cursor on its first line)
  const fileOfTheSecond = second.target;
  const textOfTheSecond = await fs.readFile(fileOfTheSecond, 'utf-8');
  await fs.writeFile(fileOfTheSecond, `${textOfTheSecond}line new has TARGET here\n`, 'utf-8');
  await frame.eval(`(progn (switch-to-buffer ${literal(LIST)}) (cursor-move ${rowOfTheSecond} 0) t)`);
  await frame.keys('g');
  await inList('after g');
  const again: [number, number, string] = [Number(await frame.eval(`(length (editor/commands/rows/rows-rows ${literal(LIST)}))`)), await rowLine(), String(await frame.eval('(buffer-line (cursor-line))'))];
  if (again[0] !== MATCHING + 1) throw new Error(`g did not run the search again: ${again[0]} rows, wanted ${MATCHING + 1}`);
  if (!again[2]!.startsWith('* ')) throw new Error(`g lost the mark of the row of the cursor: ${JSON.stringify(again)}`);
  if (again[1] !== rowOfTheSecond) throw new Error(`g did not keep the row of the cursor: ${again[1]}, was ${rowOfTheSecond} (the mark stayed on the row because the row is the same)`);

  // ── 4. no key of the normal state fires ──────────────────────────────────────────────────────────────────────
  for (const key of ['i', 'd', 'p']) {
    await frame.keys(key);
    const after = [await frame.bufferName(), String(await frame.eval('(editor-mode)')), String(await frame.eval('(editor-status)'))];
    if (after[0] !== LIST || after[1] !== 'normal' || after[2] !== 'Not a key of this list: ? shows its keys') throw new Error(`${JSON.stringify(key)} fired in the list: ${JSON.stringify(after)}`);
  }

  // ── 5. q ─────────────────────────────────────────────────────────────────────────────────────────────────────
  await frame.keys('q');
  const back = [await frame.bufferName(), await frame.cursor(), String(await frame.eval('(editor-status)'))];
  if (back[0] !== source) throw new Error(`q did not show the buffer the user was in: ${JSON.stringify(back)}`);
  if ((back[1] as { line: number }).line !== before.line || (back[1] as { col: number }).col !== before.col) throw new Error(`q did not put the cursor back where it was: ${JSON.stringify(back[1])} against ${JSON.stringify(before)}`);
  if (back[2] !== '') throw new Error(`the status line carries a message of the list after q: ${JSON.stringify(back[2])}`);
  if (String(await frame.eval('(buffer-list)')).includes(LIST)) throw new Error('the buffer of the list is still there after q');

  await fs.writeFile(join(artifactsDir, 'search-500.txt'), `the Enter of the prompt to the list drawn: ${ms} ms; ${MATCHING} matching lines in ${FILES} files of the journal made for the measure\n`, 'utf-8');
});
