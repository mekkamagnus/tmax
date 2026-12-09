/**
 * @file windows.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** windows: the primitives of this family. */
export const WINDOWS_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'delete-other-windows',
    category: 'window',
    signature: '(delete-other-windows)',
    description: 'Close every window but the focused one, which then fills the editor. Does nothing when the editor has a single window. The cursor, the buffer shown and the top line shown stay where they are. Answers nil. Takes no argument.',
    examples: [
      '(delete-other-windows)',
    ],
    related: ['window-close', 'split-window', 'window-count'],
    type: 'function'
  },
  {
    name: 'split-window',
    category: 'window',
    signature: '(split-window type)',
    description: "Split the focused window in two and answer nil. The argument is one string: 'horizontal' divides the height of the focused window and puts the new window under it, 'vertical' divides its width and puts the new window at its right. The new window shows the same buffer, with the cursor and the top line of the focused window, and it comes right after the focused window in the list of windows. The focus stays on the window that was focused. The split is an error that says 'too small to split' when the focused window has fewer than 6 rows, for 'horizontal', or fewer than 20 columns, for 'vertical'. An argument that is missing, is not a string, or is any other string is an error.",
    examples: [
      '(split-window "horizontal")',
      '(split-window "vertical")',
    ],
    related: ['window-next', 'window-close', 'delete-other-windows'],
    type: 'function'
  },
  {
    name: 'window-resize-height',
    category: 'window',
    signature: '(window-resize-height delta)',
    description: 'Change the height of the focused window by DELTA rows and answer nil. DELTA is the one argument, a number: positive grows the window, negative shrinks it; an argument that is missing or is not a number is an error. When a split that divides heights encloses the focused window, the window grows or shrinks by about DELTA rows inside that split, the other side of the split loses or gains the same rows, and the change stops when one of the two sides has 3 rows left; when that split has 6 rows or fewer to divide, its two sides are instead split evenly, whatever DELTA is (the second side takes the one row left over when the number is odd). When the layout is a split but none of its splits that divide heights encloses the focused window, nothing changes. With a single window, DELTA is added to the stored height of the window, and the result is never under 3.',
    examples: [
      '(window-resize-height 5)',
      '(window-resize-height -3)',
    ],
    related: ['window-resize-width', 'window-height', 'window-balance'],
    type: 'function'
  },
  {
    name: 'window-resize-width',
    category: 'window',
    signature: '(window-resize-width delta)',
    description: 'Change the width of the focused window by DELTA columns and answer nil. DELTA is the one argument, a number: positive grows the window, negative shrinks it; an argument that is missing or is not a number is an error. When a split that divides widths encloses the focused window, the window grows or shrinks by about DELTA columns inside that split, the other side of the split loses or gains the same columns, and the change stops when one of the two sides has 10 columns left; when that split has 20 columns or fewer to divide, its two sides are instead split evenly, whatever DELTA is (the second side takes the one column left over when the number is odd). When the layout is a split but none of its splits that divide widths encloses the focused window, nothing changes. With a single window, DELTA is added to the stored width of the window, and the result is never under 10.',
    examples: [
      '(window-resize-width 10)',
      '(window-resize-width -5)',
    ],
    related: ['window-resize-height', 'window-width', 'window-balance'],
    type: 'function'
  },
  {
    name: 'viewport-left-set',
    category: 'window',
    signature: '(viewport-left-set column)',
    description: 'Set the left column the editor holds for the viewport (the number viewport-left-get answers) to COLUMN and answer COLUMN; the cursor does not move. COLUMN is a number; a negative COLUMN is taken as 0. An error when there is not exactly one argument or when it is not a number.',
    examples: [
      '(viewport-left-set 12)',
    ],
    related: ['viewport-left-get', 'viewport-top-set', 'terminal-width-get'],
    type: 'function'
  },
];
