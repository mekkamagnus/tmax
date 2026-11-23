/**
 * @file bookmarks-restart.tmax-use.ts
 * @description SPEC-273 (#273) persistence leg: set a bookmark, STOP the
 *   daemon, launch a FRESH one against the same HOME, jump back — the
 *   bookmark survives a REAL daemon restart because it rides the file at
 *   ~/.config/tmax/bookmarks, not memory.
 *
 * The bookmark flow is driven by REAL KEYS on both daemons (rules/testing.md:
 * a tmax-use e2e test sends real keys and inspects editor state): SPC b m
 * then Enter to save, SPC b j, the name, Enter to jump. Eval is used only
 * to set the scene (open the file, normal mode, the point) and to read
 * state back. The YAML playbook schema has no restart action, so this
 * criterion lives here. Loaded only by the tmax-use runner (the
 * `.tmax-use.ts` suffix keeps Bun's test discovery away).
 *
 * SOCKET ISOLATION IS NOT OPTIONAL HERE. `TmaxInstance.launch` with no
 * `socketPath` falls back to the DEFAULT daemon socket, and its
 * pre-cleanup then unlinks that socket file — detaching whatever editor
 * owns it, and letting the test daemon take over the path. An earlier
 * version of this test did exactly that. So: every launch below gets its
 * own private socket path under the test's temp directory (one per
 * launch, so the second launch's pre-cleanup cannot touch the first
 * daemon). Whatever happens — a failed assertion, a failed launch, a
 * failure between the two daemons — every daemon started here is closed
 * and every temp dir removed, by a single `finally`.
 */
import { test } from '../test/index.ts';
import { TmaxInstance } from '../src/instance.ts';
import type { TmaxUseError } from '../src/errors.ts';
import type { TaskEither } from '../../src/utils/task-either.ts';
import { defaultSocketPath } from '../../src/core/socket-path.ts';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

/** Throw on mismatch — the sibling tests' assertion style (the runner's
 * `expect` is a frame-fluent builder, not a value matcher). */
const check = (ok: boolean, message: string): void => {
  if (!ok) throw new Error(message);
};

/** Run a harness step, turning its Left into a thrown error. */
const attempt = async <R>(step: TaskEither<TmaxUseError, R>, what: string): Promise<R> => {
  const r = await step.run();
  if (r._tag === 'Left') throw new Error(`${what} failed: ${r.left.message}`);
  return r.right;
};

/** Launch a daemon on a PRIVATE socket under `dir` — never the default one. */
const launchPrivate = (
  dir: string,
  name: string,
  cwd: string,
  env: Record<string, string>,
): ReturnType<typeof TmaxInstance.launch> => {
  const socketPath = join(dir, `${name}.sock`);
  check(socketPath !== defaultSocketPath(), 'refusing to launch on the default daemon socket');
  return TmaxInstance.launch({ socketPath, cwd, env });
};

test('bookmark survives a real daemon restart (SPEC-273 persistence)', async () => {
  const home = await fs.mkdtemp(join(tmpdir(), 'bm-home-'));
  const cwd = await fs.mkdtemp(join(tmpdir(), 'bm-cwd-'));
  const sockets = await fs.mkdtemp(join(tmpdir(), 'bm-sock-'));
  const file = join(cwd, 'bm-restart.txt');
  /** Undone in reverse order at the end, on every path. */
  const teardown: Array<() => Promise<void>> = [
    async () => {
      for (const dir of [home, cwd, sockets]) {
        await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
      }
    },
  ];
  try {
    await fs.writeFile(file, 'alpha\nbeta\ngamma\n', 'utf-8');

    // ── daemon #1: set the bookmark by keys ──────────────────────────
    const first = await launchPrivate(sockets, 'one', cwd, { HOME: home }).run();
    if (first._tag === 'Left') throw new Error(`launch #1 failed: ${first.left.message}`);
    const closeFirst = first.right.close.bind(first.right);
    teardown.push(async () => {
      await closeFirst().run().catch(() => undefined);
    });
    const frame1 = first.right.frame();
    // Scene: the file open, normal mode, the point on line 2 column 3.
    await attempt(frame1.eval(`(progn (find-file-open "${file}") (editor-set-mode "normal") (cursor-move 1 2))`), 'scene setup');
    await attempt(frame1.keys('<SPC>bm'), 'SPC b m');
    const prompt = await attempt(frame1.eval('(editor-mode)'), 'read mode after SPC b m');
    check(prompt.trim() === 'mx', `SPC b m did not open the set prompt (mode ${JSON.stringify(prompt)})`);
    await attempt(frame1.keys('<Enter>'), 'Enter on the set prompt');
    const status = await attempt(frame1.eval('(editor-status)'), 'read status after Enter');
    check(status.includes('bookmark set: bm-restart.txt'), `set status missing: ${JSON.stringify(status)}`);
    const saved = await fs.readFile(join(home, '.config', 'tmax', 'bookmarks'), 'utf-8');
    check(saved.startsWith('bm-restart.txt\t'), `persisted record malformed: ${JSON.stringify(saved)}`);
    check(saved.includes('\t2\t3'), `persisted point malformed: ${JSON.stringify(saved)}`);

    // ── daemon #2: a FRESH process against the same HOME, jump by keys ──
    const second = await launchPrivate(sockets, 'two', cwd, { HOME: home }).run();
    if (second._tag === 'Left') throw new Error(`launch #2 failed: ${second.left.message}`);
    const closeSecond = second.right.close.bind(second.right);
    teardown.push(async () => {
      await closeSecond().run().catch(() => undefined);
    });
    const frame2 = second.right.frame();
    await attempt(frame2.eval('(editor-set-mode "normal")'), 'scene setup'); // a fresh daemon starts in insert mode
    await attempt(frame2.keys('<SPC>bj'), 'SPC b j');
    await attempt(frame2.keys('bm-restart'), 'type the name');
    await attempt(frame2.keys('<Enter>'), 'Enter on the jump prompt');
    const buffer = await attempt(frame2.eval('(buffer-current)'), 'read buffer after the jump');
    check(buffer.includes('bm-restart.txt'), `jump did not open the target: ${JSON.stringify(buffer)}`);
    // 0-based cursor == the 1-based record's line 2 / col 3.
    const line = await attempt(frame2.eval('(cursor-line)'), 'read cursor line');
    check(line.trim() === '1', `line not restored after restart: ${JSON.stringify(line)}`);
    const column = await attempt(frame2.eval('(cursor-column)'), 'read cursor column');
    check(column.trim() === '2', `column not restored after restart: ${JSON.stringify(column)}`);
  } finally {
    for (const undo of teardown.reverse()) await undo();
  }
});
