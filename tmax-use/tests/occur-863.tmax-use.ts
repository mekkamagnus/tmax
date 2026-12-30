/**
 * @file occur-863.tmax-use.ts
 * @description SPEC-863 (the row engine), piece 2: occur is a face on the engine of the rows. Through the REAL
 * client, on a buffer of 500 matching lines, the list opens by the keys of its door, `SPC s o`, and answers its keys.
 *
 * The daemon is started by the runner of tmax-use on a private socket, from the tree of the worktree. Every key is
 * pressed by the bytes a terminal sends.
 *
 * 1. `SPC s o`, a pattern and Enter open the list: its first line and 500 rows, every text on one column at 80 cells;
 *    the time from the Enter of the prompt to the list is written in `artifactsDir/occur-500.txt`.
 * 2. `j`, `k`, `G`, `Home` and `End` move by row; Enter on the last row lands on the 500th line, on the column of the match; `Tab`
 *    lands the same in the other window, with the list open in its window; the space bar shows the line there and
 *    the cursor stays in the list.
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
const LIST = '*Occur*';
const MATCHING = 500;

test('SPEC-863 piece 2: occur is a face on the engine of the rows; 500 rows through the real client', async ({ frame, tmpDir, artifactsDir }) => {
  // the buffer searched: 500 lines that match — the match on a column that changes with the number of the line — and
  // a line that does not between every two
  const matching = Array.from({ length: MATCHING }, (_, i) => `line ${i + 1} has TARGET here`);
  const text = matching.map((line, i) => `${line}\nfiller ${i + 1}`).join('\n');
  const columnOf = (i: number): number => `line ${i + 1} has `.length;
  const file = join(tmpDir, 'five-hundred.txt');
  await fs.writeFile(file, `${text}\n`, 'utf-8');
  await frame.openFile(file);
  const source = await frame.bufferName();
  if (!source.endsWith('five-hundred.txt')) throw new Error(`the buffer of the file: ${JSON.stringify(source)}`);

  // the cursor of the user: the third line, the fifth cell, by the keys of the normal state
  await frame.keys('j');
  await frame.keys('j');
  await frame.keys('llll');
  const before = await frame.cursor();
  if (before.line !== 2 || before.col !== 4) throw new Error(`the setup proves its cursor: ${JSON.stringify(before)} (line 2, column 4 wanted)`);

  // ── 1. the door and the list ─────────────────────────────────────────────────────────────────────────────────
  await frame.keys(' ');
  await frame.keys('s');
  await frame.keys('o');
  const prompt = await frame.eval('(hashmap-get (minibuffer-state-get) "prompt")');
  if (String(prompt) !== 'Occur: ') throw new Error(`SPC s o did not open the prompt of occur: ${JSON.stringify(prompt)}; the status line: ${JSON.stringify(await frame.eval('(editor-status)'))}`);
  for (const ch of 'TARGET') await frame.keys(ch);
  const began = performance.now();
  await frame.keys('<Enter>');
  const opened = String(await frame.bufferName());
  const ms = Math.round(performance.now() - began);
  if (opened !== LIST) throw new Error(`Enter at the prompt did not open the list: ${JSON.stringify(opened)}; the status line: ${JSON.stringify(await frame.eval('(editor-status)'))}`);
  const rows = Number(await frame.eval(`(length (editor/commands/rows/rows-rows ${literal(LIST)}))`));
  const count = [String(await frame.eval('(buffer-line 0)')), Number(await frame.eval('(buffer-line-count)')), String(await frame.eval('(major-mode-get)'))];
  if (rows !== MATCHING) throw new Error(`the list holds ${rows} rows, wanted ${MATCHING}`);
  if (count[1] !== MATCHING + 2 || !String(count[0]).startsWith(`${MATCHING} matches for "TARGET" in `)) throw new Error(`the first line of the list and its count of lines: ${JSON.stringify(count)}`);
  if (count[2] !== 'occur') throw new Error(`the list is not in the mode occur: ${JSON.stringify(count[2])}`);

  // every text on one column at 80 cells: the rows the screen shows
  const lines = (await frame.capture({ width: 80, height: 40 })).lines.map(plain);
  const onTheScreen = lines.filter((line) => /^ {2}\S/.test(line) && !line.includes('matches for'));
  if (onTheScreen.length < 20) throw new Error(`the screen shows ${onTheScreen.length} rows at 80 cells:\n${lines.join('\n')}`);
  for (const line of onTheScreen) {
    const at = line.search(/line \d+ has TARGET here/);
    if (at !== 25) throw new Error(`a text does not begin on column 25 (it begins on ${at}): ${JSON.stringify(line)}`);
    // the name of the file is cut at fourteen cells in its band, as every file is
    if (!/^ {2}five-hundred\.t[x]?: +\d+: line /.test(line)) throw new Error(`a row is not the line format: ${JSON.stringify(line)}`);
  }
  const rowLine = async (): Promise<number> => (await frame.cursor()).line;
  // the line, in the buffer searched, of the record under the cursor: after a split the list is drawn again for the narrower window, its rows wrap, and the number of a line of the list is nothing a row reads
  const recordLine = async (): Promise<number> => Number(await frame.eval(`(hashmap-get (nth 2 (editor/commands/rows/rows-row-of-line ${literal(LIST)} (cursor-line))) "line")`));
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
  if ((await recordLine()) !== 0) throw new Error(`Home did not go back to the first row: ${await recordLine()}`);
  await frame.keys('<End>');
  if ((await recordLine()) !== MATCHING * 2 - 2) throw new Error(`End did not go to the last row: ${await recordLine()}`); // the record names the LINE of the file: the 500th matching line is the 999th

  // Enter: the buffer searched, the 500th line, on the column of the match
  await frame.keys('<Enter>');
  const landed: [string, { line: number; col: number }] = [await frame.bufferName(), await frame.cursor()];
  if (landed[0] !== source || landed[1].line !== MATCHING * 2 - 2 || landed[1].col !== columnOf(MATCHING - 1)) throw new Error(`Enter on the last row landed on ${JSON.stringify(landed)}`);
  await frame.eval(`(switch-to-buffer ${literal(LIST)})`);
  await frame.eval('(cursor-move 1 0)');

  // Tab on the LAST row: the other window, and the cursor goes there, on the 500th line and the column of its match;
  // the list stays open in its window
  await frame.keys('G');
  await frame.keys('<Tab>');
  const afterTab: [string, { line: number; col: number }, number] = [await frame.bufferName(), await frame.cursor(), Number(await frame.eval('(window-count)'))];
  if (afterTab[0] !== source || afterTab[1].line !== MATCHING * 2 - 2 || afterTab[1].col !== columnOf(MATCHING - 1) || afterTab[2] !== 2) throw new Error(`Tab on the last row landed on ${JSON.stringify(afterTab)} (two windows, the 500th line, its column wanted)`);
  await frame.eval('(window-prev)');
  await inList('after Tab, back in the window of the list');

  // the space bar on the LAST row: the other window shows the 500th line; the cursor stays in the list, on its row
  if ((await recordLine()) !== MATCHING * 2 - 2) throw new Error(`the cursor left the last row after Tab: ${await recordLine()}`);
  const onTheRow = await rowLine();
  await frame.keys(' ');
  await inList('after the space bar');
  if ((await rowLine()) !== onTheRow || (await recordLine()) !== MATCHING * 2 - 2) throw new Error(`the space bar moved the cursor in the list: ${await rowLine()}, was ${onTheRow}`);
  // the other window, read from inside it: its buffer, its line, its column
  await frame.eval('(window-next)');
  const shown = [await frame.bufferName(), await frame.cursor()];
  await frame.eval('(window-prev)');
  if (shown[0] !== source || (shown[1] as { line: number }).line !== MATCHING * 2 - 2 || (shown[1] as { col: number }).col !== columnOf(MATCHING - 1)) throw new Error(`the other window does not show the line of the last row on the column of its match: ${JSON.stringify(shown)}`);
  await inList('back in the window of the list');

  // back to the second row for the mark and g
  await frame.keys('<Home>');
  await frame.keys('j');
  if ((await recordLine()) !== 2) throw new Error(`the cursor is not on the second row (the line 2 of the file): ${await recordLine()}`);
  const rowOfTheSecond = await rowLine();

  // ── 3. a mark, and g ────────────────────────────────────────────────────────────────────────────────────────
  await frame.keys('x');
  const afterMark = String(await frame.eval('(buffer-line (cursor-line))'));
  if (!afterMark.startsWith('* ')) throw new Error(`x did not put a star on the row under the cursor: ${JSON.stringify(afterMark)}`);
  // a line that did not match begins to match, in the buffer searched (through a door of the buffer, not of the list)
  // the cursor is put back on the second row, where the user left it (a buffer shown again has its cursor on its first line)
  await frame.eval(`(progn (switch-to-buffer ${literal(source)}) (buffer-replace-range 1 0 1 8 "TARGET") (switch-to-buffer ${literal(LIST)}) (cursor-move ${rowOfTheSecond} 0) t)`);
  await frame.keys('g');
  await inList('after g');
  const again: [number, number, string] = [Number(await frame.eval(`(length (editor/commands/rows/rows-rows ${literal(LIST)}))`)), await recordLine(), String(await frame.eval('(buffer-line (cursor-line))'))];
  if (again[0] !== MATCHING + 1) throw new Error(`g did not run the search again: ${again[0]} rows, wanted ${MATCHING + 1}`);
  // the row wraps in the window of the list, narrowed by the split: its first line ends after "line 2 has"
  if (again[1] !== 2 || !again[2]!.startsWith('* ') || !again[2]!.includes('3: line 2 has')) throw new Error(`g lost the row of the cursor or its mark: ${JSON.stringify(again)}`);

  // ── 4. no key of the normal state fires ──────────────────────────────────────────────────────────────────────
  for (const key of ['i', 'd']) {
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

  await fs.writeFile(join(artifactsDir, 'occur-500.txt'), `the Enter of the prompt to the list drawn: ${ms} ms; ${MATCHING} matching lines, ${MATCHING} filler lines\n`, 'utf-8');
});
