/**
 * @file kind-flag.ts
 * @description The flag `--as human|agent` of the command lines (decision 17
 *   of SPEC-DBG-SCHEDULER-DESIGN): the one reader of the flag, for the
 *   launcher, for the client CLI and for the TUI child.
 */

import { readClientKind } from "../core/contracts/workspace.ts";
import type { ClientKind } from "../core/contracts/workspace.ts";

/** What the command lines print when the flag is wrong. */
export const AS_FLAG_ERROR = "Error: --as requires 'human' or 'agent'";

/** What a command line says with its flag. */
export type AsFlag =
  | {
    readonly ok: true;
    /** The kind the flag names, or undefined when the flag is not there. */
    readonly kind: ClientKind | undefined;
    /** The indexes of the flag and of its values: they are not files. */
    readonly consumed: ReadonlySet<number>;
  }
  | {
    readonly ok: false;
    readonly message: string;
  };

/**
 * Read every `--as` of a command line, by the role of each argument. An
 * option takes the argument after it as its value, whatever that argument is:
 * an option, `--`, or a word. So the value of a flag is never taken for a
 * flag, and a flag is never taken for the value of something that is itself a
 * value (`-e -w --as dog`: `-w` is the value of `-e`, and `--as` is a flag).
 * Each `--as` must be followed by one of the two words; the last one wins, as
 * the last of a repeated flag wins elsewhere. A `--` that stands as an option
 * ends the options: after it nothing is a flag.
 * @param args - The arguments after the program
 * @param valueFlags - The flags of this command line that take the next argument as their value
 * @returns The kind and the indexes read, or the message of the first wrong flag
 */
export const parseAsFlag = (args: readonly string[], valueFlags: readonly string[]): AsFlag => {
  let kind: ClientKind | undefined;
  const consumed = new Set<number>();
  // Every argument that is the value of an option: not an option itself.
  const values = new Set<number>();
  for (let index = 0; index < args.length; index++) {
    if (values.has(index)) continue;
    const argument = args[index]!;
    if (argument === "--") break;
    if (argument === "--as") {
      const named = readClientKind(args[index + 1]);
      if (named === undefined) return { ok: false, message: AS_FLAG_ERROR };
      kind = named;
      consumed.add(index);
      consumed.add(index + 1);
      values.add(index + 1);
    } else if (valueFlags.includes(argument)) {
      values.add(index + 1);
    }
  }
  return { ok: true, kind, consumed };
};
