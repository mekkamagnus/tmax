/**
 * @file editor.ts
 * @description Entries of the hand-written table (`documentation.ts`) for primitives of TypeScript, which
 * cannot carry a docstring of their own (RFC-052, 6.6). Each sentence of a description was checked
 * against the code and the tests by a second reader before it landed (#430, SPEC-430).
 */

import type { DocumentationEntry } from '../documentation.ts';

/** editor: the primitives of this family. */
export const EDITOR_DOCUMENTATION: DocumentationEntry[] = [
  {
    name: 'editor-enter-command-mode',
    category: 'editor',
    signature: '(editor-enter-command-mode)',
    description: "Enter command mode: clear the command line, set the mode of the editor to command and give the focus to the command line. In command mode a key that is text is added to the command line and Enter runs it. Answers the string 'command'. The key ':' runs it in normal mode. Takes no argument.",
    examples: [
      '(editor-enter-command-mode)',
    ],
    related: ['editor-exit-command-mode', 'editor-execute-command-line', 'editor-set-command-line', 'editor-command-line'],
    type: 'function'
  },
  {
    name: 'editor-exit-command-mode',
    category: 'editor',
    signature: '(editor-exit-command-mode)',
    description: "Leave command mode: clear the command line, set the mode of the editor to normal and give the focus back to the buffer. The command line is dropped: nothing of it is run. Answers the string 'normal'. In command mode the key Escape is bound to it, and the handler of the mode answers Escape itself first with the same two changes to the mode and to the command line. Takes no argument.",
    examples: [
      '(editor-exit-command-mode)',
    ],
    related: ['editor-enter-command-mode', 'editor-set-mode', 'editor-execute-command-line'],
    type: 'function'
  },
  {
    name: 'editor-handle-space',
    category: 'keymap',
    signature: '(editor-handle-space)',
    description: "Mark the key SPC as pressed: the first key of a SPC sequence in normal mode. The status line says 'SPC-'. The next key of the normal mode that comes to the lookup of the bindings is looked up as 'SPC KEY' (SPC ; opens M-x): that key clears the mark, and the indicator 'SPC-' with it when no other message has replaced it. A key of that lookup that neither is bound nor starts a longer sequence makes the status line say 'Unbound key: SPC KEY'; a key that starts a longer sequence (as SPC x and SPC h do) is only kept as the start of that sequence and the next key is waited for. Escape after it is not looked up: it cancels the prefix and clears the status line. The mode does not change. Answers the string 'space'. Takes no argument.",
    examples: [
      '(editor-handle-space)',
    ],
    related: ['editor-space-prefix-active-p', 'editor-reset-space-prefix', 'execute-extended-command'],
    type: 'function'
  },
  {
    name: 'editor-set-mode',
    category: 'editor',
    signature: '(editor-set-mode mode)',
    description: "Set the mode of the editor to MODE and answer MODE as a string. MODE is one of normal, insert, visual, command, mx, replace and terminal; another name is the error 'Invalid mode: NAME'. It takes one argument and it must be a string: another count is the error 'editor-set-mode requires exactly 1 argument', another kind is 'editor-set-mode requires a string for argument at position 1'. Nothing else changes: the command line, the status line and the cursor stay as they are. The key 'i' in normal mode uses it to enter insert mode.",
    examples: [
      '(editor-set-mode "insert")',
    ],
    related: ['editor-mode', 'editor-enter-command-mode', 'editor-exit-command-mode'],
    type: 'function'
  },
  {
    name: 'set-prefix',
    category: 'editor',
    signature: '(set-prefix n)',
    description: "Set the count prefix of the editor to N and answer N. N is one number: another count is the error 'set-prefix requires exactly 1 argument: n', and another kind is 'set-prefix requires a number'. A negative N sets the count to 0 and the answer is still N. count-get reads the stored count; prefix-numeric-value answers that count when it is positive, and nil when it is 0. The keys j, k, w and e in normal mode read their count with vim-count-consume, which does not see this count. set-prefix does not consume the count: it stays until a command resets it. In markdown mode the keys z 1 to z 6 call it with the level N, and markdown-fold-by-level then reads N with prefix-numeric-value.",
    examples: [
      '(set-prefix 3)',
    ],
    related: ['count-set', 'count-get', 'prefix-numeric-value', 'vim-count-consume'],
    type: 'function'
  },
  {
    name: 'read-string',
    category: 'editor',
    signature: '(read-string prompt)',
    description: "Write PROMPT on the status line and answer an empty string: no key is read and nothing waits for an input. PROMPT is the first argument and must be a string; with no argument the error is 'read-string requires 1 argument: prompt', with another kind the error is 'read-string prompt must be a string'. More arguments are ignored. A command that asks for a text with it gets an empty string as the text.",
    examples: [
      '(read-string "Name: ")',
    ],
    related: ['completing-read', 'editor-set-status', 'editor-status'],
    type: 'function'
  },
  {
    name: 'shell',
    category: 'editor',
    signature: '(shell &optional cwd)',
    description: "Start a new terminal: a pseudo-terminal that runs the program named by the environment variable SHELL, with no argument, or /bin/sh when SHELL is not set. CWD, when it is a string, is the working folder of that program; without it the working folder of the editor process is used. No other program can be given. The arguments are not checked: an argument of another kind than a string is ignored, and the arguments after the first too. The terminal has the width of the terminal of the editor and one row less than its height, one row at least. Answers the id of the terminal, a string that begins with 'term-'. Each call starts a new terminal. The mode and the status line do not change; the command shell-start calls it, keeps the id as the active terminal and enters terminal mode.",
    examples: [
      '(shell)',
      '(shell "/path/to/my/folder")',
    ],
    related: ['shell-list', 'shell-send', 'shell-kill', 'shell-start'],
    type: 'function'
  },
  {
    name: 'editor-execute-command-line',
    category: 'editor',
    signature: '(editor-execute-command-line)',
    description: "Run the commands of the command line that TypeScript owns; except for the two commands that quit, which answer before this, it then clears the line, sets the mode of the editor to normal and gives the focus back to the buffer. It reads the command line without the blanks at its two ends. 'q' or 'quit' makes the editor quit: the function answers the error 'EDITOR_QUIT_SIGNAL', which the handler of the command mode passes on as the order to quit. 'w', 'write', 'w FILE' or 'write FILE' saves the current buffer, to FILE when a file is given: the status line first says 'Saving' or 'Saving to FILE' (followed by three dots) and 'File saved' or 'Saved to FILE' once the promise of the save resolves; that promise resolves even when the save is refused (no buffer, no file name) or the write fails, so its reason ('Buffer has no associated file', the failure of the write) is replaced a moment later by 'File saved' or 'Saved to FILE'; 'Save failed: REASON' is written only if saveFile throws, which it does not; when the editor has no save operation the status line says 'Save functionality not available' and nothing is saved. 'wq' saves the current buffer and quits the same way after the status line says 'Saving and quitting' (followed by three dots); when the editor has no save operation it says 'Save and quit functionality not available' and the editor does not quit. 'nohl' or 'noh' clears the search highlights, keeps the last search pattern and clears the status line. 'marks' writes ':marks' and the table of the marks to the *Messages* buffer and says ':marks — see *Messages* buffer'; the table keeps its header line 'mark  line  col' when no mark is set, and ':marks — no marks set' is said only when the table could not be built (the editor has no way to evaluate T-Lisp, or (vim-marks-format) did not answer a string). An empty command line does nothing. Any other command makes the status line say 'Unknown command: COMMAND'. Every command except the two that quit answers the command line as a string. When Enter ends a command line, the T-Lisp function editor-dispatch-command-line handles most commands itself, and only a command it does not handle reaches this function. Takes no argument.",
    examples: [
      '(editor-execute-command-line)',
    ],
    related: ['editor-enter-command-mode', 'editor-set-command-line', 'editor-exit-command-mode', 'editor-dispatch-command-line'],
    type: 'function'
  },
];
