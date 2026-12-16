/**
 * @file daemon-call-guard-deps.ts
 * @description #502 — what the system says is the user's own: the real
 *   `GuardDeps` of `daemon-call-guard.ts`.
 *
 *   The sources do not read the environment of the call (measured 2026-12-16):
 *   with a private HOME typed, Bun's `userInfo().homedir` prints that folder,
 *   so it cannot say what the home of the ACCOUNT is. The account database can:
 *   `dscacheutil -q user -a uid <uid>` on macOS (9 ms), `getent passwd <uid>`
 *   on Linux. The temp folder of the user on macOS is
 *   `getconf DARWIN_USER_TEMP_DIR` (5 ms); Linux has no such name, and there a
 *   TMPDIR that is missing or `/tmp` is refused and any other folder is taken
 *   for private.
 *
 *   A source that does not answer makes its answer "not known", never a guess:
 *   the guard then refuses a guarded call and says why.
 */

import { spawnSync } from 'node:child_process';
import { canonicalSocketPath } from '../core/socket-path.ts';
import type { GuardDeps, GuardFacts } from './daemon-call-guard.ts';

/** What one system command answered. `problem` is empty when it ran to its end. */
export interface SystemAnswer {
  readonly status: number | null;
  readonly stdout: string;
  readonly problem: string;
}

export type SystemRunner = (command: string, args: readonly string[]) => SystemAnswer;

/** Runs one system command, for two seconds at most. */
export const realSystemRunner: SystemRunner = (command, args) => {
  const run = spawnSync(command, [...args], { encoding: 'utf8', timeout: 2_000 });
  const problem = run.error ? run.error.message : run.signal ? `killed by ${run.signal}` : '';
  return { status: run.status, stdout: run.stdout ?? '', problem };
};

/** An answer of the system: the folder, or why it is not known (empty `why` when it is). */
export interface SystemFolder {
  readonly folder: string | undefined;
  readonly why: string;
}

/** The home of the account of `uid`. */
export const accountHomeOf = (platform: NodeJS.Platform, uid: number | undefined, run: SystemRunner): SystemFolder => {
  if (uid === undefined) return { folder: undefined, why: 'this system has no uid for the process' };
  if (platform === 'darwin') {
    const answer = run('/usr/bin/dscacheutil', ['-q', 'user', '-a', 'uid', String(uid)]);
    const home = /^dir: (.+)$/m.exec(answer.stdout)?.[1]?.trim();
    if (answer.status === 0 && home !== undefined && home !== '') return { folder: home, why: '' };
    return { folder: undefined, why: `dscacheutil did not name it (${answer.problem || `exit ${answer.status}`})` };
  }
  if (platform === 'linux') {
    const answer = run('getent', ['passwd', String(uid)]);
    const home = answer.stdout.trim().split(':')[5];
    if (answer.status === 0 && home !== undefined && home !== '') return { folder: home, why: '' };
    return { folder: undefined, why: `getent did not name it (${answer.problem || `exit ${answer.status}`})` };
  }
  return { folder: undefined, why: `no source is known on ${platform}` };
};

/**
 * The temp folder of the user on macOS. On a system that has no name for it the
 * answer is "nothing to compare" (`why` empty, no folder); on macOS a command
 * that does not answer is "not known".
 */
export const userTempFolderOf = (platform: NodeJS.Platform, run: SystemRunner): SystemFolder => {
  if (platform !== 'darwin') return { folder: undefined, why: '' };
  const answer = run('/usr/bin/getconf', ['DARWIN_USER_TEMP_DIR']);
  const folder = answer.stdout.trim().replace(/\/+$/, '');
  if (answer.status === 0 && folder !== '') return { folder, why: '' };
  return { folder: undefined, why: `getconf did not name it (${answer.problem || `exit ${answer.status}`})` };
};

/** What the system says, from the sources named above. */
export const guardFactsOf = (platform: NodeJS.Platform, uid: number | undefined, run: SystemRunner): GuardFacts => {
  const account = accountHomeOf(platform, uid, run);
  const userTemp = userTempFolderOf(platform, run);
  return {
    defaultSocket: canonicalSocketPath(),
    accountHome: account.folder,
    accountHomeNotKnown: account.why,
    userTempFolder: userTemp.folder,
    userTempFolderNotKnown: userTemp.why,
  };
};

let memo: GuardFacts | undefined;

/** The real dependencies: the system is asked once by a process (a launcher calls the client's door in the same process). */
export const realGuardDeps = (): GuardDeps => ({
  facts: () => (memo ??= guardFactsOf(process.platform, process.getuid?.(), realSystemRunner)),
});
