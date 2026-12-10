/**
 * @file motions.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** motions: the primitives of this family. */
export const MOTIONS_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'line-first-column',
    category: 'cursor',
    signature: '(line-first-column)',
    description: 'Move the cursor to column 0, the first character of the current line; the line stays the same. Takes no argument: an argument is an error, and an error too when the editor has no current buffer. The answer is nil.',
    examples: [
      '(line-first-column)',
    ],
    related: ['line-last-column', 'line-first-non-blank', 'line-next'],
    type: 'function'
  },
  {
    name: 'line-next',
    category: 'cursor',
    signature: '(line-next &optional count)',
    description: 'Move the cursor down COUNT lines, one line for every whole number below COUNT (with 1.5 that is two lines) and one line when COUNT is not given, and put it on the first non-blank character of the line reached; the line stops at the last line of the buffer when COUNT goes past it; a COUNT above 2^53, or an infinite one, is accepted and the call never returns. COUNT is a number; a negative COUNT, or a COUNT that is NaN, counts as 0, and with 0 the line stays and only the column moves. An error when COUNT is not a number, when there is more than one argument, or when the editor has no current buffer. The answer is nil. On a line that has only blanks the cursor goes to the end of that line, and to column 0 on an empty line.',
    examples: [
      '(line-next)',
      '(line-next 3)',
    ],
    related: ['line-previous', 'line-first-non-blank', 'cursor-move'],
    type: 'function'
  },
  {
    name: 'line-previous',
    category: 'cursor',
    signature: '(line-previous &optional count)',
    description: 'Move the cursor up COUNT lines, one line for every whole number below COUNT (with 1.5 that is two lines) and one line when COUNT is not given, and put it on the first non-blank character of the line reached; the line stops at line 0 when COUNT goes past it; a COUNT above 2^53, or an infinite one, is accepted and the call never returns. COUNT is a number; a negative COUNT, or a COUNT that is NaN, counts as 0, and with 0 the line stays and only the column moves. An error when COUNT is not a number, when there is more than one argument, or when the editor has no current buffer. The answer is nil. On a line that has only blanks the cursor goes to the end of that line, and to column 0 on an empty line.',
    examples: [
      '(line-previous)',
      '(line-previous 5)',
    ],
    related: ['line-next', 'line-first-non-blank', 'cursor-move'],
    type: 'function'
  },
  {
    name: 'page-down',
    category: 'cursor',
    signature: '(page-down)',
    description: 'Move the cursor down by as many lines as the terminal is high (the number terminal-height-get answers) and put it on the first non-blank character of the line reached; the line stops at the last line of the buffer. An error when there is no current buffer. The answer is nil. On a line that has only blanks the cursor goes to the end of that line, and to column 0 on an empty line. Takes no argument.',
    examples: [
      '(page-down)',
    ],
    related: ['page-up', 'half-page-down', 'terminal-height-get'],
    type: 'function'
  },
  {
    name: 'page-up',
    category: 'cursor',
    signature: '(page-up)',
    description: 'Move the cursor up by as many lines as the terminal is high (the number terminal-height-get answers) and put it on the first non-blank character of the line reached; the line stops at line 0. An error when there is no current buffer. The answer is nil. On a line that has only blanks the cursor goes to the end of that line, and to column 0 on an empty line. Takes no argument.',
    examples: [
      '(page-up)',
    ],
    related: ['page-down', 'half-page-up', 'terminal-height-get'],
    type: 'function'
  },
  {
    name: 'half-page-down',
    category: 'cursor',
    signature: '(half-page-down)',
    description: 'Move the cursor down by half the height of the terminal, rounded down (half of the number terminal-height-get answers) and put it on the first non-blank character of the line reached; the line stops at the last line of the buffer. An error when there is no current buffer. The answer is nil. On a line that has only blanks the cursor goes to the end of that line, and to column 0 on an empty line. Takes no argument.',
    examples: [
      '(half-page-down)',
    ],
    related: ['half-page-up', 'page-down', 'terminal-height-get'],
    type: 'function'
  },
  {
    name: 'half-page-up',
    category: 'cursor',
    signature: '(half-page-up)',
    description: 'Move the cursor up by half the height of the terminal, rounded down (half of the number terminal-height-get answers) and put it on the first non-blank character of the line reached; the line stops at line 0. An error when there is no current buffer. The answer is nil. On a line that has only blanks the cursor goes to the end of that line, and to column 0 on an empty line. Takes no argument.',
    examples: [
      '(half-page-up)',
    ],
    related: ['half-page-down', 'page-up', 'terminal-height-get'],
    type: 'function'
  },
  {
    name: 'symbol-at-point',
    category: 'cursor',
    signature: '(symbol-at-point)',
    description: 'Return, as a string, the word at the cursor: the run of ASCII letters, digits and hyphens of the current line that holds the cursor column, or that ends just before the cursor. A cursor column past the end of the line is read as the end of the line. An empty string when the character at the cursor is not a letter, a digit or a hyphen and the character before the cursor is not one either (at column 0 there is no character before, so there the character at the cursor alone decides) and when the editor has no current buffer; a cursor on a blank, a parenthesis, a dot, an underscore or the end of the line right after a word answers that word. Takes no argument.',
    examples: [
      '(symbol-at-point)',
    ],
    related: ['word-under-cursor-next', 'help-follow', 'describe-function'],
    type: 'function'
  },
  {
    name: 'word-end-WORD',
    category: 'cursor',
    signature: '(word-end-WORD &optional count)',
    description: 'Move the cursor to the last character of the WORD under the cursor, a WORD being a run of characters that are not whitespace, punctuation included, and answer nil. When the cursor is already on that last character, or on whitespace, the cursor goes to the last character of the next WORD. When the cursor is on the last column of a line, or past its last character, the motion starts at the first column of the next line. Empty lines and lines of only whitespace are passed over. On the last column of the last line the cursor does not move. When nothing but whitespace follows, the cursor stops at the start of the last character of the last line (column 0 when that line is empty); a cursor past the last character of the last line is moved back onto that character. The optional argument COUNT repeats the search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character. In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-end-WORD)',
    ],
    related: ['word-previous-end-WORD', 'word-end', 'word-next-WORD'],
    type: 'function'
  },
  {
    name: 'word-next',
    category: 'cursor',
    signature: '(word-next &optional count)',
    description: 'Move the cursor to the first character of the next word, a word being a run of ASCII letters, digits and underscores, and answer nil. Punctuation and whitespace are passed over: from a word the cursor goes to the word after it, and from punctuation or whitespace to the word that follows. At the end of a line the motion goes on to the next line. When no word follows, the cursor stops on the last line, in the column just past its last character (column 0 when that line is empty). The optional argument COUNT repeats the search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character. In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-next)',
      '(word-next 3)',
    ],
    related: ['word-previous', 'word-end', 'word-next-WORD'],
    type: 'function'
  },
  {
    name: 'word-next-WORD',
    category: 'cursor',
    signature: '(word-next-WORD &optional count)',
    description: 'Move the cursor to the first character of the next WORD, a WORD being a run of characters that are not whitespace, punctuation included, and answer nil. From inside a WORD the cursor goes to the WORD after it, and from whitespace to the WORD that follows. At the end of a line the motion goes on to the next line. Empty lines and lines of only whitespace are passed over. When no WORD follows, the cursor stops at the start of the last character of the last line (column 0 when that line is empty). The optional argument COUNT repeats the search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character. In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-next-WORD)',
      '(word-next-WORD 2)',
    ],
    related: ['word-previous-WORD', 'word-end-WORD', 'word-next'],
    type: 'function'
  },
  {
    name: 'word-previous-WORD',
    category: 'cursor',
    signature: '(word-previous-WORD &optional count)',
    description: 'Move the cursor to the first character of the WORD found by a search backward from two characters before the cursor on its line, or from the last character of the previous line when fewer than two characters precede the cursor on its line, and answer nil (a WORD is a run of characters that are not whitespace, punctuation included; the character just before the cursor is not looked at). When no WORD is found the cursor stops at line 0, column 0. So, when a WORD precedes it on the line, from the first or the second character of a WORD the cursor goes to the WORD before it, and from whitespace right after a WORD of one character it skips that WORD too (on a b c, from the space after b the cursor lands on a); from a later character of a WORD it stops on the first character of that WORD, and from other whitespace on the first character of the WORD before (on aa bb c, from the space after bb the cursor lands on bb). From the first column of a line other than the first, the first step goes to the end of the previous line. Empty lines and lines of only whitespace are passed over. The optional argument COUNT repeats this backward search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character (an ideograph, a Hangul syllable or a fullwidth form is one code unit, not two). In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-previous-WORD)',
    ],
    related: ['word-next-WORD', 'word-previous-end-WORD', 'word-previous'],
    type: 'function'
  },
  {
    name: 'word-previous-end',
    category: 'cursor',
    signature: '(word-previous-end &optional count)',
    description: 'Move the cursor to the nearest word character (classified by an ASCII letter, a digit or an underscore as its first code point) found by searching backward from two characters before the cursor, crossing to previous lines when necessary, and answer nil. So from the first character of a word the cursor lands on the last character of the word before, punctuation passed over, and from inside a word on the character two characters to its left, or on the last character of the word before when the cursor is on the second character of its word, stopping at line 0, column 0 if no earlier word character is found. From the first or the second column of a line, the search starts at the last character of the previous line. In the first column of the first line the cursor does not move, and when the first line is reached with no word character found the cursor stops at line 0, column 0. The optional argument COUNT repeats this backward search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character. In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-previous-end)',
    ],
    related: ['word-end', 'word-previous-end-WORD', 'word-previous'],
    type: 'function'
  },
  {
    name: 'word-previous-end-WORD',
    category: 'cursor',
    signature: '(word-previous-end-WORD &optional count)',
    description: 'Move the cursor to the nearest character that is not whitespace found by searching backward from two characters before the cursor, crossing to previous lines when necessary, and answer nil. So from the first character of a WORD (a run of characters that are not whitespace, punctuation included) the cursor lands on the last character of the WORD before, and from inside a WORD on the character two characters to its left, or on the last character of the WORD before when the cursor is on the second character of its WORD, stopping at line 0, column 0 if no earlier non-whitespace character is found. From the first or the second column of a line, the search starts at the last character of the previous line. In the first column of the first line the cursor does not move, and when the first line is reached with nothing but whitespace before the cursor the cursor stops at line 0, column 0. The optional argument COUNT repeats this backward search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character (an ideograph, a Hangul syllable or a fullwidth form is one code unit, not two). In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-previous-end-WORD)',
    ],
    related: ['word-end-WORD', 'word-previous-end', 'word-previous-WORD'],
    type: 'function'
  },
  {
    name: 'word-end',
    category: 'cursor',
    signature: '(word-end &optional count)',
    description: 'Move the cursor to the last character of the word under the cursor, a word being a run of ASCII letters, digits and underscores, and answer nil. When the cursor is already on the last character of a word, or on whitespace or punctuation, the cursor goes to the last character of the next word, and punctuation is passed over; on a one-character word in the first column of its line the cursor does not move. At the end of a line the motion goes on to the next line. When no word follows, the cursor stops on the last line, in the column just past its last character (column 0 when that line is empty). The optional argument COUNT repeats the search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character. In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-end)',
      '(word-end 2)',
    ],
    related: ['word-previous-end', 'word-end-WORD', 'word-next'],
    type: 'function'
  },
  {
    name: 'word-previous',
    category: 'cursor',
    signature: '(word-previous &optional count)',
    description: 'Move the cursor, when it is on a word (a run of ASCII letters, digits and underscores) in a column other than the first of its line, past its first character or on it, to the first character of the word before that one on the same line, punctuation and whitespace between them passed over, or to the first column of the line when the word under the cursor is the first word of the line; and answer nil. Punctuation between the two words is passed over. With the cursor in the first column of a line other than the first, the cursor goes to the first character of the last word of the previous line, or to the first column of that line when it has no word character. In the first column of the first line the cursor does not move. From whitespace or punctuation, in a column other than the first of the line, the cursor goes to line 0, column 0, the start of the buffer; from the column just past the last character of a line that ends in a word character it goes to the first character of the word before it on that line, or to the first column of that line when no word precedes it; and from the column just past the last character of a line that ends in whitespace or punctuation to line 0, column 0. The optional argument COUNT repeats the search; without it the search runs once, a finite positive count no greater than 2^53 is rounded up to a whole number of searches (with 1.5 the search runs twice), a count of 0 or less, or a NaN, leaves the cursor in place, and a count above 2^53, or an infinite one, is accepted and the call never returns. A character made of more than one code unit, such as a letter with a combining accent or a keycap, counts as one character. In visual mode the end of the selection follows the cursor. An error when there is more than one argument, when the count is not a number, or when there is no current buffer.',
    examples: [
      '(word-previous)',
      '(word-previous 5)',
    ],
    related: ['word-next', 'word-previous-end', 'word-previous-WORD'],
    type: 'function'
  },
];
