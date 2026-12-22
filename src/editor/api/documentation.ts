/**
 * @file documentation.ts
 * @description Documentation system for tmax editor
 *
 * Provides comprehensive documentation for T-Lisp functions, tutorials, and guides.
 */

import { createString, createList, createNil } from '../../tlisp/values';
import { TLispValue, TLispInterpreter, TLispFunctionImpl } from '../../tlisp/types';
import { Either } from '../../utils/task-either';
import type { AppError } from '../../error/types';
import { EVAL_DOCSTRING, EXPAND_MACRO_CALL_DOCSTRING, READ_FROM_STRING_DOCSTRING } from '../../tlisp/eval-ops';
import { BOUNDP_DOCSTRING, FBOUNDP_DOCSTRING, INTERN_DOCSTRING, SYMBOL_FUNCTION_DOCSTRING, SYMBOL_VALUE_DOCSTRING } from '../../tlisp/symbol-ops';

/**
 * Documentation entry for a function
 */
export interface DocumentationEntry {
  /** Function name */
  name: string;
  /** Category (buffer, editor, keymap, etc.) */
  category: string;
  /** Function signature */
  signature: string;
  /** Description */
  description: string;
  /** Examples */
  examples: string[];
  /** Related functions */
  related: string[];
  /** Entry type (function, guide, tutorial) */
  type: 'function' | 'guide' | 'tutorial';
}

/**
 * Documentation database
 * In production, this could be loaded from external files
 */
const DOCUMENTATION_DATABASE: DocumentationEntry[] = [
  // Buffer operations
  {
    name: 'buffer-save',
    category: 'buffer',
    signature: '(buffer-save &optional filename)',
    description: 'Save the current buffer to a file. If filename is provided, save to that file. Otherwise, use the buffer\'s current filename.',
    examples: [
      '(buffer-save) ; Save to current file',
      '(buffer-save "newfile.txt") ; Save to new file'
    ],
    related: ['buffer-save-as', 'buffer-write', 'buffer-create'],
    type: 'function'
  },
  {
    name: 'buffer-save-as',
    category: 'buffer',
    signature: '(buffer-save-as filename)',
    description: 'Save the current buffer to a new filename and update the buffer\'s filename.',
    examples: [
      '(buffer-save-as "output.txt")'
    ],
    related: ['buffer-save', 'buffer-write'],
    type: 'function'
  },
  {
    name: 'buffer-create',
    category: 'buffer',
    signature: '(buffer-create &optional filename)',
    description: 'Create a new buffer. Optionally associate it with a filename.',
    examples: [
      '(buffer-create)',
      '(buffer-create "notes.txt")'
    ],
    related: ['buffer-switch', 'buffer-list', 'buffer-kill'],
    type: 'function'
  },
  {
    name: 'buffer-switch',
    category: 'buffer',
    signature: '(buffer-switch buffer-name-or-index)',
    description: 'Switch to a different buffer. Can be specified by name or index.',
    examples: [
      '(buffer-switch "main.ts")',
      '(buffer-switch 0) ; Switch to first buffer'
    ],
    related: ['buffer-create', 'buffer-list', 'buffer-kill'],
    type: 'function'
  },
  {
    name: 'buffer-list',
    category: 'buffer',
    signature: '(buffer-list)',
    description: 'Return a list of all open buffers.',
    examples: [
      '(buffer-list) ; => ((buffer1) (buffer2) (buffer3))'
    ],
    related: ['buffer-create', 'buffer-switch', 'buffer-kill'],
    type: 'function'
  },
  {
    name: 'buffer-kill',
    category: 'buffer',
    signature: '(buffer-kill &optional buffer-name)',
    description: 'Close a buffer. If no buffer name is provided, kill the current buffer.',
    examples: [
      '(buffer-kill "temp.txt")',
      '(buffer-kill) ; Kill current buffer'
    ],
    related: ['buffer-create', 'buffer-switch', 'buffer-list'],
    type: 'function'
  },
  {
    name: 'buffer-text',
    category: 'buffer',
    signature: '(buffer-text)',
    description: 'Return the full text content of the current buffer.',
    examples: [
      '(buffer-text) ; => "Hello, world!"'
    ],
    related: ['buffer-insert', 'buffer-delete', 'buffer-save'],
    type: 'function'
  },
  {
    name: 'buffer-insert',
    category: 'buffer',
    signature: '(buffer-insert text)',
    description: 'Insert text at the current cursor position in the buffer.',
    examples: [
      '(buffer-insert "Hello")'
    ],
    related: ['buffer-delete', 'buffer-text', 'cursor-move'],
    type: 'function'
  },
  {
    name: 'buffer-delete',
    category: 'buffer',
    signature: '(buffer-delete &optional count)',
    description: 'Delete characters at the current cursor position. If count is provided, delete that many characters.',
    examples: [
      '(buffer-delete) ; Delete one character',
      '(buffer-delete 5) ; Delete five characters'
    ],
    related: ['buffer-insert', 'buffer-text', 'cursor-move'],
    type: 'function'
  },

  // Cursor operations
  {
    name: 'cursor-move',
    category: 'cursor',
    signature: '(cursor-move line column)',
    description: 'Move the cursor to the specified line and column. Both are 0-indexed.',
    examples: [
      '(cursor-move 0 0) ; Move to beginning',
      '(cursor-move 10 5) ; Move to line 10, column 5'
    ],
    related: ['cursor-line', 'cursor-column', 'cursor-position'],
    type: 'function'
  },
  {
    name: 'cursor-line',
    category: 'cursor',
    signature: '(cursor-line)',
    description: 'Return the current cursor line (0-indexed).',
    examples: [
      '(cursor-line) ; => 0'
    ],
    related: ['cursor-column', 'cursor-move', 'cursor-position'],
    type: 'function'
  },
  {
    name: 'cursor-column',
    category: 'cursor',
    signature: '(cursor-column)',
    description: 'Return the current cursor column (0-indexed).',
    examples: [
      '(cursor-column) ; => 5'
    ],
    related: ['cursor-line', 'cursor-move', 'cursor-position'],
    type: 'function'
  },
  {
    name: 'cursor-position',
    category: 'cursor',
    signature: '(cursor-position)',
    description: 'Return the current cursor position as a list (line column).',
    examples: [
      '(cursor-position) ; => (0 5)'
    ],
    related: ['cursor-line', 'cursor-column', 'cursor-move'],
    type: 'function'
  },

  // Editor operations
  {
    name: 'editor-quit',
    category: 'editor',
    signature: '(editor-quit)',
    description: 'Quit the editor. If there are unsaved changes, prompts for confirmation.',
    examples: [
      '(editor-quit)'
    ],
    related: ['editor-mode', 'status-message'],
    type: 'function'
  },
  {
    name: 'editor-mode',
    category: 'editor',
    signature: '(editor-mode &optional new-mode)',
    description: 'Get or set the current editor mode. Modes: normal, insert, visual, command, mx.',
    examples: [
      '(editor-mode) ; => "normal"',
      '(editor-mode "insert") ; Switch to insert mode'
    ],
    related: ['editor-quit', 'key-bind', 'key-bindings'],
    type: 'function'
  },
  {
    name: 'status-message',
    category: 'editor',
    signature: '(status-message text)',
    description: 'Display a message in the editor\'s status line.',
    examples: [
      '(status-message "File saved successfully")'
    ],
    related: ['editor-mode', 'editor-quit'],
    type: 'function'
  },

  // Keymap operations
  {
    name: 'key-bind',
    category: 'keymap',
    signature: '(key-bind key command &optional mode)',
    description: 'Bind a key sequence to a command. Optionally specify the mode (normal, insert, visual, command, mx).',
    examples: [
      '(key-bind "C-c C-c" "(save-file)")',
      '(key-bind "k" "kill-line" "normal")'
    ],
    related: ['key-unbind', 'key-bindings', 'key-binding'],
    type: 'function'
  },
  {
    name: 'key-unbind',
    category: 'keymap',
    signature: '(key-unbind key &optional mode)',
    description: 'Remove a key binding. Optionally specify the mode.',
    examples: [
      '(key-unbind "C-c C-c")',
      '(key-unbind "k" "normal")'
    ],
    related: ['key-bind', 'key-bindings', 'key-binding'],
    type: 'function'
  },
  {
    name: 'key-bindings',
    category: 'keymap',
    signature: '(key-bindings)',
    description: 'Return a list of all active key bindings.',
    examples: [
      '(key-bindings) ; => (("C-x C-f" "find-file") ("C-x C-s" "save-file"))'
    ],
    related: ['key-bind', 'key-unbind', 'key-binding'],
    type: 'function'
  },
  {
    name: 'key-binding',
    category: 'keymap',
    signature: '(key-binding key &optional mode)',
    description: 'Get the command bound to a key sequence. Returns nil if unbound.',
    examples: [
      '(key-binding "C-x C-f") ; => ("find-file" "source" "all")',
      '(key-binding "xyz") ; => nil'
    ],
    related: ['key-bind', 'key-unbind', 'key-bindings'],
    type: 'function'
  },
  {
    name: 'key-handler-name',
    category: 'keymap',
    signature: '(key-handler-name key)',
    description: 'Give the one name of the key handler for KEY, as a help page spells it; nil when no press of one key gives KEY a name.',
    examples: [
      '(key-handler-name "RET") ; => "Enter"',
      '(key-handler-name "gt") ; => nil'
    ],
    related: ['key-press-name-p', 'key-bindings', 'key-binding'],
    type: 'function'
  },
  {
    name: 'key-press-name-p',
    category: 'keymap',
    signature: '(key-press-name-p name)',
    description: 'Answer t when a press of ONE key can be named NAME by the key handler; nil otherwise.',
    examples: [
      '(key-press-name-p "Enter") ; => t',
      '(key-press-name-p "RET") ; => nil'
    ],
    related: ['key-handler-name', 'key-bindings', 'key-binding'],
    type: 'function'
  },

  // Guides
  {
    name: 'key-bindings-guide',
    category: 'guide',
    signature: 'N/A',
    description: 'A comprehensive guide to understanding and using key bindings in tmax. Covers key binding syntax, mode-specific bindings, key sequences, and best practices for customizing your workflow.',
    examples: [
      'Read the full guide in the editor\'s documentation',
      'See related functions: key-bind, key-unbind, key-bindings'
    ],
    related: ['key-bind', 'key-unbind', 'key-bindings', 'key-binding'],
    type: 'guide'
  },
  {
    name: 'buffer-management-tutorial',
    category: 'tutorial',
    signature: 'N/A',
    description: 'Step-by-step tutorial for managing multiple buffers in tmax. Learn how to create, switch between, and kill buffers efficiently.',
    examples: [
      'Start with: (buffer-create "notes.txt")',
      'Then: (buffer-switch "notes.txt")',
      'Finally: (buffer-kill)'
    ],
    related: ['buffer-create', 'buffer-switch', 'buffer-list', 'buffer-kill'],
    type: 'tutorial'
  },

  // Browse-URL (SPEC-056)
  {
    name: 'browse-url',
    category: 'browse',
    signature: '(browse-url url) → hashmap',
    description: 'Open URL in the system browser using injection-safe argv dispatch. Honors $BROWSER (colon-separated, URL templated as %s); falls back to `open` on macOS and `xdg-open` elsewhere. Supports http/https/mailto and restricted file: URLs (must be under docs/rfcs/ or docs/specs/). Returns a structured hashmap with ok/error/details.',
    examples: [
      '(browse-url "https://example.com")',
      '(browse-url "RFC-001") ;; resolver expands to file:// URL',
      ';; success: (hashmap "ok" t "url" "..." "command" "open" "argv" [...] "pid" 1234)',
      ';; failure: (hashmap "ok" nil "error" "unsupported-scheme" "details" (hashmap "scheme" "ftp" "supported" (list "http" "https" "mailto" "file")))'
    ],
    related: ['browse-url-at-point', 'browse-detect-at-point', 'browse-resolve', 'define-url-resolver', 'ts-open-external'],
    type: 'function'
  },
  {
    // Known limitation, for the one who maintains the module (RFC-054, R4): same-line detection only in MVP.
    name: 'browse-url-at-point',
    category: 'browse',
    signature: '(browse-url-at-point) → hashmap',
    description: 'Detect the URL at the cursor and open it via browse-url. Recognizes bare URLs (https?://...), markdown inline links [text](url), angle-bracket URLs <url>, RFC-NNN/SPEC-NNN docs references, and #NNN GitHub issues.',
    examples: [
      'Place cursor on a URL, press gX',
      ';; returns whatever browse-url returns (success or structured error)',
      ';; when no URL is found: (hashmap "ok" nil "error" "no-url-at-point" "details" (hashmap "buffer" name "cursor" (list line col)))'
    ],
    related: ['browse-url', 'browse-detect-at-point', 'browse-resolve'],
    type: 'function'
  },
  {
    name: 'browse-detect-at-point',
    category: 'browse',
    signature: '(browse-detect-at-point) → hashmap',
    description: 'Detect the URL at the cursor without opening it. Returns a hashmap with ok, kind (bare|markdown|angle|docs|issue), text, url, and range (list line-start line-end). On failure returns the standard no-url-at-point error shape.',
    examples: [
      '(browse-detect-at-point) ;; => (hashmap "ok" t "kind" "markdown" "text" "[a](https://a.com)" "url" "https://a.com" "range" (list 10 0 10 22))',
      '(browse-detect-at-point) ;; => (hashmap "ok" nil "error" "no-url-at-point" "details" ...)'
    ],
    related: ['browse-url-at-point', 'browse-url', 'browse-resolve', 'define-url-resolver'],
    type: 'function'
  },
  {
    name: 'browse-resolve',
    category: 'browse',
    signature: '(browse-resolve reference) → url | hashmap',
    description: 'Expand a contextual reference into a URL. Handles RFC-NNN/SPEC-NNN (resolved to safe file:// URLs under docs/rfcs or docs/specs) and #NNN (resolved to GitHub issue URLs when a GitHub remote is configured). Returns a URL string on success or a structured error hashmap.',
    examples: [
      '(browse-resolve "RFC-001") ;; => "file:///.../docs/rfcs/RFC-001-trt-framework.md"',
      '(browse-resolve "#42") ;; => "https://github.com/owner/repo/issues/42"',
      '(browse-resolve "RFC-999") ;; => (hashmap "ok" nil "error" "docs-reference-not-found" ...)'
    ],
    related: ['browse-url', 'browse-detect-at-point', 'define-url-resolver', 'browse-doc-reference', 'browse-git-github-remote'],
    type: 'function'
  },
  {
    name: 'define-url-resolver',
    category: 'browse',
    signature: '(define-url-resolver mode fn) → fn',
    description: 'Register a resolver FN for MODE. FN is called as (fn text buffer range) and should return a URL string, a result hashmap, or nil. Built-in resolvers handle RFC/SPEC docs references and GitHub issues under the "fundamental" mode slot; user resolvers can layer additional contextual expansions per major mode.',
    examples: [
      '(define-url-resolver "org-mode" \'my-org--jira-resolver)',
      '(defun my-org--jira-resolver (text buffer range) (if (string-match "^JIRA-" text) (format "https://jira.example.com/browse/%s" text) nil))'
    ],
    related: ['browse-resolve', 'browse-url', 'browse-detect-at-point'],
    type: 'function'
  },
  // ── SPEC-071 / SPEC-084: buffer lifecycle ─────────────────────────────
  {
    name: 'buffer-rename',
    category: 'buffer',
    signature: '(buffer-rename new-name)',
    description: "Rename the current buffer to NEW-NAME (display name only; the buffer's filename is NOT changed). Rejects empty names and names already in use by a different buffer.",
    examples: ['(buffer-rename "notes")'],
    related: ['buffer-kill', 'buffer-bury', 'buffer-switch'],
    type: 'function'
  },
  {
    name: 'buffer-bury',
    category: 'buffer',
    signature: '(buffer-bury &optional buffer-name)',
    description: 'Demote the named buffer (default: current) in recency so it sinks in buffer-list / switch-buffer / next-buffer ordering. Returns the buried name.',
    examples: ['(buffer-bury)', '(buffer-bury "scratch")'],
    related: ['buffer-kill', 'buffer-rename', 'buffer-switch'],
    type: 'function'
  },
  {
    name: 'buffer-id',
    category: 'buffer',
    signature: '(buffer-id)',
    description: 'Return the identity of the current buffer: a number that lives as long as that buffer does. It follows the buffer through edits and switches and a rename, and it is not given to a buffer created later under the same name.',
    examples: ['(buffer-id)'],
    related: ['buffer-id-name', 'buffer-current', 'buffer-rename', 'buffer-kill'],
    type: 'function'
  },
  {
    name: 'buffer-id-name',
    category: 'buffer',
    signature: '(buffer-id-name id)',
    description: 'Return the name the buffer with the identity ID has now (it may have been renamed), or nil when that buffer was killed.',
    examples: ['(buffer-id-name (buffer-id))'],
    related: ['buffer-id', 'buffer-current', 'buffer-list'],
    type: 'function'
  },
  // ── SPEC-074: comment commands ────────────────────────────────────────
  {
    name: 'comment-dwim',
    category: 'editing',
    signature: '(comment-dwim)',
    description: 'Toggle the comment prefix on the current line, or comment/uncomment the active visual region. With a region: comments every selected line, or un-comments them when all are already commented.',
    examples: ['(comment-dwim)'],
    related: ['comment-region', 'uncomment-region'],
    type: 'function'
  },
  {
    name: 'comment-region',
    category: 'editing',
    signature: '(comment-region from to)',
    description: 'Prepend the active major-mode comment prefix to every line in the inclusive [FROM, TO] line range. Idempotent (skips lines already carrying the prefix).',
    examples: ['(comment-region 0 4)'],
    related: ['uncomment-region', 'comment-dwim'],
    type: 'function'
  },
  {
    name: 'uncomment-region',
    category: 'editing',
    signature: '(uncomment-region from to)',
    description: 'Strip the active major-mode comment prefix (and one trailing space) from every line in the inclusive [FROM, TO] line range. Non-commented lines are left untouched.',
    examples: ['(uncomment-region 0 4)'],
    related: ['comment-region', 'comment-dwim'],
    type: 'function'
  },
  // ── SPEC-075 / SPEC-076: eval commands ────────────────────────────────
  {
    name: 'eval-expression',
    category: 'eval',
    signature: '(eval-expression)',
    description: 'Read a T-Lisp form from the minibuffer (prompt "Eval: ") and evaluate it in the live interpreter, echoing the result or error to *Messages* and the status line.',
    examples: ['(eval-expression)'],
    related: ['eval-last-sexp', 'eval-buffer', 'editor-eval-tlisp'],
    type: 'function'
  },
  {
    name: 'eval-last-sexp',
    category: 'eval',
    signature: '(eval-last-sexp)',
    description: 'Evaluate the balanced T-Lisp sexp immediately before point (current-line backward paren scan) and echo the result. Reports "No sexp before point" when none.',
    examples: ['(eval-last-sexp)'],
    related: ['eval-expression', 'eval-buffer'],
    type: 'function'
  },
  {
    name: 'eval-buffer',
    category: 'eval',
    signature: '(eval-buffer)',
    description: 'Evaluate the entire current buffer as a T-Lisp program; side effects become live. Logs a summary line naming the buffer.',
    examples: ['(eval-buffer)'],
    related: ['eval-expression', 'eval-last-sexp'],
    type: 'function'
  },
  // ── Code as data (SPEC-435): three primitives of TypeScript ──────────
  // Each carries its docstring on its function value; the description here is that same string.
  {
    name: 'eval',
    category: 'eval',
    signature: '(eval form)',
    description: EVAL_DOCSTRING,
    examples: ['(eval (read-from-string "(+ 1 2)"))'],
    related: ['read-from-string', 'macroexpand-1', 'macroexpand', 'editor-eval-tlisp'],
    type: 'function'
  },
  {
    name: 'read-from-string',
    category: 'eval',
    signature: '(read-from-string string)',
    description: READ_FROM_STRING_DOCSTRING,
    examples: ['(read-from-string "(+ 1 2)")', '(eval (read-from-string "(+ 1 2)"))'],
    related: ['eval', 'json-read-from-string'],
    type: 'function'
  },
  {
    name: 'expand-macro-call',
    category: 'eval',
    signature: '(expand-macro-call form)',
    description: EXPAND_MACRO_CALL_DOCSTRING,
    examples: ["(defmacro twice (x) `(progn ,x ,x))", "(expand-macro-call '(twice 1))  ; gives ((progn 1 1))"],
    related: ['macroexpand-1', 'macroexpand'],
    type: 'function'
  },
  // ── Symbols (SPEC-436): five primitives of TypeScript ────────────────
  // Each carries its docstring on its function value; the description here is that same string.
  {
    name: 'intern',
    category: 'eval',
    signature: '(intern string)',
    description: INTERN_DOCSTRING,
    examples: ['(eq (intern "x") \'x)  ; gives t', '(eq (intern "x") (intern "x"))  ; gives t'],
    related: ['gensym', 'boundp', 'symbol-value', 'symbol-function', 'symbol-name'],
    type: 'function'
  },
  {
    name: 'boundp',
    category: 'eval',
    signature: '(boundp symbol)',
    description: BOUNDP_DOCSTRING,
    examples: ['(boundp \'car)  ; gives t', '(boundp \'zz-no-such-name)  ; gives nil'],
    related: ['fboundp', 'symbol-value', 'intern', 'gensym'],
    type: 'function'
  },
  {
    name: 'fboundp',
    category: 'eval',
    signature: '(fboundp symbol)',
    description: FBOUNDP_DOCSTRING,
    examples: ['(fboundp \'car)  ; gives t', '(fboundp \'if)  ; gives nil'],
    related: ['boundp', 'symbol-function', 'intern', 'gensym'],
    type: 'function'
  },
  {
    name: 'symbol-value',
    category: 'eval',
    signature: '(symbol-value symbol)',
    description: SYMBOL_VALUE_DOCSTRING,
    examples: ['(symbol-value \'zz-no-such-name)  ; is an error', '(if (boundp \'zz-no-such-name) (symbol-value \'zz-no-such-name) nil)  ; gives nil'],
    related: ['boundp', 'symbol-function', 'intern', 'gensym'],
    type: 'function'
  },
  {
    name: 'symbol-function',
    category: 'eval',
    signature: '(symbol-function symbol)',
    description: SYMBOL_FUNCTION_DOCSTRING,
    examples: ['(funcall (symbol-function \'car) (list 1 2))  ; gives 1', '(if (fboundp \'zz-no-such-name) (symbol-function \'zz-no-such-name) nil)  ; gives nil'],
    related: ['fboundp', 'symbol-value', 'intern', 'gensym'],
    type: 'function'
  },
  // ── SPEC-080: transpose + word case ───────────────────────────────────
  {
    name: 'transpose-chars',
    category: 'editing',
    signature: '(transpose-chars)',
    description: 'Transpose the character at point with the one before it, advancing point. At column 0 (not first line) transposes the last char of the previous line with the first char of the current line (Emacs C-t).',
    examples: ['(transpose-chars)'],
    related: ['upcase-word', 'downcase-word', 'capitalize-word'],
    type: 'function'
  },
  {
    name: 'upcase-word',
    category: 'editing',
    signature: '(upcase-word)',
    description: 'Uppercase the word at point (or the next word forward when point is not on a word char). Point lands after the transformed word.',
    examples: ['(upcase-word)'],
    related: ['downcase-word', 'capitalize-word', 'transpose-chars'],
    type: 'function'
  },
  {
    name: 'downcase-word',
    category: 'editing',
    signature: '(downcase-word)',
    description: 'Lowercase the word at point (or the next word forward when point is not on a word char). Point lands after the transformed word.',
    examples: ['(downcase-word)'],
    related: ['upcase-word', 'capitalize-word', 'transpose-chars'],
    type: 'function'
  },
  {
    name: 'capitalize-word',
    category: 'editing',
    signature: '(capitalize-word)',
    description: 'Capitalize the word at point: uppercase the first letter, lowercase the rest (Emacs M-c). Point lands after the transformed word.',
    examples: ['(capitalize-word)'],
    related: ['upcase-word', 'downcase-word', 'transpose-chars'],
    type: 'function'
  },
  // ── SPEC-082: occur ───────────────────────────────────────────────────
  {
    name: 'occur',
    category: 'search',
    signature: '(occur pattern)',
    description: 'Build a navigable *Occur* buffer listing every line matching PATTERN (literal substring), with line numbers. Press Enter on a match line to jump back to the source buffer.',
    examples: ['(occur "TODO")'],
    related: ['occur-jump', 'occur-prompt', 'search-find-all-matches'],
    type: 'function'
  },
  {
    name: 'occur-jump',
    category: 'search',
    signature: '(occur-jump)',
    description: 'From a line in the *Occur* buffer, switch to the source buffer and jump to the matching line number. No-op outside *Occur*.',
    examples: ['(occur-jump)'],
    related: ['occur', 'occur-prompt'],
    type: 'function'
  },
  {
    name: 'occur-prompt',
    category: 'search',
    signature: '(occur-prompt)',
    description: 'Prompt for a search pattern via the minibuffer and build the *Occur* listing.',
    examples: ['(occur-prompt)'],
    related: ['occur', 'occur-jump'],
    type: 'function'
  },
  // ── SPEC-083: describe commands ───────────────────────────────────────
  {
    name: 'describe-function',
    category: 'help',
    signature: '(describe-function name)',
    description: 'Show the signature, docstring, and source of the named T-Lisp function in *Help*. Appends a formatted Documentation block when the documentation DB has a static entry.',
    examples: ['(describe-function "buffer-save")'],
    related: ['describe-mode', 'describe-variable', 'describe-key'],
    type: 'function'
  },
  {
    name: 'describe-mode',
    category: 'help',
    signature: '(describe-mode &optional mode)',
    description: 'Show the current buffer major mode, editor minor mode, and active key bindings (with per-key docstrings) in *Help*.',
    examples: ['(describe-mode)'],
    related: ['describe-function', 'describe-variable', 'describe-key'],
    type: 'function'
  },
  {
    name: 'describe-variable',
    category: 'help',
    signature: '(describe-variable name)',
    description: 'Show the value and documentation of the named T-Lisp variable in *Help*. Reports "NAME is not defined" for unbound names.',
    examples: ['(describe-variable "kill-ring-max")'],
    related: ['describe-function', 'describe-mode', 'describe-key'],
    type: 'function'
  },
  {
    name: 'describe-key',
    category: 'help',
    signature: '(describe-key key &optional mode)',
    description: 'Show the command, mode, and docstring bound to KEY in *Help*.',
    examples: ['(describe-key "j")'],
    related: ['describe-function', 'describe-mode', 'describe-variable'],
    type: 'function'
  },
  // ── SPEC-084: balance-windows ─────────────────────────────────────────
  {
    name: 'balance-windows',
    category: 'window',
    signature: '(balance-windows)',
    description: 'Equalize window heights (horizontal splits) or widths (vertical splits) across the window list. No-op when only one window exists.',
    examples: ['(balance-windows)'],
    related: ['split-window', 'window-resize-height', 'window-resize-width'],
    type: 'function'
  },

  // RFC-052, 6.6 (#429): the eleven commands of TypeScript that had no docstring. A primitive cannot
  // carry one, so this table speaks for it: in the list of M-x and on the page of its name. Each
  // sentence is proved by a row of test/unit/command-docstrings-429.test.ts.
  {
    name: 'line-first-non-blank',
    category: 'cursor',
    signature: '(line-first-non-blank)',
    description: 'Move the cursor to the first non-blank character of the current line. Takes no argument.',
    examples: [
      '(line-first-non-blank)'
    ],
    related: ['line-last-column', 'line-first-column'],
    type: 'function'
  },
  {
    name: 'line-last-column',
    category: 'cursor',
    signature: '(line-last-column)',
    description: 'Move the cursor to the last non-blank character of the current line; to column 0 on a line that has none. Takes no argument.',
    examples: [
      '(line-last-column)'
    ],
    related: ['line-first-non-blank', 'line-first-column'],
    type: 'function'
  },
  {
    name: 'undo',
    category: 'editing',
    signature: '(undo)',
    description: 'Undo the last edit of the current buffer: put the buffer back as it was before that edit and the cursor where it was before it, and say what was undone. Each call steps one edit further back; when there is nothing to undo the status line says "Already at oldest change". The history is one a buffer: an edit of another buffer is never undone here. What is typed in one visit of the insert mode is one edit, and a change that enters the insert mode (cw, S, o) is one edit with what is typed after it. Takes no argument.',
    examples: [
      '(undo)'
    ],
    related: ['redo', 'undo-history-count'],
    type: 'function'
  },
  {
    name: 'redo',
    category: 'editing',
    signature: '(redo)',
    description: 'Redo the edit of the current buffer that was undone last: put the buffer back as it was after that edit and the cursor where it was after it, and say what was redone. Each call steps one edit further; when there is nothing to redo the status line says "Already at newest change". Takes no argument.',
    examples: [
      '(redo)'
    ],
    related: ['undo', 'undo-history-count'],
    type: 'function'
  },
  {
    name: 'search-next',
    category: 'search',
    signature: '(search-next)',
    description: 'Repeat the last search with the same pattern, forwards when the last search was forward and backwards when it was backward. An error when there was no search yet. Takes no argument.',
    examples: [
      '(search-next)'
    ],
    related: ['search-previous', 'search-forward', 'search-backward'],
    type: 'function'
  },
  {
    name: 'search-previous',
    category: 'search',
    signature: '(search-previous)',
    description: 'Repeat the last search with the same pattern, backwards when the last search was forward and forwards when it was backward. An error when there was no search yet. Takes no argument.',
    examples: [
      '(search-previous)'
    ],
    related: ['search-next', 'search-forward', 'search-backward'],
    type: 'function'
  },
  {
    name: 'word-under-cursor-next',
    category: 'search',
    signature: '(word-under-cursor-next)',
    description: 'Search forward, as plain text, for the word under the cursor: the first occurrence after the cursor, wrapping at the end of the buffer. The word becomes the pattern of search-next and search-previous. An error when the cursor is not on a word. Takes no argument.',
    examples: [
      '(word-under-cursor-next)'
    ],
    related: ['word-under-cursor-previous', 'search-next'],
    type: 'function'
  },
  {
    name: 'word-under-cursor-previous',
    category: 'search',
    signature: '(word-under-cursor-previous)',
    description: 'Search backward, as plain text, for the word under the cursor: the nearest occurrence before it (on the line of the cursor, an occurrence that begins in the column just left of the cursor is passed over), wrapping at the start of the buffer. The word becomes the pattern of search-next and search-previous. An error when the cursor is not on a word. Takes no argument.',
    examples: [
      '(word-under-cursor-previous)'
    ],
    related: ['word-under-cursor-next', 'search-previous'],
    type: 'function'
  },
  // #431: a predicate of the search (not a command, so not in the list of M-x); its page shows this line.
  {
    name: 'search-incremental-active-p',
    category: 'search',
    signature: '(search-incremental-active-p)',
    description: 'Answer t while an incremental search is in progress, from search-incremental-start until search-incremental-finish or search-incremental-cancel, and nil before and after. Takes no argument.',
    examples: [
      '(search-incremental-active-p)'
    ],
    related: ['search-incremental-start', 'search-incremental-finish', 'search-incremental-cancel'],
    type: 'function'
  },
  {
    name: 'tab-next',
    category: 'editor',
    signature: '(tab-next)',
    description: 'Switch to the tab after the current one; after the last tab, the first. Does nothing when the editor has no tab.',
    examples: [
      '(tab-next)'
    ],
    related: ['tab-prev', 'tab-switch'],
    type: 'function'
  },
  // ── #839: a command of TypeScript that declares itself where it is written; as for the eleven above, the
  // table speaks for it (docstringOf), in the list of M-x and on the page of a function.
  {
    name: 'delete-other-windows',
    category: 'editor',
    signature: '(delete-other-windows)',
    description: 'Close every window but the focused one: the focused window takes the whole frame again. Does nothing when the editor has one window. Takes no argument.',
    examples: [
      '(delete-other-windows)'
    ],
    related: ['split-window-below', 'window-close'],
    type: 'function'
  },
  {
    name: 'tab-prev',
    category: 'editor',
    signature: '(tab-prev)',
    description: 'Switch to the tab before the current one; before the first tab, the last. Does nothing when the editor has no tab.',
    examples: [
      '(tab-prev)'
    ],
    related: ['tab-next', 'tab-switch'],
    type: 'function'
  },
  {
    name: 'yank-pop',
    category: 'editing',
    signature: '(yank-pop)',
    description: 'Replace the text pasted last with the next entry of the kill ring; each call takes the next entry, around the ring. Refuses a read-only buffer. Takes no argument.',
    examples: [
      '(yank-pop)'
    ],
    related: ['paste-after', 'paste-before', 'kill-ring-yank'],
    type: 'function'
  },
  // ── #393: the REPL buffer — five primitives of TypeScript ─────────────
  // Made by the factories of the primitives, they carry no docstring of their own: the table speaks for
  // them (docstringOf), in the list of M-x and on the page of a function.
  {
    name: 'buffer-fixed-lines',
    category: 'buffer',
    signature: '(buffer-fixed-lines &optional name)',
    description: 'Give the number of lines at the top of the buffer NAME, of the buffer that is current without it, that are fixed: they keep their text and the line breaks between them, whatever asks for a change. 0 for every buffer but those a mode fixes.',
    examples: [
      '(buffer-fixed-lines) ; => 0',
      '(buffer-fixed-lines "*tlisp-repl*") ; => 2, after one form was submitted in the REPL'
    ],
    related: ['buffer-set-fixed-lines', 'tlisp-repl', 'buffer-set-read-only'],
    type: 'function'
  },
  {
    name: 'buffer-set-fixed-lines',
    category: 'buffer',
    signature: '(buffer-set-fixed-lines count &optional name columns)',
    description: 'Fix the first COUNT lines of the buffer NAME, of the buffer that is current without it: they keep their text and the line breaks between them, and a change that would alter either is refused. With COLUMNS, the first COLUMNS characters of the next line are fixed too, with the line break before them. COUNT is a whole number from 0 to the number of lines of the buffer, and COLUMNS fits on the first line that is free. Answers COUNT.',
    examples: [
      '(buffer-set-fixed-lines 2) ; => 2',
      '(buffer-set-fixed-lines 2 "*tlisp-repl*" 7) ; => 2, the REPL after one form: its prompt has 7 characters'
    ],
    related: ['buffer-fixed-lines', 'tlisp-repl', 'buffer-set-read-only'],
    type: 'function'
  },
  {
    name: 'tlisp-form-complete-p',
    category: 'eval',
    signature: '(tlisp-form-complete-p source)',
    description: 'Answer t when SOURCE is ready to be evaluated: the reader finds at least one whole form in it and nothing left open after it, or a form that is whole and wrong (a closing parenthesis alone), whose error the evaluator reports. Answer nil when the text ends before a form is whole: a list, a string or a block comment not closed, a quote, a comment alone (no form before or after it), a blank text.',
    examples: [
      '(tlisp-form-complete-p "(+ 1 2)") ; => t',
      '(tlisp-form-complete-p "(+ 1") ; => nil',
      '(tlisp-form-complete-p "; nothing to evaluate") ; => nil'
    ],
    related: ['buffer-top-level-form-at-point', 'editor-eval-tlisp', 'tlisp-repl'],
    type: 'function'
  },
  {
    name: 'buffer-top-level-form-at-point',
    category: 'eval',
    signature: '(buffer-top-level-form-at-point)',
    description: 'Read the whole buffer and give the first top-level form that ends after the cursor: the one the cursor is in, else the next one. The hashmap holds its text (text), the line and the column where it begins (start-line, start-column) and where it ends (end-line, end-column), and source: the text preceded by as many line breaks and spaces as keep it at its place in the buffer. When the buffer does not read, or no form ends after the cursor, ok is nil and error says why.',
    examples: [
      '(hashmap-get (buffer-top-level-form-at-point) "text")',
      '(tlisp-repl-eval-at-point)'
    ],
    related: ['tlisp-form-complete-p', 'editor-eval-tlisp', 'tlisp-repl-eval-at-point'],
    type: 'function'
  },
  {
    name: 'undo-history-forget',
    category: 'editing',
    signature: '(undo-history-forget)',
    description: 'Forget the history of the undo of the buffer that is current: its edits, the edit begun in it and the visit of the insert mode open in it. The histories of the other buffers stay. A mode whose text must never be undone calls it where that text is written, as the REPL does after a form and its value are printed. Takes no argument.',
    examples: [
      '(undo-history-forget)'
    ],
    related: ['undo-history-clear', 'undo-history-count', 'undo', 'redo'],
    type: 'function'
  },
  // ── #406: a changed module loaded again — one primitive of TypeScript ──
  // Made by the factory of the primitives, it carries no docstring of its own: the table speaks for it.
  {
    name: 'module-reload',
    category: 'eval',
    signature: '(module-reload name [path])',
    description: 'Load a module that is in the registry again from a file, into the running editor. NAME given: that module, and the file must declare it; NAME nil: the module the file at PATH declares. PATH is the file to read. Without PATH, the file the module was loaded from when that is a file on the disk; else (a binary, an embedded module) the first file of the module that the loader finds there: the working folder, TLISP_PATH, the roots of packages and of the user. The new definitions take effect at once. A defvar keeps its value. A name the file no longer defines stays bound in the module and is no longer exported. When a form of the file fails, or the file does not read, or declares another module, ok is nil: error says what failed, diagnostic holds the file, the line and the column of a form that failed, and the module is as it was. A module never loaded is refused: require-module loads it the first time.',
    examples: [
      '(module-reload "editor/commands/shell")',
      '(hashmap-get (module-reload "editor/commands/shell" "/path/to/shell.tlisp") "path")',
      '(hashmap-get (module-reload nil (buffer-filename)) "ok")'
    ],
    related: ['reload-module', 'reload-module-of-file', 'require-module', 'module-loaded?'],
    type: 'function'
  }
];

/**
 * Get all documentation entries
 */
export function listDocumentation(): DocumentationEntry[] {
  return [...DOCUMENTATION_DATABASE];
}

/**
 * Search documentation by pattern (case-insensitive)
 * Searches in name, category, and description
 */
export function searchDocumentation(pattern: string): DocumentationEntry[] {
  const lowerPattern = pattern.toLowerCase();
  return DOCUMENTATION_DATABASE.filter(doc =>
    doc.name.toLowerCase().includes(lowerPattern) ||
    doc.category.toLowerCase().includes(lowerPattern) ||
    doc.description.toLowerCase().includes(lowerPattern) ||
    doc.related.some(r => r.toLowerCase().includes(lowerPattern))
  );
}

/**
 * Get documentation for a specific function
 */
export function getDocumentation(name: string): DocumentationEntry | null {
  return DOCUMENTATION_DATABASE.find(doc => doc.name === name) || null;
}

/**
 * The docstring of the function NAME: its own when it has one, else the description of its entry here,
 * undefined when it has neither. The precedence of the two readers that come here (RFC-052, 6.6): the
 * list of M-x (`callable-command-details`) and the page of a function (`describe-function-data`). A
 * builtin of TypeScript made by `defineBuiltin` carries no docstring: for those the table speaks. A
 * builtin made with `defineDocumentedBuiltin` carries one, as a `defun` does, and needs no entry;
 * the three of code as data (`eval`, `read-from-string`, `expand-macro-call`) have an entry none
 * the less, which keeps their signature, their examples and their related names and gives the same
 * string as their description. OWN is the `docstring` of the function value. The readers that read the
 * docstring of the function value alone do not come here (`apropos-command`,
 * `apropos-documentation-search`, `describe-function-info`, `get-command-documentation`,
 * `get-command-documentation-truncated`): SPEC-429, section 5, names them.
 */
export function docstringOf(name: string, own: string | undefined): string | undefined {
  return own && own.length > 0 ? own : getDocumentation(name)?.description;
}

/**
 * Get all unique categories
 */
export function getCategories(): string[] {
  const categories = new Set(DOCUMENTATION_DATABASE.map(doc => doc.category));
  return Array.from(categories).sort();
}

/**
 * Get documentation by category
 */
export function getByCategory(category: string): DocumentationEntry[] {
  return DOCUMENTATION_DATABASE.filter(doc =>
    doc.category.toLowerCase() === category.toLowerCase()
  );
}

/**
 * Format documentation as string
 */
export function formatDocumentation(doc: DocumentationEntry): string {
  const lines = [
    `Name: ${doc.name}`,
    `Category: ${doc.category}`,
    `Type: ${doc.type}`,
    `Signature: ${doc.signature}`,
    '',
    `Description:`,
    doc.description,
    ''
  ];

  if (doc.examples.length > 0) {
    lines.push('Examples:');
    doc.examples.forEach(ex => {
      lines.push(`  ${ex}`);
    });
    lines.push('');
  }

  if (doc.related.length > 0) {
    lines.push(`Related: ${doc.related.join(', ')}`);
  }

  return lines.join('\n');
}

/**
 * Create documentation operations for T-Lisp API
 */
export function createDocumentationOps(
  interpreter?: TLispInterpreter | null
): Map<string, TLispFunctionImpl> {
  const ops: Record<string, TLispFunctionImpl> = {
    /**
     * (documentation-list) -> List all documented functions
     */
    'documentation-list': (): Either<AppError, TLispValue> => {
      const docs = listDocumentation();

      const docLists = docs.map(doc => createList([
        createString(doc.name),
        createString(doc.category),
        createString(doc.signature)
      ]));

      return Either.right(createList(docLists));
    },

    /**
     * (documentation-search "pattern") -> Search documentation
     */
    'documentation-search': (args: TLispValue[]): Either<AppError, TLispValue> => {
      if (args.length !== 1) {
        return Either.right(createString(
          'Error: documentation-search requires exactly one argument (pattern)'
        ));
      }

      const pattern = args[0]!
      if (pattern.type !== 'string') {
        return Either.right(createString(
          'Error: documentation-search argument must be a string'
        ));
      }

      const docs = searchDocumentation(pattern.value as string);

      const docLists = docs.map(doc => createList([
        createString(doc.name),
        createString(doc.category),
        createString(doc.signature)
      ]));

      return Either.right(createList(docLists));
    },

    /**
     * (documentation-get "function-name") -> Get detailed documentation
     */
    'documentation-get': (args: TLispValue[]): Either<AppError, TLispValue> => {
      if (args.length !== 1) {
        return Either.right(createString(
          'Error: documentation-get requires exactly one argument (function-name)'
        ));
      }

      const name = args[0]!
      if (name.type !== 'string') {
        return Either.right(createString(
          'Error: documentation-get argument must be a string'
        ));
      }

      const doc = getDocumentation(name.value as string);
      if (!doc) {
        return Either.right(createString(
          `Error: Function '${name.value as string}' not found in documentation`
        ));
      }

      return Either.right(createString(formatDocumentation(doc)));
    },

    /**
     * (documentation-categories) -> List all categories
     */
    'documentation-categories': (): Either<AppError, TLispValue> => {
      const categories = getCategories();
      return Either.right(createList(categories.map(c => createString(c))));
    },

    /**
     * (documentation-by-category "category") -> List functions by category
     */
    'documentation-by-category': (args: TLispValue[]): Either<AppError, TLispValue> => {
      if (args.length !== 1) {
        return Either.right(createString(
          'Error: documentation-by-category requires exactly one argument (category)'
        ));
      }

      const category = args[0]!
      if (category.type !== 'string') {
        return Either.right(createString(
          'Error: documentation-by-category argument must be a string'
        ));
      }

      const docs = getByCategory(category.value as string);

      const docLists = docs.map(doc => createList([
        createString(doc.name),
        createString(doc.category),
        createString(doc.signature)
      ]));

      return Either.right(createList(docLists));
    }
  };

  return new Map(Object.entries(ops));
}
