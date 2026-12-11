/**
 * @file help-pages-445.ts
 * @description The delta of SPEC-445 (#445) in the pages that the tests of #424, #425 and #428 compare with
 * the record of `main` (`test/fixtures/help-424/pages-of-main.json`,
 * `test/fixtures/help-428/pages-of-main.json`): the docstring of `help-follow` has two sentences more,
 * because on the page of a mode the key follows a name in brackets only.
 *
 * The page of the mode itself is no page of that code since SPEC-445 (it is the page of the buffer that is
 * current, and `describe-mode` takes no argument): the two pages of the mode of the record are compared
 * by no test, and the page of this code is pinned by `test/unit/mode-page-445.test.ts`.
 */

import { expect } from "bun:test";

/** The first sentence of the docstring of help-follow, as the record of `main` shows it: alone on its line. */
export const FOLLOW_DOCSTRING_OF_MAIN = "Describe the symbol at point in *Help* and push onto history.";
/** What SPEC-445 wrote after it: the end of the first line of the page and the two lines that follow. */
const FOLLOW_ADDED_OF_445 = " On the page\nof a mode, only a name in brackets is followed: a cell that is no link (the\nname of a minor mode, `Prefix', `Unnamed action') says so.";

/**
 * The page of help-follow with the docstring of `main`: the two sentences SPEC-445 added are cut, after
 * they were read exactly. The text that comes out is compared with the record of `main`.
 */
export function withoutFollowDocstringOf445(text: string): string {
  const at = text.indexOf(FOLLOW_DOCSTRING_OF_MAIN);
  expect({ witness: at >= 0 }).toEqual({ witness: true }); // the docstring is on the page
  expect({ added: text.slice(at).startsWith(FOLLOW_DOCSTRING_OF_MAIN + FOLLOW_ADDED_OF_445) }).toEqual({ added: true });
  return text.slice(0, at) + FOLLOW_DOCSTRING_OF_MAIN + text.slice(at + FOLLOW_DOCSTRING_OF_MAIN.length + FOLLOW_ADDED_OF_445.length);
}
