/**
 * @file daemon-guard-census.ts
 * @description #502 — the guarded verbs of the launcher's door, READ FROM ITS SOURCE: what
 *   the launcher handles among the verbs of the client (its diagnostic pass-through and its
 *   `--workspace-kill`), and what it adds. `--eval` is left out: it is the launcher's own
 *   name for `-e` once the call is routed. Used by the table and by the live rows, so the
 *   two cannot disagree.
 */

import { GUARDED_FLAGS, LAUNCHER_GUARDED_FLAGS } from '../../src/cli/daemon-call-guard.ts';

/** The guarded verbs of the launcher's door, in the order of a sort. */
export const launcherGuardedVerbs = (launcherSource: string): string[] =>
  [...new Set([
    ...[...launcherSource.matchAll(/['"](--[a-z-]+)['"]/g)].map((match) => match[1] ?? '').filter((flag) => GUARDED_FLAGS.has(flag) && flag !== '--eval'),
    ...LAUNCHER_GUARDED_FLAGS,
  ])].sort();
