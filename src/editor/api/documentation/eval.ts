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
    description: "Signal an error: the evaluation stops there and the form answers no value; a handler of condition-case named error receives the message as a string. With no argument the message is 'error'. When the first argument is a string that contains %s, %d or %% and there is a second argument, each %s is replaced by String of the next argument's value, each %d by String of Math.floor of its numeric value (0 for a non-number, with non-finite numbers preserved), and each %% by a % sign without consuming an argument; a %s or %d with no argument left becomes empty. Otherwise the message is every argument printed as valueToString prints it, joined by one space; a string is printed between double quotes. When an editor command returns an uncaught error, the editor reports it in the status message (the text the screen shows on the row above the status line) and sends it to the message log, except that the message EDITOR_QUIT_SIGNAL follows the quit path without that reporting.",
    examples: [
      '(error "Buffer is read-only")',
      '(error "bad value: %s" 42)',
    ],
    related: ['message', 'editor-quit', 'should-throw'],
    type: 'function'
  },
];
