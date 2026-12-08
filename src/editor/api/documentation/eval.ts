/**
 * @file eval.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** eval: the primitives of this family. */
export const EVAL_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'error',
    category: 'eval',
    signature: '(error &rest arguments)',
    description: "Signal an error: the evaluation stops there and the form answers no value; a handler of condition-case named error receives the message as a string. With no argument the message is 'error'. When the first argument is a string that contains %s, %d or %% and there is a second argument, each %s is replaced by the next argument as text, each %d by that argument as a whole number (0 when it is not a number) and each %% by a % sign; a directive with no argument left becomes empty. Otherwise the message is every argument printed as valueToString prints it, joined by one space; a string is printed between double quotes. When no handler catches the error, the command that ran it fails: the status line says the message and the message is written to *Messages*.",
    examples: [
      '(error "Buffer is read-only")',
      '(error "bad value: %s" 42)',
    ],
    related: ['message', 'editor-quit', 'should-throw'],
    type: 'function'
  },
];
