// adw-test-classes.ts — which files `test/unit/adw-*.test.ts` are the tests of the ENGINE and which are the
// tests of the TYPESCRIPT RUNNER (RFC-056, the default switch; SPEC-885). Two tracked lists say it:
// `adws/engine/tests.txt` and `adws/typescript-runner-tests.txt`. A search by name is not the list
// (`test/unit/adw-view.test.ts` is the engine's and names nothing under adws/engine;
// `adw-patch-review-gates-phase.test.ts` is the old runner's and names the engine once), so the lists are
// read as they are, and a file that is in neither is named: the wrapper of the suite refuses it.
// Pure: nothing is read here.
export type AdwClasses = { engine: string[]; old: string[]; unclassed: string[] };

/** Class the files given by the two lists. A file in both lists is refused like one in neither: it is not classed. */
export function classAdwFiles(files: string[], engineList: string[], oldList: string[]): AdwClasses {
  const engine = new Set(engineList);
  const old = new Set(oldList);
  const both = [...engine].filter((f) => old.has(f));
  const classed: AdwClasses = { engine: [], old: [], unclassed: both.sort() };
  for (const file of [...files].sort()) {
    if (both.includes(file)) continue;
    if (engine.has(file)) classed.engine.push(file);
    else if (old.has(file)) classed.old.push(file);
    else classed.unclassed.push(file);
  }
  return classed;
}
