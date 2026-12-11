/**
 * @file definition-form.ts
 * @description The whole form a definition was written in (RFC-052, 6.1).
 */

import { Either } from "../utils/task-either.ts";
import type { SourceRevision } from "./source-identity.ts";
import type { Token } from "./tokenizer.ts";
import { TLispTokenizer } from "./tokenizer.ts";

/** A defining form in a revision of a source. */
export interface DefinitionForm {
  /** The text of the form, from its opening parenthesis to its closing one. */
  readonly text: string;
  /** Where the form begins in the revision: the 0-based line and column of its opening parenthesis. */
  readonly line: number;
  readonly column: number;
}

const is = (token: Token | undefined, text: string): boolean => token?.text === text;
/** The tokens the parser reads as a list around the form that follows them: `'x` is `(quote x)`. */
const READERS = ["'", "`", ",", ",@"];
/** The heads of the lists the parser makes of them: `(quote x)` is what `'x` reads to. */
const QUOTE_HEADS = ["quote", "quasiquote", "unquote", "unquote-splicing"];
const opensQuote = (tokens: Token[], open: number): boolean => {
  const next = tokens[open + 1]?.text ?? "";
  return READERS.includes(next) || QUOTE_HEADS.includes(next);
};

/**
 * The innermost parenthesized form of REVISION around the token that begins at LINE, COLUMN
 * (0-based): the place a function value names as its definition is the token of its name.
 *
 * The form is found in the tokens of the revision, which the tokenizer reads as it read them when
 * the revision was evaluated: a parenthesis inside a string or a comment is not one. A name that is
 * quoted in the form that defines it (`(define-thing 'name …)`, `(define-thing (quote name) …)`)
 * belongs to the form around the quote: a quote is not a definition. The spans the
 * parser keeps on the forms of its cache end at their opening parenthesis, so they cannot give the
 * end of a form; the tokens can.
 *
 * @param revision - The revision of the source
 * @param line - The 0-based line of the token
 * @param column - The 0-based column of the token
 * @returns The form, or undefined when no token begins there, when it is outside every list, or
 *   when the list around it does not close
 */
export function definitionForm(revision: SourceRevision, line: number, column: number): DefinitionForm | undefined {
  const tokenized = new TLispTokenizer().tokenizeWithSpans(revision.text, revision.identity.module);
  if (Either.isLeft(tokenized)) return undefined;
  const tokens = tokenized.right;
  const at = tokens.findIndex((token) => token.span.start.line === line && token.span.start.column === column);
  if (at < 0) return undefined;

  // backwards to the opening parenthesis of the innermost list: each list closed on the way counts one
  let depth = 0;
  let open = -1;
  for (let j = at - 1; j >= 0; j--) {
    if (is(tokens[j], ")")) depth += 1;
    else if (is(tokens[j], "(")) {
      // a quote (`(quote name)`) is not the form that defines the name: the list around it is
      if (opensQuote(tokens, j)) continue;
      if (depth === 0) {
        open = j;
        break;
      }
      depth -= 1;
    }
  }
  if (open < 0) return undefined;

  // forwards from that parenthesis to the one that closes it
  depth = 0;
  let close = -1;
  for (let j = open; j < tokens.length; j++) {
    if (is(tokens[j], "(")) depth += 1;
    else if (is(tokens[j], ")")) {
      depth -= 1;
      if (depth === 0) {
        close = j;
        break;
      }
    }
  }
  if (close < 0) return undefined;

  const start = tokens[open]!.span.start;
  return { text: revision.text.slice(start.offset, tokens[close]!.span.end.offset), line: start.line, column: start.column };
}
