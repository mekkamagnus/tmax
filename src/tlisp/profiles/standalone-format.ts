/**
 * @file standalone-format.ts
 * @description `format` for the standalone runtime: the directives of Common Lisp, written in
 *   T-Lisp over the primitive `prin1-to-string`.
 */

import type { AppError } from "../../error/types.ts";
import { Either } from "../../utils/task-either.ts";
import { loadEmbeddedTlisp } from "../library.ts";
import type { TLispInterpreterImpl } from "../interpreter.ts";
import { defineDocumentedBuiltin } from "../documented-builtin.ts";
import type { TLispValue } from "../types.ts";
import { createString, valueToString } from "../values.ts";

const evalError = (message: string, details?: Record<string, unknown>): AppError => ({
  type: "EvalError",
  variant: "RuntimeError",
  message,
  details,
});

/** The six characters the reader of a string unescapes (`readString` in `tokenizer.ts`), each with the text it is written with here. */
const ESCAPES: Record<string, string> = {
  "\\": "\\\\",
  '"': '\\"',
  "\n": "\\n",
  "\t": "\\t",
  "\r": "\\r",
  "\x1b": "\\e",
};

/** The text of a string with each of the six characters escaped, between quotes. */
const escapeString = (text: string): string => `"${text.replace(/[\\"\n\t\r\x1b]/g, (character) => ESCAPES[character]!)}"`;

/** The text of a value as `print` writes it, with the strings escaped; a list is written element by element. */
function prin1ToString(value: TLispValue): string {
  if (value.type === "string") return escapeString(value.value as string);
  if (value.type === "list") return `(${(value.value as TLispValue[]).map(prin1ToString).join(" ")})`;
  return valueToString(value);
}

/**
 * `format` for the standalone runtime: a text of T-Lisp WITHOUT `defmodule`, a string of
 * TypeScript so that the binary needs no asset. `registerStandaloneFormat` evaluates it in the
 * environment of the BUILTINS, by the standalone only: the editor has a `format` of its own
 * (it reads `%s` and `%d`), bound in that same environment, and this `defun` would replace it.
 */
export const STANDALONE_FORMAT_SOURCE = `
;; Five directives of the format of Common Lisp, for the standalone runtime.
;; Evaluated in the environment of the builtins when the standalone interpreter
;; is made (src/tlisp/profiles/standalone.ts): a script and a module both reach
;; its names. The editor never loads this text: its own format reads %s and %d.

(defun format--aesthetic (value)
  "Give the text that ~a writes for VALUE: a string without its quotes, a list
with each element written the same way, and any other value as print writes it."
  (if (listp value)
      (string-append "(" (string-join " " (mapcar 'format--aesthetic value)) ")")
      (if (stringp value)
          value
          (prin1-to-string value))))

(defun format--decimal (value)
  "Give the text that ~d writes for VALUE: a number that is an integer, without
a decimal point; any other value as ~a writes it."
  (if (and (numberp value) (= value (floor value)))
      (number-to-string value)
      (format--aesthetic value)))

(defun format (destination control-string &rest args)
  "Format ARGS by five directives of the format of Common Lisp. DESTINATION nil or the empty list gives the text as a string; DESTINATION t writes the text to the standard output and gives nil. CONTROL-STRING is written as it is, except after a tilde: ~a writes the next argument: a string without its quotes, a list element by element the same way, any other value as print writes it; ~s writes it as prin1-to-string does, a string between quotes with its escapes; ~d writes a number that is an integer without a decimal point, and any other argument as ~a does; ~% writes a newline; ~~ writes a tilde. The case of the letter is ignored. ~a, ~s and ~d take one argument each and the arguments left over are ignored. A missing argument, a tilde followed by any other character and a tilde at the end are errors; no parameter (the 5 of ~5d), no modifier (the @ of ~@d) and no other directive is built. The format of the editor reads %s, %d and %%: this one does not read a percent sign."
  (unless (stringp control-string) (error "format requires a control string"))
  (unless (or (null destination) (eq destination t)) (error "format: the destination is neither nil, the empty list nor t"))
  (let ((index 0)      ; the character of the control string that is read
        (argument 0)   ; the next argument of ARGS
        (text ""))
    ;; length counts the units of a string and string-char-at its characters: after the last
    ;; character of a string that has one outside the BMP, one character more is read, the empty
    ;; string, and nothing is written for it.
    (while (< index (length control-string))
      (let ((character (string-char-at control-string index)))
        (cond ((string= character "~")
               (progn
                 (setq index (+ index 1))
                 (let ((directive (string-downcase (string-char-at control-string index))))
                   (cond ((string= directive "") (error "format: the control string ends with ~"))
                         ((string= directive "%") (setq text (string-append text "\\n")))
                         ((string= directive "~") (setq text (string-append text "~")))
                         ((or (string= directive "a") (string= directive "s") (string= directive "d"))
                          (progn
                            (unless (< argument (length args))
                              (error (string-append "format: no argument for ~" directive)))
                            (let ((value (nth argument args)))
                              (setq argument (+ argument 1))
                              (setq text (string-append text (cond ((string= directive "a") (format--aesthetic value))
                                                                   ((string= directive "s") (prin1-to-string value))
                                                                   (t (format--decimal value))))))))
                         (t (error (string-append "format: unknown directive ~" directive)))))
                 (setq index (+ index 1))))
              (t
               (progn
                 (setq text (string-append text character))
                 (setq index (+ index 1)))))))
    (if (eq destination t)
        (progn (princ text) nil)
        text)))
`;

/**
 * Register `format` and its primitive in the standalone profile: the primitive `prin1-to-string`,
 * then the text above, both in the environment of the BUILTINS.
 * @param interpreter - The interpreter of the standalone profile
 */
export function registerStandaloneFormat(interpreter: TLispInterpreterImpl): void {
  defineDocumentedBuiltin(
    interpreter,
    "prin1-to-string",
    (args: TLispValue[]) => {
      if (args.length !== 1) return Either.left(evalError("prin1-to-string requires exactly 1 argument", { actual: args.length }));
      return Either.right(createString(prin1ToString(args[0]!)));
    },
    "Give the text that print writes for OBJECT as a string, with six characters of a string escaped, in the object and in each element of a list: a double quote, a newline, a tab, a return and the escape character are written after a backslash, and a backslash as two. Any other value is written as print writes it. The format of the standalone writes ~s with it. Available in the standalone runtime profile.",
  );
  loadEmbeddedTlisp(interpreter, "standalone-format", STANDALONE_FORMAT_SOURCE);
}
