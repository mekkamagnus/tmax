import { describe, test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * #681 — the reference of T-Lisp and the manual of the editor say what the code does after the piece.
 */

const REPO = join(import.meta.dir, "../..");
const reference = readFileSync(join(REPO, "docs/tmax/tlisp.texinfo"), "utf8");
const manual = readFileSync(join(REPO, "docs/tmax/tmax.texinfo"), "utf8");

describe("#681 — the reference of T-Lisp (docs/tmax/tlisp.texinfo)", () => {
  test("no sentence says any more that C-\\ returns to a terminal", () => {
    expect(reference).not.toContain("@kbd{C-\\} again returns to it");
    expect(reference).not.toContain("of the core is what @kbd{C-\\} runs in the");
    expect(reference).not.toContain("terminal last left with @kbd{C-\\}");
  });

  test("shell-exit: the entry says that the editor is in its normal mode on the view of the terminal", () => {
    expect(reference).toContain("@deffn Command shell-exit");
    expect(reference).toMatch(/@deffn Command shell-exit[\s\S]{0,600}?normal mode on the view of\s+that terminal/);
  });

  test("shell-resume: the entry says that i or a in the view of a terminal runs it, and that C-\\ is bound to no key", () => {
    expect(reference).toMatch(/@deffn Function shell-resume[\s\S]{0,900}?In the view of a terminal[\s\S]{0,200}?@kbd\{i\}/);
    expect(reference).toMatch(/@deffn Function shell-resume[\s\S]{0,1200}?bound to nothing in the normal state/);
  });

  test("the view has its entries: the mode, the keys of the scroll, the limit of the rows kept", () => {
    expect(reference).toContain("@deffn {Major Mode} terminal-view-mode");
    // the setting is a variable of a module: it is changed by its function, from an init file
    expect(reference).toMatch(/@defvar terminal-view-scroll-keys[\s\S]{0,600}?terminal-view-set-scroll-keys/);
    expect(reference).not.toMatch(/\(setq terminal-view-scroll-keys/);
    expect(reference).toMatch(/@defvar terminal-view-history-limit[\s\S]{0,300}?10,000|@defvar terminal-view-history-limit[\s\S]{0,300}?10000/);
    expect(reference).toMatch(/@deffn Function terminal-view-p[\s\S]{0,200}?@kbd\{C-\\\}/);
  });

  test("the entries and the manual say what happens at the limit: a higher cursor goes up with the lines that stop being kept, to the first line", () => {
    expect(reference).toMatch(/@deffn Function terminal-view-sync[\s\S]{0,900}?lines stopped being kept/);
    expect(reference).toMatch(/@deffn Function terminal-view-refresh[\s\S]{0,900}?at the limit[\s\S]{0,200}?first line/i);
    const section = manual.slice(manual.indexOf("@node The View of a Terminal\n"));
    const body = section.slice(0, section.indexOf("\n@node ", 10) > 0 ? section.indexOf("\n@node ", 10) : undefined);
    expect(body).toMatch(/at the limit[\s\S]{0,200}?first line/i);
  });
});

describe("#681 — the manual of the editor (docs/tmax/tmax.texinfo)", () => {
  test("the key C-\\ leaves the terminal mode and the editor is in its normal mode on the view", () => {
    expect(manual).not.toMatch(/^@item C-\\\nReturn to the terminal last left/m);
    expect(manual).toMatch(/In the terminal mode @kbd\{C-\\\} leaves the program \(@code\{shell-exit\}\): the\s+editor is in its normal mode on a read-only view of that terminal/);
    // C-\ is a key of the TERMINAL state, not of the normal state: it is no item of the table of the normal state
    // (test/unit/manual-keys-470.test.ts, row 5)
    expect(manual).not.toMatch(/^@item C-\\\n/m);
  });

  test("the mode of the view is named in the manual: every major mode registered is named there (test/unit/manual-keys-470.test.ts, row 3)", () => {
    expect(manual).toMatch(/major mode @code\{terminal-view-mode\}/);
  });

  test("the view of a terminal is a section of the manual: what it shows, i or a, the keys of the scroll, the limit", () => {
    expect(manual).toMatch(/@node The View of a Terminal\n/);
    const section = manual.slice(manual.indexOf("@node The View of a Terminal\n"));
    const body = section.slice(0, section.indexOf("\n@node ", 10) > 0 ? section.indexOf("\n@node ", 10) : undefined);
    expect(body).toContain("@kbd{i} or @kbd{a}");
    expect(body).toMatch(/sends the scroll keys to the program/);
    expect(body).toContain("@code{terminal-view-scroll-keys}");
    expect(body).toContain("@code{terminal-view-history-limit}");
    expect(body).toMatch(/read-only/);
  });
});
