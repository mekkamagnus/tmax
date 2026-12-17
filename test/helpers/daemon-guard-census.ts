/**
 * @file daemon-guard-census.ts
 * @description #502 — the guarded verbs of the launcher's door, READ FROM ITS SOURCE: what
 *   the launcher handles among the verbs of the client (its diagnostic pass-through and its
 *   `--workspace-kill`), and what it adds. `--eval` is left out: it is the launcher's own
 *   name for `-e` once the call is routed. `--workspace-new` is left out too (#505, round 3):
 *   the launcher ROUTES no such verb — it refuses it before the diagnostic pass-through hands
 *   the line to the client, and the refusal's message names the flag. Used by the table and by
 *   the live rows, so the two cannot disagree.
 */

import { GUARDED_FLAGS, LAUNCHER_GUARDED_FLAGS } from '../../src/cli/daemon-call-guard.ts';

/** The guarded verbs the launcher names but does not route: `-e`'s long name, and the verb it refuses. */
const NAMED_NOT_ROUTED = new Set(['--eval', '--workspace-new']);

/** The guarded verbs of the launcher's door, in the order of a sort. */
export const launcherGuardedVerbs = (launcherSource: string): string[] =>
  [...new Set([
    ...[...launcherSource.matchAll(/['"](--[a-z-]+)['"]/g)].map((match) => match[1] ?? '').filter((flag) => GUARDED_FLAGS.has(flag) && !NAMED_NOT_ROUTED.has(flag)),
    ...LAUNCHER_GUARDED_FLAGS,
  ])].sort();
