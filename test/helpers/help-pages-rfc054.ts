/**
 * @file help-pages-rfc054.ts
 * @description The delta of RFC-054 (M10) in the pages that the tests of #424, #425 and #428 compare with the
 * record of `main`: the page of a function says its module ONCE, in the line of the signature. The paragraph
 * "From module: …" that the record has under the docstring is gone from the page (2026-12-14).
 * And a sentence of a description corrected by round 1 of the repair of the run (2026-12-15) where a recorded
 * page shows it.
 */

import { expect } from "bun:test";

/** The paragraph of the module on the record of `main`: under the docstring, right before the title Source. */
const PARAGRAPH_OF_THE_RECORD = /\n\nFrom module: ([^\n]+)(?=\n\n— Source —)/;

/**
 * Read what RFC-054 (M10) changed on a page of a function, then give the record of `main` without it, so that
 * the rest of the page is compared with the rest of the record.
 *
 * Read, and held: (1) the record holds the paragraph "From module: M" once; (2) the PAGE has no line
 * "From module:"; (3) the page says that module M once before its title Source, at the end of the line of its
 * signature (`… — from module M`): the module was not lost, it is said where the signature is. A page of a
 * variable or of a special form keeps its line of the module on the page and in the record: neither is cut.
 */
export function moduleOnceOnThePage(record: string, page: string): string {
  const paragraph = PARAGRAPH_OF_THE_RECORD.exec(record);
  // a function no module holds (a function of TypeScript, a name that is not defined): the record has no paragraph
  // of the module, and the page has no line of it: nothing changed on that page
  if (paragraph === null) {
    expect({ record: record.includes("From module: "), page: page.includes("From module: ") }).toEqual({ record: false, page: false });
    return record;
  }
  const module = paragraph[1];
  expect({ recordHoldsTheParagraph: true, once: record.split("From module: ").length - 1 }).toEqual({ recordHoldsTheParagraph: true, once: 1 });
  const head = page.slice(0, page.indexOf("— Source —"));
  const linesSayingIt = head.split("\n").filter((line) => line.endsWith(`— from module ${module}`));
  expect({ pageHasNoLineOfTheModule: page.includes("From module: "), saidBy: linesSayingIt.length, beforeTheSource: page.includes("— Source —") }).toEqual({ pageHasNoLineOfTheModule: false, saidBy: 1, beforeTheSource: true });
  return record.replace(PARAGRAPH_OF_THE_RECORD, "");
}

/** The first sentence of `shell-start`, where a recorded page shows it: the record of `main` says "Start a terminal
 * (M-x shell).", which told where the command is found (RFC-054, R3; round 1 of the repair of the run,
 * 2026-12-15); the page says "Start a terminal." A record that does not show the old sentence is given back as
 * it is. Else read, and held: the record holds the old sentence once, the page holds the new one and not the
 * old. Gives the record with the new sentence, so that the rest of the page is compared with the rest of the record. */
export function sentenceOfShellStart(record: string, page: string): string {
  const OLD = "Start a terminal (M-x shell).";
  const NOW = "Start a terminal.";
  if (!record.includes(OLD)) return record;
  expect({ recordHoldsTheOld: record.split(OLD).length - 1, pageHoldsTheNew: page.split(NOW).length - 1, pageStillSaysTheOld: page.includes(OLD) }).toEqual({ recordHoldsTheOld: 1, pageHoldsTheNew: 1, pageStillSaysTheOld: false });
  return record.replace(OLD, NOW);
}
