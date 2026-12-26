/**
 * @file datatable-851.tmax-use.ts
 * @description #851 (RFC-063, sections 13.2, 13.5, 13.6, 15, 16): the datatable opened through the client door of the
 * harness of tmax-use — one list in the line format, its keys taking over the buffer — at the width of the window.
 *
 * One measure, in two parts. The daemon is started by the runner of tmax-use on a private socket, from the tree of the
 * worktree. The view is opened by the keys a user presses for a command of M-x (`SPC ;`, the name, Enter). Then:
 *
 * 1. At the width the daemon gives its window (80 columns when the runner names none): every title on column 28, every
 *    group of tags ending two cells before the last column, a long title wrapped under the title column; the keys, each
 *    pressed by the key a terminal sends (`<Enter>`, `<Tab>`, `<C-d>`…): j and k by task (from a line of a wrap too), G,
 *    Enter, Tab and the space bar with the other window, g, ? and q; a key of the normal state (`i`, `x`, `:`, `v`) changes
 *    nothing; a digit moves one row.
 * 2. On a view taller than its window, with a row wider than it: the half pages, the columns (C-f, C-b, H, L) and C-l.
 *
 * What this file does not press, and where it is pressed:
 * - `Home` and `End`: the headless door of the harness names no such key (it sends arrows by name, and no Home).
 * - A window of a hundred columns: the harness has no frame (its keys are frameless), so the window of the editor has
 *   the width the daemon gives it.
 * Both are measured with the REAL terminal client in a pseudo-terminal, by the bytes of a terminal, in the rows of the
 *   real path of `test/unit/markdown-datatable-851.test.ts` (`ESC [ H` and `ESC [ F` arrive there as `Home` and `End`;
 *   the screens at 100 and at 80 columns), and in the record of the piece (M-4, M-7).
 *
 * The columns are read from the text of the capture (its escapes taken out): the buffer of the view shows no numbers of
 * its lines, so a column of a row is a column of the screen. The capture is kept under the folder of the artifacts of the
 * measure (`datatable-<width>.txt`).
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';
const literal = (text: string): string => `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const plain = (line: string): string => line.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');
// the line format (RFC-063, 13.5), as the numbers of the RFC
const INDENT = 2;
const STATE = 9;
const FILE = 15;
const TITLE = INDENT + STATE + 1 + FILE + 1; // 28
const RIGHT = 2;

/** The lines of the screen that begin a row: two blanks, then the capital of the state word. */
const rowsOf = (lines: readonly string[]): string[] => lines.filter((line) => /^ {2}[A-Z]/.test(line));
/** The lines of the screen that continue a title: indented under the column of the title. */
const wrapsOf = (lines: readonly string[]): string[] => lines.filter((line) => line.startsWith(' '.repeat(TITLE)) && line.trim() !== '');
/** The laws of the line format, read on a screen of WIDTH columns that shows ROWS rows. */
const lawsOf = (lines: readonly string[], width: number, rows: number, what: string): void => {
  const onScreen = rowsOf(lines);
  if (onScreen.length !== rows) throw new Error(`${what}: expected ${rows} rows on the screen, got ${onScreen.length}:\n${lines.join('\n')}`);
  for (const row of onScreen) {
    if (row.slice(0, INDENT) !== '  ') throw new Error(`${what}: a row does not begin with two blank cells:\n${JSON.stringify(row)}`);
    if (row.slice(INDENT, INDENT + STATE).trim() === '' || row.slice(INDENT, INDENT + STATE).trimEnd() === '' || row.length < INDENT + STATE) throw new Error(`${what}: the band of the state is not nine cells:\n${JSON.stringify(row)}`);
    const band = row.slice(INDENT + STATE + 1, INDENT + STATE + 1 + FILE);
    if (band.trim() === '' || band.trimEnd() === '') throw new Error(`${what}: the band of the file is not fifteen cells:\n${JSON.stringify(row)}`);
    if (!band.trimEnd().endsWith(':')) throw new Error(`${what}: the band of the file has no colon:\n${JSON.stringify(row)}`);
    // the title begins on column 28: the cell there is not a blank
    if (row.slice(TITLE, TITLE + 1) === ' ' || row.length <= TITLE) throw new Error(`${what}: a title does not begin on column ${TITLE}:\n${JSON.stringify(row)}`);
    // (the capture pads every row of the screen to its width: the blanks at the end are the screen's, not the row's)
    if (row.trimEnd().length > width - RIGHT) throw new Error(`${what}: a row is wider than the room of the screen (${width - RIGHT}):\n${JSON.stringify(row)}`);
    // the tags, when there are, end two cells before the last column
    if (/:#?[a-z0-9_-]+(:#?[a-z0-9_-]+)*:$/.test(row.trimEnd())) {
      if (row.trimEnd().length !== width - RIGHT) throw new Error(`${what}: a group of tags does not end two cells before the last column:\n${JSON.stringify(row)}`);
    }
  }
  for (const line of wrapsOf(lines)) if (line.trimEnd().length > width - RIGHT) throw new Error(`${what}: a line of a wrap is wider than the room of the screen:\n${JSON.stringify(line)}`);
};

test('#851: M-x markdown-datatable opens one list in the line format; its keys take over the buffer; the rows follow the width of the window (80 columns)', async ({ frame, tmpDir, artifactsDir }) => {
  // 58 cells: more than the room at 80 columns (43, with a tag of six cells), within the room at 100 (63)
  const LONG = 'a title that is long enough to wrap at eighty columns only';
  if (LONG.length !== 58) throw new Error(`the setup proves its title: ${LONG.length} cells, not 58`);
  const daily = ['# Daily', '## call the bank #next', '### a subtask of the bank #todo #tmax', `#### ${LONG} #todo #tmax`];
  const folder = join(tmpDir, 'journal');
  const file = join(folder, 'daily.md');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(file, `${daily.join('\n')}\n`, 'utf-8');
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
  const screenAt = async (width: number): Promise<string[]> => (await frame.capture({ width, height: 30 })).lines.map(plain);
  const status = async (): Promise<string> => String(await frame.eval("(editor-status)"));
  // the line of the mode is the last row of the screen (the capture of the daemon): it names the mode
  const modeline = (await screenAt(80)).filter((line) => line.trim() !== "").at(-1) ?? "";
  if (!modeline.includes("[datatable]")) throw new Error(`expected the line of the mode to name the mode, got ${JSON.stringify(modeline)}`);

  const number = async (form: string): Promise<number> => {
    const answer = await frame.eval(form);
    const value = Number(String(answer).replace(/^[^0-9-]*/, ''));
    if (!Number.isInteger(value)) throw new Error(`${form} did not answer a number: ${JSON.stringify(answer)}`);
    return value;
  };

  // ── 1. the width the daemon gives its window ───────────────────────────────────────────────────────────
  let width = await number('(window-text-width)');
  if (width !== 80) throw new Error(`the measure was written for a window of 80 cells; the daemon gives ${width}`);
  let lines = await screenAt(width);
  lawsOf(lines, width, 3, `at ${width} columns`);
  if (wrapsOf(lines).length !== 1) throw new Error(`at ${width} columns: the long title is not wrapped on one line after:\n${lines.join('\n')}`);
  const text = await frame.bufferText();
  for (const [word, state] of [['a subtask of the bank', 'TODO'], [LONG.slice(0, 16), 'TODO'], ['call the bank', 'NEXT']] as const) {
    if (!text.includes(word)) throw new Error(`the view does not hold ${JSON.stringify(word)}; it holds:\n${text}`);
    const row = rowsOf(lines).find((line) => line.includes(word));
    if (!row || row.slice(INDENT, INDENT + STATE).trim() !== state) throw new Error(`the row of ${JSON.stringify(word)} does not carry the state ${state}:\n${lines.join('\n')}`);
  }
  await fs.writeFile(join(artifactsDir, `datatable-${width}.txt`), `${lines.join('\n')}\n`, 'utf-8');

  // the cursor on the first task: the task todo of the first line of the file
  const rowLines = lines.map((line, i) => [i, line] as const).filter(([, line]) => rowsOf([line]).length === 1).map(([i]) => i);
  let cursor = await frame.cursor();
  if (cursor.line !== rowLines[0]) throw new Error(`expected the cursor on the first task (line ${rowLines[0]}), got ${JSON.stringify(cursor)}`);

  // a key of the normal state changes nothing: i, d, : and v are no keys of the datatable (x marks a row since #860)
  const before = await frame.eval('(list (editor-mode) (buffer-current) (cursor-line) (window-count))');
  for (const key of ['i', 'd', ':', 'v']) await frame.keys(key);
  const after = await frame.eval('(list (editor-mode) (buffer-current) (cursor-line) (window-count))');
  if (after !== before) throw new Error(`a key of the normal state fired inside the view: ${JSON.stringify([before, after])}`);
  if (!(await status()).includes("Not a key of the datatable")) throw new Error(`expected the status line to say the key is no key of the datatable, got ${JSON.stringify(await status())}`);

  // a digit is no key of the view: 5 j moves one row
  await frame.keys('5');
  await frame.keys('j');
  cursor = await frame.cursor();
  if (cursor.line !== rowLines[1]) throw new Error(`expected the cursor on the second task after 5 j (one row, to line ${rowLines[1]}), got ${JSON.stringify(cursor)}`);
  // from the line of the wrap of the second task: k goes to its first line, j to the task after
  await frame.eval(`(cursor-move ${rowLines[1]! + 1} 3)`);
  await frame.keys('k');
  if ((await frame.cursor()).line !== rowLines[1]) throw new Error('expected the cursor on the first line of the task after k, from a line of its wrap');
  await frame.eval(`(cursor-move ${rowLines[1]! + 1} 3)`);
  await frame.keys('j');
  if ((await frame.cursor()).line !== rowLines[2]) throw new Error('expected the cursor on the task after j, from a line of the wrap of the task before');
  await frame.keys('k');
  if ((await frame.cursor()).line !== rowLines[1]) throw new Error('expected the cursor on the task before after k');

  // G: the last task; j keeps the cursor there
  await frame.keys('G');
  const last = rowLines[2]!;
  if ((await frame.cursor()).line !== last) throw new Error('expected the cursor on the last task after G');
  await frame.keys('j');
  if ((await frame.cursor()).line !== last) throw new Error('expected the cursor kept on the last task after j');

  // Enter on the last task: its file, on its heading; the buffer of the view stays, in its mode
  await frame.keys('<Enter>');
  if ((await frame.bufferName()) !== file) throw new Error(`expected the file of the task after Enter, got ${JSON.stringify(await frame.bufferName())}`);
  cursor = await frame.cursor();
  if (cursor.line !== daily.indexOf('## call the bank #next')) throw new Error(`expected the cursor on the heading of the task (line ${daily.indexOf('## call the bank #next')}), got ${JSON.stringify(cursor)}`);
  const stayed = await frame.eval('(if (member "*Datatable*" (buffer-list)) "there" "gone")');
  if (String(stayed).includes('gone')) throw new Error('expected the buffer of the view to stay after Enter');
  await frame.eval('(switch-to-buffer "*Datatable*")');
  if ((await frame.majorMode()) !== 'datatable') throw new Error('expected the buffer of the view to keep its mode after Enter');
  const takeover = await frame.eval('(key-binding-resolve "i")');
  if (!String(takeover).includes('not-a-key')) throw new Error(`expected i to be taken over in the view, got ${JSON.stringify(takeover)}`);

  // Tab: the file in the OTHER window, the cursor there; the list stays in its window, in its mode
  if ((await number('(window-count)')) !== 1) throw new Error('the setup proves its window: one before Tab');
  // on the LAST task: its line in the list (the fifth) is not the line of its heading in the file (the second), so
  // the line the cursor is read on tells the file from the list
  await frame.eval(`(cursor-move ${rowLines[2]} 0)`);
  await frame.keys('<Tab>');
  if ((await number('(window-count)')) !== 2) throw new Error('expected two windows after Tab with one');
  let windows = await frame.eval('(mapcar (lambda (w) (nth 2 w)) (window-list))');
  if (!String(windows).includes('*Datatable*') || !String(windows).includes(file)) throw new Error(`expected the list and the file in two windows after Tab, got ${windows}`);
  if ((await number('(window-current)')) !== 1) throw new Error('expected the cursor in the other window after Tab');
  // the cursor is read in the editor: the window that is current is the other one, and the cursor is on the heading there
  const there = await number('(cursor-line)');
  if (there !== daily.indexOf('## call the bank #next')) throw new Error(`expected the cursor on the heading of the task in the other window (line ${daily.indexOf('## call the bank #next')}), got line ${there}`);
  // the space bar: the file of the task under the cursor in the other window, the cursor kept in the list
  await frame.eval('(window-prev)');
  await frame.keys('k');
  await frame.keys('<Space>');
  windows = await frame.eval('(mapcar (lambda (w) (nth 2 w)) (window-list))');
  if (!String(windows).includes('*Datatable*') || !String(windows).includes(file)) throw new Error(`expected the list and the file in the two windows after the space bar, got ${windows}`);
  if ((await number('(window-current)')) !== 0) throw new Error('expected the cursor kept in the list after the space bar');

  // the one window again (the keys of the windows are no keys of the view: the window is closed by its own door here)
  await frame.eval('(delete-other-windows)');
  if ((await number('(window-count)')) !== 1) throw new Error('expected one window again before g');
  // g: a task typed on the disk is a row
  await fs.appendFile(file, '\n## read the paper #todo\n', 'utf-8');
  await frame.keys('g');
  const again = await frame.bufferText();
  if (!again.includes('read the paper')) throw new Error(`the view does not hold the task typed on the disk after g; it holds:\n${again}`);

  // ? opens the page of the help with the keys of the view; q there returns to the view
  await frame.keys('?');
  if ((await frame.bufferName()) !== '*Help*') throw new Error(`expected the page of the help after ?, got ${JSON.stringify(await frame.bufferName())}`);
  const page = await frame.bufferText();
  for (const key of ['j', 'k', 'Enter', 'Tab', 'SPC', 'q', 'g', 'Home', 'End', 'G', 'C-d', 'C-u', 'C-f', 'C-b', 'H', 'L', 'C-l', '?']) {
    if (!page.split('\n').some((line) => line.startsWith(key.padEnd(13)))) throw new Error(`the page of the help has no line for the key ${key}:\n${page}`);
  }
  await frame.keys('q');
  if ((await frame.bufferName()) !== '*Datatable*') throw new Error(`expected the view after q on the page of the help, got ${JSON.stringify(await frame.bufferName())}`);

  // ── 2. a view taller than its window, with a row wider than it ──────────────────────────────────────
  const scroll = join(tmpDir, 'scroll');
  const wide = join(tmpDir, 'wide');
  await fs.mkdir(scroll, { recursive: true });
  await fs.mkdir(wide, { recursive: true });
  await fs.writeFile(join(scroll, 'many.md'), `${Array.from({ length: 60 }, (_, i) => `## task number ${i} of sixty #todo`).join('\n')}\n`, 'utf-8');
  await fs.writeFile(join(wide, 'wide.md'), `## a row wider than the window #todo #${'z'.repeat(120)}\n`, 'utf-8');
  await frame.eval(`(markdown-datatable-folders-set (list ${literal(scroll)} ${literal(wide)}))`);
  await frame.eval('(delete-other-windows)');
  await frame.keys('g');
  if ((await number('(window-count)')) !== 1) throw new Error('expected one window before the half pages');
  if ((await number('(buffer-line-count)')) < 40) throw new Error('the setup proves its view: taller than its window');
  await frame.eval('(cursor-move 2 0)');
  await frame.keys('<C-d>');
  const down = (await frame.cursor()).line;
  if (down <= 2 || down >= 40) throw new Error(`expected the cursor to move by half a page after C-d, got line ${down}`);
  await frame.keys('<C-u>');
  const up = (await frame.cursor()).line;
  if (up >= down || up < 2) throw new Error(`expected the cursor to move up by half a page after C-u, got line ${up} (it was ${down})`);
  await frame.keys('G');
  await frame.keys('<C-f>');
  const right = await number('(viewport-left-get)');
  if (right <= 0) throw new Error(`expected the view to move to the right after C-f, got ${right}`);
  await frame.keys('H');
  if ((await number('(viewport-left-get)')) !== 0) throw new Error('expected the first column after H');
  await frame.keys('L');
  const far = await number('(viewport-left-get)');
  if (far <= 0) throw new Error(`expected the last columns after L, got ${far}`);
  await frame.keys('<C-b>');
  if ((await number('(viewport-left-get)')) !== 0) throw new Error(`expected the first column after C-b from ${far}`);
  await frame.keys('<C-l>');
  if ((await number('(viewport-top-get)')) <= 0) throw new Error('expected the view recentred on the last row after C-l');
  const wideScreen = await screenAt(80);
  lawsOf(wideScreen.filter((line) => !line.includes('z'.repeat(40))), 80, wideScreen.filter((line) => /^ {2}[A-Z]/.test(line) && !line.includes('z'.repeat(40))).length, 'at 80 columns, the view taller than its window');
  if (!wideScreen.some((line) => line.includes('z'.repeat(40)))) throw new Error('expected the row wider than the window on the screen (cut at the edge)');

  // q closes the view: the window shows the buffer the user was in
  await frame.keys('q');
  const closedTo = await frame.bufferName();
  if (closedTo === '*Datatable*') throw new Error('expected the view closed after q');
  if (closedTo !== start) throw new Error(`expected the buffer the user was in after q, got ${JSON.stringify(closedTo)}`);
  const left = await frame.eval('(if (member "*Datatable*" (buffer-list)) "still there" "gone")');
  if (!String(left).includes('gone')) throw new Error(`expected no buffer *Datatable* after q, got ${JSON.stringify(left)}`);
});
