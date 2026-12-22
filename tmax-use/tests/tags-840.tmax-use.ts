/**
 * @file tags-840.tmax-use.ts
 * @description #840: the tags of a Markdown buffer coloured, through the real client as a user does.
 *
 * One measure. The daemon is started by the runner of tmax-use on a private socket, from the tree of the worktree. A
 * journal buffer is opened by a command of the editor (`find-file`): its tags are coloured at the first frame. A tag
 * typed by the keys of the insert mode is coloured; a tag in inline code and a tag in a fenced block are not. Two
 * captures a second apart while nothing is typed are equal: the colours do not flicker.
 *
 * The colours are read from the capture of the daemon (`frame.capture`): a line with its ANSI escapes. The reader below
 * gives the SGR codes in force on each word of a line. A face of the editor is a 24-bit foreground (`ESC [ 38 ; 2 ; R ; G ;
 * B m`) or the dim (`ESC [ 2 m`); the tokens of Markdown have their colours in the theme (a heading is one token, with the
 * bold). A face is drawn over a token, property by property (#840): a tag on a heading has the colour of its face and the
 * bold of the heading.
 *
 * This file is loaded only by the tmax-use runner. It must NOT be named `*.test.ts`.
 */
import { test } from '../test/index.ts';
import { promises as fs } from 'fs';
import { join } from 'path';

const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';
const KEY = '\x1b[38;2;152;195;121m'; // help-key: todo
const LINK = '\x1b[38;2;97;175;239m'; // help-link: next
const MODE = '\x1b[38;2;198;120;221m'; // help-mode-name: doing (the colour of a keyword, and the bold)
const COUNT = DIM; // help-count: a tag that is not named
const HEADING = '\x1b[38;2;224;108;117m'; // the colour the theme gives a heading of Markdown

/** One run of a captured line: its text and the SGR codes in force when it begins. */
type Run = { text: string; codes: string[] };

/** Read a captured line into its runs: a code that sets a colour or an attribute opens a run, a reset closes every one. */
const runsOf = (line: string): Run[] => {
  const out: Run[] = [];
  let open: string[] = [];
  let text = '';
  let last = 0;
  const flush = (): void => { if (text) out.push({ text, codes: [...open] }); text = ''; };
  for (const match of line.matchAll(/\x1b\[([0-9;]*)m/g)) {
    text += line.slice(last, match.index);
    last = match.index + match[0].length;
    const params = match[1] === '' ? ['0'] : match[1]!.split(';');
    for (let i = 0; i < params.length; i++) {
      const p = params[i]!;
      if (p === '0') { flush(); open = []; }
      else if (p === '22') open = open.filter((c) => c !== BOLD && c !== DIM);
      else if (p === '38' || p === '48') { flush(); open.push(`\x1b[${params.slice(i, i + 5).join(';')}m`); i += 4; }
      else { flush(); open.push(`\x1b[${p}m`); }
    }
  }
  text += line.slice(last);
  flush();
  return out;
};

/** The captured line that holds MARK in its text (its escapes taken out), or undefined. */
const lineHolding = (lines: readonly string[], mark: string): string | undefined => lines.find((l) => l.replace(/\x1b\[[0-9;]*m/g, '').includes(mark));

/** The codes in force on each word of WORDS on the captured line that holds MARK, as one text by word (`-` for none). */
const stylesOn = (lines: readonly string[], mark: string, words: readonly string[]): string[] => {
  const line = lineHolding(lines, mark);
  if (!line) throw new Error(`no captured line holds ${JSON.stringify(mark)}; the lines are:\n${lines.map((l) => JSON.stringify(l)).join('\n')}`);
  const runs = runsOf(line);
  return words.map((word) => {
    const joined = runs.map((run) => run.text).join('');
    const at = joined.indexOf(word);
    if (at < 0) throw new Error(`${JSON.stringify(word)} is not on the line ${JSON.stringify(joined)}`);
    let seen = 0;
    for (const run of runs) {
      if (seen + run.text.length > at) return `${word}=${run.codes.join('') || '-'}`;
      seen += run.text.length;
    }
    return `${word}=?`;
  });
};

/** The captured line that holds MARK with every escape named: what a failure prints and what the two idle captures compare. */
const rawOf = (lines: readonly string[], mark: string): string => {
  const line = lineHolding(lines, mark);
  if (!line) throw new Error(`no captured line holds ${JSON.stringify(mark)}`);
  return line.trimEnd().replace(/\x1b/g, 'ESC');
};

test('#840: a journal buffer shows its tags coloured; a tag typed is coloured; a tag in code is not; nothing flickers', async ({ frame, tmpDir }) => {
  const lines = [
    '# Daily',
    '',
    '## call the bank #next',
    '',
    'use #todo in a doc and #tmax too',
    'but `#next here` is code',
    '',
    '```',
    '#next in a block',
    '```',
    '',
    'plain line',
    '',
  ];
  const folder = join(tmpDir, 'journal');
  const file = join(folder, 'daily.md');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(file, `${lines.join('\n')}\n`, 'utf-8');
  await frame.openFile(file);
  if (await frame.majorMode() !== 'markdown') throw new Error(`expected the major mode markdown, got ${JSON.stringify(await frame.majorMode())}`);

  const first = await frame.capture({ width: 80, height: 24 });
  const shown = first.lines.map((l) => l.replace(/\x1b\[[0-9;]*m/g, '')).join('\n');
  for (const row of ['# Daily', '## call the bank #next', 'use #todo in a doc and #tmax too', 'but `#next here` is code', '#next in a block']) {
    if (!shown.includes(row)) throw new Error(`the buffer does not show the row ${JSON.stringify(row)}; it shows:\n${shown}`);
  }
  // the state tag of a heading with the colour of its face and the bold of the heading; a tag in prose with the face of its
  // name; a tag that is not named with the default face
  const heading = stylesOn(first.lines, 'call the bank', ['#next', 'call']);
  if (heading.join(' ') !== `#next=${BOLD}${LINK} call=${BOLD}${HEADING}`) throw new Error(`the heading colours ${heading.join(' ')}; expected #next in ${JSON.stringify(BOLD + LINK)} and the words of the heading in ${JSON.stringify(BOLD + HEADING)}; the line: ${rawOf(first.lines, 'call the bank')}`);
  const prose = stylesOn(first.lines, 'in a doc', ['#todo', '#tmax', 'use']);
  if (prose.join(' ') !== `#todo=${KEY} #tmax=${COUNT} use=-`) throw new Error(`the line of prose colours ${prose.join(' ')}; expected #todo in ${JSON.stringify(KEY)}, #tmax in ${JSON.stringify(COUNT)} and the words with no code; the line: ${rawOf(first.lines, 'in a doc')}`);

  // a tag in inline code and in a fenced block takes no face: it is drawn as the code around it. The tag is a state tag
  // (next: the face help-link is blue), and the token of code is green in the theme: a face on it would be seen
  const drawnAsCode = (label: string, mark: string, tag: string, around: string): void => {
    const got = stylesOn(first.lines, mark, [tag, around]).map((g) => g.slice(g.indexOf('=') + 1));
    if (got[0] !== got[1] || got[0]!.includes(LINK)) throw new Error(`${label} is coloured ${JSON.stringify(got[0])} (the code around it: ${JSON.stringify(got[1])}); the line: ${rawOf(first.lines, mark)}`);
  };
  drawnAsCode('#next in inline code', 'is code', '#next', 'here');
  drawnAsCode('#next in a fenced block', 'in a block', '#next', 'in');

  // a tag typed by the keys of the insert mode at the end of a line is coloured
  await frame.eval(`(jump-to-line ${lines.indexOf('plain line') + 1})`);
  await frame.keys('A'); // append at the end of the line
  await frame.keys(' #doing');
  await frame.keys('<Escape>');
  await frame.waitForTextContains('plain line #doing');
  const typed = await frame.capture({ width: 80, height: 24 });
  const after = stylesOn(typed.lines, 'plain line #doing', ['#doing', 'plain']);
  if (after.join(' ') !== `#doing=${BOLD}${MODE} plain=-`) throw new Error(`the tag typed colours ${after.join(' ')}; expected #doing in ${JSON.stringify(MODE)}; the line: ${rawOf(typed.lines, 'plain line #doing')}`);

  // nothing flickers: two captures a second apart while nothing is typed are equal, escape for escape
  const idleA = await frame.capture({ width: 80, height: 24 });
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const idleB = await frame.capture({ width: 80, height: 24 });
  const a = idleA.lines.join('\n').replace(/\x1b/g, 'ESC');
  const b = idleB.lines.join('\n').replace(/\x1b/g, 'ESC');
  if (a !== b) throw new Error(`two captures a second apart differ while nothing is typed:\n${a}\n---\n${b}`);
  console.log(`#840 the capture of the heading: ${rawOf(typed.lines, 'call the bank')}`);
  console.log(`#840 the capture of the line typed: ${rawOf(typed.lines, 'plain line #doing')}`);
});
