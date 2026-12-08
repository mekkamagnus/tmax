/**
 * @file search.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** search: the primitives of this family. */
export const SEARCH_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'project-search',
    category: 'search',
    signature: '(project-search root pattern)',
    description: "Search the files under the folder ROOT for the lines that contain PATTERN as plain text, and answer a list with one element for each line found: a list of the path of the file, the number of the line (the first line is 1) and the text of the line without the blanks at its two ends. The answer is an empty list when no line contains PATTERN. ROOT and PATTERN are two strings and the count is exact: another count is the error 'project-search requires exactly 2 arguments', another kind is 'project-search requires a string for argument at position 1' or 'project-search requires a string for argument at position 2'. The walk does not enter a folder that is more than 20 levels below ROOT. A file or a folder whose name is in a fixed list (node_modules, .git, dist, build, target, bin, obj, coverage, and others) or ends with .pyc, .o, .so, .dll or .exe is passed over. A folder that cannot be read and a file that cannot be read are passed over.",
    examples: [
      '(project-search "/path/to/my/project" "TODO")',
    ],
    related: ['project-detect-root', 'project-files-walk', 'project-search-cmd'],
    type: 'function'
  },
];
