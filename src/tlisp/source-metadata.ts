/**
 * @file source-metadata.ts
 * @description WeakMap-based source span metadata for T-Lisp values
 */

import type { TLispValue } from "./types.ts";
import type { SourceSpan } from "./source.ts";

const sourceMetadata = new WeakMap<TLispValue, SourceSpan>();

export function setSourceSpan(value: TLispValue, span: SourceSpan): void {
  sourceMetadata.set(value, span);
}

export function getSourceSpan(value: TLispValue): SourceSpan | undefined {
  return sourceMetadata.get(value);
}

export function copySourceSpan(from: TLispValue, to: TLispValue): void {
  const span = sourceMetadata.get(from);
  if (span) sourceMetadata.set(to, span);
}

/**
 * The text of a string LITERAL as the tokenizer reads it: its escapes read ONCE (#448; RFC-054, 3.4).
 *
 * A string literal is unescaped twice, in the tokenizer (`readString`) and again in the parser
 * (`parseStringLiteral`), and the sources are written for it. A DOCSTRING is read once: the forms
 * that take one give it this text (`docstringLiteral` in evaluator/form-shapes.ts), so that a
 * backslash that is escaped in its source stays. The parser records the text of every string
 * literal it makes; no other value has one.
 */
const readOnce: WeakMap<TLispValue, string> = new WeakMap();

export function setReadOnceText(value: TLispValue, text: string): void {
  readOnce.set(value, text);
}

export function getReadOnceText(value: TLispValue): string | undefined {
  return readOnce.get(value);
}
