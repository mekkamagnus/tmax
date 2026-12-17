import { afterEach, describe, expect, test } from 'bun:test';
import { testSocketPath } from '../fixtures/server-test-helpers.ts';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { WorkspaceManager, resolveLastWorkspaceFile } from '../../src/core/workspace.ts';
import { TmaxServer } from '../../src/server/server.ts';

// BUG-73: the last-workspace marker must derive from the same root as the
// workspace dir (honoring TMAX_WORKSPACE_DIR), not the real HOME. Covers path
// derivation (both branches) and the write path (updateLastWorkspace writes the
// marker under the sandbox, never the real home).

const ORIGINAL_HOME = process.env.HOME;
const ORIGINAL_WS_DIR = process.env.TMAX_WORKSPACE_DIR;

function uniqueSocket(): string {
  return testSocketPath('lw');
}

afterEach(() => {
  if (ORIGINAL_HOME === undefined) delete process.env.HOME;
  else process.env.HOME = ORIGINAL_HOME;
  if (ORIGINAL_WS_DIR === undefined) delete process.env.TMAX_WORKSPACE_DIR;
  else process.env.TMAX_WORKSPACE_DIR = ORIGINAL_WS_DIR;
});

describe('BUG-73 last-workspace marker honors TMAX_WORKSPACE_DIR', () => {
  test('sandbox: marker resolves under TMAX_WORKSPACE_DIR, not HOME', () => {
    const wsDir = mkdtempSync(join(tmpdir(), 'tmax-lw-ws-'));
    const home = mkdtempSync(join(tmpdir(), 'tmax-lw-home-'));
    process.env.TMAX_WORKSPACE_DIR = wsDir;
    process.env.HOME = home;
    try {
      expect(resolveLastWorkspaceFile()).toBe(join(wsDir, 'last-workspace'));
    } finally {
      rmSync(wsDir, { recursive: true, force: true });
      rmSync(home, { recursive: true, force: true });
    }
  });

  test('production (TMAX_WORKSPACE_DIR unset): marker is still ~/.config/tmax/last-workspace', () => {
    const home = mkdtempSync(join(tmpdir(), 'tmax-lw-home-'));
    process.env.HOME = home;
    delete process.env.TMAX_WORKSPACE_DIR;
    try {
      expect(resolveLastWorkspaceFile()).toBe(join(home, '.config', 'tmax', 'last-workspace'));
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  // #502 (round 3, F-13): an EMPTY TMAX_WORKSPACE_DIR is "not set" for the daemon, as it is
  // for the guard of the calls of a daemon. Before: the folder was "" and the files of the
  // workspaces fell into the working folder of the daemon (here: the folder of the project).
  test('an empty TMAX_WORKSPACE_DIR is "not set": the marker and the workspaces are under HOME, never in the working folder', async () => {
    const home = mkdtempSync(join(tmpdir(), 'tmax-lw-home-'));
    process.env.HOME = home;
    process.env.TMAX_WORKSPACE_DIR = '';
    // The folder of the workspaces exists and is empty: the list is empty (on the old reader the
    // folder was "" and the reading failed).
    mkdirSync(join(home, '.config', 'tmax', 'workspaces'), { recursive: true });
    try {
      expect(resolveLastWorkspaceFile()).toBe(join(home, '.config', 'tmax', 'last-workspace'));
      const listed = await new WorkspaceManager().list().run();
      expect(listed._tag).toBe('Right');
      expect(listed._tag === 'Right' ? listed.right : undefined).toEqual([]);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
  test('write path: updateLastWorkspace writes under the sandbox, not the real HOME', async () => {
    const wsDir = mkdtempSync(join(tmpdir(), 'tmax-lw-ws-'));
    const home = mkdtempSync(join(tmpdir(), 'tmax-lw-home-'));
    process.env.TMAX_WORKSPACE_DIR = wsDir;
    process.env.HOME = home;
    const server = new TmaxServer(uniqueSocket(), true);
    try {
      // #504 (SPEC-504): a daemon which no frame ever connected to does not write the marker.
      await (server as unknown as { updateLastWorkspace: (name: string) => Promise<void> }).updateLastWorkspace('before-any-frame');
      expect(existsSync(join(wsDir, 'last-workspace'))).toBe(false);
      // updateLastWorkspace is private; invoke it for this white-box test of
      // the write path (server.ts — writes this.lastWorkspaceFile), with a frame connected.
      server.createFrame('client-bug-73', 'tui');
      await (server as unknown as { updateLastWorkspace: (name: string) => Promise<void> }).updateLastWorkspace('my-workspace');

      const marker = join(wsDir, 'last-workspace');
      expect(existsSync(marker)).toBe(true);
      expect(readFileSync(marker, 'utf-8')).toBe('my-workspace');
      // The real HOME config path is never touched.
      expect(existsSync(join(home, '.config', 'tmax', 'last-workspace'))).toBe(false);
    } finally {
      try { await server.shutdown(); } catch { /* not started — best effort */ }
      rmSync(wsDir, { recursive: true, force: true });
      rmSync(home, { recursive: true, force: true });
    }
  });
});
