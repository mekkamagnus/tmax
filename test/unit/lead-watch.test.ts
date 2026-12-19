/**
 * @file lead-watch.test.ts
 * @description #533 (RFC-060, piece 2): the watch as a script (`scripts/lead-watch.ts`) and the rule of
 *   the grader in a file (S5, `rules/specs.md`).
 *
 *   The watch makes the checks that need no judgment from ONE model (processes, the lock, refusals,
 *   panes at one moment) and prints one line by finding. The rows give the model; nothing is asked of
 *   the machine but by `--live`, and that with a private folder of the lock.
 *
 *   A TEST NEVER TAKES THE LOCK OF THE MACHINE (`~/.heavy-run`), and never loads a job. Every run of
 *   the script in this file goes through ONE door, `watch()`, which gives a private folder of the lock
 *   by the environment name; the last row reads this file and keeps it so. No row calls `launchctl`,
 *   tmux or herdr.
 */

import { afterAll, describe, expect, test } from "bun:test";

import { readFileSync } from "node:fs";
import { join } from "node:path";

const REPO = join(import.meta.dir, "..", "..");

describe("the rule of the grader is in a file (S5, rules/specs.md)", () => {
  test("the rule of the grader is in a file: the section says what is major and what is minor, that an order names the grader and its prompt file, that a dead grader makes a void round, and that a piece keeps its grader", () => {
    const rules = readFileSync(join(REPO, "rules", "specs.md"), "utf8");
    const section = rules.split(/^## /m).find((part) => part.split("\n")[0] === "The grader and the severity");
    expect(section).toBeDefined();
    // The white space of the section is collapsed: a phrase of the rule is never cut by the end of a line.
    const text = (section ?? "").replace(/\s+/g, " ");
    // The severity: major is a criterion not met, or a behaviour by which a person loses work; minor is the text, a name, a built file.
    expect(text).toMatch(/\bMAJOR\b/);
    expect(text).toMatch(/criterion is not met/);
    expect(text).toMatch(/lose work/);
    expect(text).toMatch(/\bMINOR\b/);
    expect(text).toMatch(/the text, a name or a built file/);
    // The grader: the order names it and its prompt file.
    expect(text).toMatch(/order names the grader/);
    expect(text).toMatch(/prompt file/);
    // A dead grader makes a void round, which runs again with the same grader; a piece does not change grader.
    expect(text).toMatch(/grader died is VOID/);
    expect(text).toMatch(/runs again with the same grader/);
    expect(text).toMatch(/does not change grader between its rounds/);
    // One section of the file carries it, and no other section does.
    expect(rules.split(/^## /m).filter((part) => /MAJOR/.test(part)).length).toBe(1);
  });
});
