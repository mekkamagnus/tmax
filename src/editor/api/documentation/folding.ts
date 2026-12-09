/**
 * @file folding.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** folding: the primitives of this family. */
export const FOLDING_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'fold-open',
    category: 'fold',
    signature: '(fold-open line)',
    description: 'Remove the fold that starts on LINE: the lines it hid are shown again, unless another fold still hides them (with the folds from line 0 to line 5 and from line 2 to line 4 closed, (fold-open 0) leaves the fold from line 2 to line 4, so lines 3 and 4 stay hidden), and fold-is-collapsed answers false for LINE (a boolean that prints as nil and is falsy, but it is not the value nil: for that answer X, (null X) and (eq X nil) answer the same boolean false, which prints as nil and is not the value nil either). LINE is read as a number, a line counted from 0 as cursor-line counts; its kind is not checked: nil is 0, t is 1, the string "2" is 2 and the empty list is 0 as well, and an argument that is not a number at all (a list with an element, a symbol) changes nothing. When no fold starts on LINE nothing changes. An error when there is no argument; an argument after LINE is ignored. The answer is nil.',
    examples: [
      '(fold-open 0)',
    ],
    related: ['fold-close', 'fold-toggle', 'fold-is-collapsed'],
    type: 'function'
  },
];
