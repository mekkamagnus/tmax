/**
 * @file private-home.ts
 * @description A private HOME for the rows of ONE test file, one by row. The REPL keeps its history in a file under
 * HOME (`~/.config/tmax/tlisp-repl-history`, #839 piece 3 item 3): every input evaluated at the prompt is a line of
 * that file, and a new editor reads it the first time its history is needed. A file whose rows type at the prompt of
 * the REPL under the HOME of the whole run would write beside the other files and read, in each new editor, what the
 * files before it wrote.
 *
 * Usage, at the top level of the file:
 *
 * ```ts
 * const home = privateHomePerRow("r393-home-");
 * beforeEach(() => home.enter());
 * afterEach(() => home.leave());
 * ```
 *
 * `enter` makes a folder under the temp folder of the run and makes it HOME until `leave`. `leave` puts the HOME of
 * the environment back and removes the folder — after READING its operand (docs/learnings.md: a removal never runs
 * on a path that was computed): the operand must be a folder under the temp folder of the run whose name begins with
 * the prefix and goes on after it; anything else is kept and said, never removed. Both paths are compared as the
 * folders they name (`/tmp` and `/private/tmp` are one on macOS).
 */
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface PrivateHomePerRow {
  /** Make a private folder and make it HOME. Answers its path. */
  enter(): string;
  /** The path of the folder of this row. Throws before `enter` and after `leave`: a row asks it inside its own life. */
  path(): string;
  /** Put the HOME of the environment back and remove the folder of this row. */
  leave(): void;
}

export function privateHomePerRow(prefix: string): PrivateHomePerRow {
  if (!/^[a-z0-9][a-z0-9-]*-$/.test(prefix)) throw new Error(`privateHomePerRow: the prefix must end with a dash: ${JSON.stringify(prefix)}`);
  let home: string | undefined;
  let before: string | undefined;
  return {
    enter(): string {
      if (home !== undefined) throw new Error(`privateHomePerRow: enter was called twice without leave (${home})`);
      before = process.env.HOME;
      home = mkdtempSync(join(tmpdir(), prefix));
      process.env.HOME = home;
      return home;
    },
    path(): string {
      if (home === undefined) throw new Error("privateHomePerRow: path was asked before enter, or after leave");
      return home;
    },
    leave(): void {
      if (before === undefined) delete process.env.HOME;
      else process.env.HOME = before;
      const made = home;
      home = undefined;
      before = undefined;
      if (made === undefined) return;
      const real = realpathSync(made);
      const expected = join(realpathSync(tmpdir()), prefix);
      if (!real.startsWith(expected) || real.length <= expected.length) throw new Error(`kept: not a private folder of this file: ${made}`);
      rmSync(real, { recursive: true, force: true });
    },
  };
}
