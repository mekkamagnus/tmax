/**
 * @file visual.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** visual: the primitives of this family. */
export const VISUAL_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'visual-enter-block-mode',
    category: 'editing',
    signature: '(visual-enter-block-mode)',
    description: "Enter the visual mode with a rectangular selection: the same columns on every line between its two ends. The selection begins and ends at the cursor. The status message is set to '-- VISUAL BLOCK --', which the screen shows on the echo row above the status line; the status line itself shows '--VISUAL--' for every visual selection. Answers the string 'visual'. Takes no argument.",
    examples: [
      '(visual-enter-block-mode)',
    ],
    related: ['visual-enter-char-mode', 'visual-enter-line-mode', 'visual-exit'],
    type: 'function'
  },
  {
    name: 'visual-enter-char-mode',
    category: 'editing',
    signature: '(visual-enter-char-mode)',
    description: "Enter the visual mode with a selection by characters. The selection begins and ends at the cursor. The status message is set to '-- VISUAL --', which the screen shows on the echo row above the status line; the status line itself shows '--VISUAL--' for every visual selection. Answers the string 'visual'. Takes no argument.",
    examples: [
      '(visual-enter-char-mode)',
    ],
    related: ['visual-enter-line-mode', 'visual-enter-block-mode', 'visual-exit'],
    type: 'function'
  },
  {
    name: 'visual-enter-line-mode',
    category: 'editing',
    signature: '(visual-enter-line-mode)',
    description: "Enter the visual mode with a selection by whole lines. The selection begins and ends at column 0 of the line of the cursor, and the cursor does not move. The status message is set to '-- VISUAL LINE --', which the screen shows on the echo row above the status line; the status line itself shows '--VISUAL--' for every visual selection. Answers the string 'visual'. Takes no argument.",
    examples: [
      '(visual-enter-line-mode)',
    ],
    related: ['visual-enter-char-mode', 'visual-enter-block-mode', 'visual-exit'],
    type: 'function'
  },
  {
    name: 'visual-exit',
    category: 'editing',
    signature: '(visual-exit)',
    description: "Leave the visual mode: the selection is dropped, the mode becomes normal and the status message is emptied. It does so whatever the mode was. Answers the string 'normal'. Takes no argument.",
    examples: [
      '(visual-exit)',
    ],
    related: ['visual-enter-char-mode', 'visual-get-selection', 'visual-delete'],
    type: 'function'
  },
  {
    name: 'visual-update-end',
    category: 'editing',
    signature: '(visual-update-end)',
    description: 'Move the end of the visual selection to the cursor; the start of the selection and its kind stay. Nothing changes when the mode is not the visual mode or when there is no selection. Answers nil. The handler of the keys of the visual mode calls it after the command of each key mapped in the visual mode has run without throwing, except the key that follows a pending text object (i or a) when it is not Escape or C-g, which is sent to visual-dispatch-text-object without the call; and the default bindings of the motion keys of the visual mode (h, j, k, l, w, b, e, 0, $, G and others) end with a call to it. cursor-move and word-next move the end of the selection to the cursor by themselves. Takes no argument.',
    examples: [
      '(visual-update-end)',
    ],
    related: ['visual-get-selection', 'visual-enter-char-mode', 'cursor-move'],
    type: 'function'
  },
];
