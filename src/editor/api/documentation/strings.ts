/**
 * @file strings.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** strings: the primitives of this family. */
export const STRINGS_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'downcase',
    category: 'string',
    signature: '(downcase string)',
    description: 'Return STRING with every uppercase character changed to its lowercase one; STRING itself and the buffer are not changed. An error when there is no argument or when the first argument is not a string; arguments after the first are ignored.',
    examples: [
      '(downcase "Abc")',
    ],
    related: ['string-downcase', 'downcase-word', 'upcase-word'],
    type: 'function'
  },
];
