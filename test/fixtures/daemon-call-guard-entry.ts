#!/usr/bin/env bun
/**
 * @file daemon-call-guard-entry.ts
 * @description #502 — a child of the live rows of the guard (`test/unit/
 *   daemon-call-guard-live.test.ts`): the REAL door, `runLauncher` or
 *   `runTmaxClient`, with the facts of the test in place of the system's.
 *
 *   The real home of the account and the real temp folder of the user are
 *   never used by a test, not even as strings. A test stands private folders
 *   in for them and names them here:
 *
 *     TMAX_GUARD_FIXTURE='{"door":"launcher","accountHome":"…","userTempFolder":"…"}'
 *
 *   `door` is `launcher` (the default: `bin/tmax` and the compiled binary) or
 *   `client` (`bin/tmaxclient`). With the launcher's door the route the
 *   launcher answers is printed (`ROUTE=embedded` | `ROUTE=daemon`) and the
 *   process ends: `main.ts` would start the editor there, and no test does.
 *
 *   The settings of the call (the socket, HOME, TMPDIR) are NOT set here: they
 *   are the environment the test gives this child, as for any process.
 */

import { runLauncher } from '../../src/cli/launcher.ts';
import { runTmaxClient } from '../../src/client/cli.ts';
import type { GuardDeps, GuardFacts } from '../../src/cli/daemon-call-guard.ts';
import { canonicalSocketPath } from '../../src/core/socket-path.ts';

interface Spec {
  readonly door?: 'launcher' | 'client';
  readonly accountHome?: string;
  readonly userTempFolder?: string;
  /** True: the fixture says the system did not name the temp folder of the user. */
  readonly userTempNotKnown?: boolean;
}

const spec = JSON.parse(process.env.TMAX_GUARD_FIXTURE ?? '{}') as Partial<Spec>;

const facts = (): GuardFacts => ({
  defaultSocket: canonicalSocketPath(),
  accountHome: spec.accountHome,
  userTempFolder: spec.userTempFolder,
  accountHomeNotKnown: spec.accountHome === undefined ? 'the fixture names no home of an account' : '',
  userTempFolderNotKnown: spec.userTempNotKnown === true ? 'the fixture says the system did not name it' : '',
});

const guard: GuardDeps = { facts };
const argv = process.argv.slice(2);

if (spec.door === 'client') {
  await runTmaxClient(argv, guard);
} else {
  const route = await runLauncher(argv, guard);
  console.log(`ROUTE=${route}`);
}
