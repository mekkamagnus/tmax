/**
 * @file tokenizer.ts
 * @description T-Lisp tokenizer with source span support
 */

import { Either } from "../utils/task-either.ts";
import { createConfigError, ConfigError } from "../error/types.ts";
import type { SourceSpan, SourcePosition } from "./source.ts";

/** A failure of the tokenizer. It always has the span of its token (RFC-043, Phase 1, item 8). */
export type TokenizeError = ConfigError & { code: "TL0002"; span: SourceSpan };

export interface Token {
  text: string;
  span: SourceSpan;
}

/**
 * The text of a token the parser reads as ONE number (#440): an optional minus sign, one digit or more,
 * an optional fraction (a dot and one digit or more) and an optional exponent (`e` or `E`, an optional
 * sign, one digit or more): `42`, `3.14`, `1e3`, `-1.5e3`, `2E-4`, `1e+21`. `TLispParser.isNumber` reads
 * a token by this rule. `TLispTokenizer.readNumber` writes what the rule takes, with one exception that
 * is older than this rule: a dot with no digit after it (`1.`), which the parser reads as a symbol.
 */
export const NUMBER_TOKEN = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/;

/**
 * T-Lisp tokenizer for converting source code into tokens
 */
export class TLispTokenizer {
  private pos: number = 0;
  private source: string = "";
  private line: number = 0;
  private column: number = 0;
  private lineStart: number = 0;

  /**
   * Tokenize T-Lisp source code (backward-compatible string API)
   */
  tokenize(source: string): Either<TokenizeError, string[]> {
    const result = this.tokenizeWithSpans(source, "<unknown>");
    if (Either.isLeft(result)) return result;
    return Either.right(result.right.map(t => t.text));
  }

  /**
   * Tokenize with source spans for each token
   */
  tokenizeWithSpans(source: string, sourceName: string): Either<TokenizeError, Token[]> {
    this.source = source;
    this.pos = 0;
    this.line = 0;
    this.column = 0;
    this.lineStart = 0;
    const tokens: Token[] = [];

    while (this.pos < this.source.length) {
      this.skipWhitespace();

      if (this.pos >= this.source.length) {
        break;
      }

      if (this.peek() === ";") {
        this.skipComment();
        continue;
      }

      // #440: a block comment `#| ... |#`, nested as in Common Lisp. It is known only where a token
      // begins: after the characters of a symbol it opens nothing (`a#|b|#` is the symbol `a#`, then
      // the error of the `|`).
      if (this.peek() === "#" && this.peek(1) === "|") {
        const skipped = this.skipBlockComment();
        if (Either.isLeft(skipped)) {
          return skipped;
        }
        continue;
      }

      const tokenResult = this.readToken();
      if (Either.isLeft(tokenResult)) {
        return tokenResult;
      }

      const token = tokenResult.right;
      if (token) {
        tokens.push(token);
      }
    }

    return Either.right(tokens);
  }

  // Every token of one character counts its column. Before RFC-043 the
  // delimiters and the quotes did not, so each one shifted the columns of the
  // rest of its line by one.
  private currentPos(): SourcePosition {
    return { line: this.line, column: this.column, offset: this.pos };
  }

  private skipWhitespace(): void {
    while (this.pos < this.source.length && this.isWhitespace(this.peek())) {
      if (this.peek() === "\n") {
        this.line++;
        this.lineStart = this.pos + 1;
        this.column = 0;
      } else {
        this.column++;
      }
      this.pos++;
    }
  }

  private skipComment(): void {
    while (this.pos < this.source.length && this.peek() !== "\n") {
      this.pos++;
      this.column++;
    }
  }

  /**
   * Skip a block comment that begins at the current position (`#|`), nested as in Common Lisp: a `#|`
   * inside it opens one more and a `|#` closes one. Nothing inside it is read: a quote, a `;` and a
   * string that does not end are cells of the comment (#440). A comment that is not closed is an error
   * whose span runs from its `#|` to the end of the input.
   */
  private skipBlockComment(): Either<TokenizeError, null> {
    const start = this.currentPos();
    this.skipCounted(2);
    let depth = 1;
    while (depth > 0 && this.pos < this.source.length) {
      if (this.peek() === "#" && this.peek(1) === "|") {
        depth++;
        this.skipCounted(2);
      } else if (this.peek() === "|" && this.peek(1) === "#") {
        depth--;
        this.skipCounted(2);
      } else {
        this.skipCounted(1);
      }
    }

    if (depth > 0) {
      // the span of the comment, from its `#|` to the end of the input, as for a string that does not end
      return Either.left({
        ...createConfigError('ParseError',
          `Unterminated block comment starting at line ${start.line + 1}, column ${start.column + 1}`),
        code: "TL0002",
        span: { start, end: this.currentPos() },
      });
    }
    return Either.right(null);
  }

  /**
   * Read COUNT characters without making a token of them here: those of a block comment, or an escaped
   * character of a string (its text is kept by `readString`). A new line begins a line, anything else is a column.
   */
  private skipCounted(count: number): void {
    for (let i = 0; i < count && this.pos < this.source.length; i++) {
      if (this.advance() === "\n") {
        this.line++;
        this.lineStart = this.pos;
        this.column = 0;
      } else {
        this.column++;
      }
    }
  }

  private readToken(): Either<TokenizeError, Token | null> {
    const char = this.peek();
    const start = this.currentPos();

    if (char === "(" || char === ")") {
      const text = this.advance().toString();
      this.column++;
      return Either.right({ text, span: { start, end: this.currentPos() } });
    }

    if (char === "'") {
      const text = this.advance().toString();
      this.column++;
      return Either.right({ text, span: { start, end: this.currentPos() } });
    }

    if (char === "`") {
      const text = this.advance().toString();
      this.column++;
      return Either.right({ text, span: { start, end: this.currentPos() } });
    }

    if (char === ",") {
      if (this.peek(1) === "@") {
        this.advance();
        this.advance();
        this.column += 2;
        return Either.right({ text: ",@", span: { start, end: this.currentPos() } });
      }
      const text = this.advance().toString();
      this.column++;
      return Either.right({ text, span: { start, end: this.currentPos() } });
    }

    if (char === '"') {
      return this.readString(start);
    }

    if (this.isDigit(char) || (char === "-" && this.isDigit(this.peek(1)))) {
      const text = this.readNumber();
      return Either.right({ text, span: { start, end: this.currentPos() } });
    }

    if (this.isSymbolStart(char)) {
      const text = this.readSymbol();
      return Either.right({ text, span: { start, end: this.currentPos() } });
    }

    this.pos++;
    this.column++;
    // RFC-043, Phase 1: the error has the span of its token.
    return Either.left({
      ...createConfigError('ParseError',
        `Unexpected character '${char}' at line ${start.line + 1}, column ${start.column + 1}`),
      code: "TL0002",
      span: { start, end: this.currentPos() },
    });
  }

  private readString(start: SourcePosition): Either<TokenizeError, Token> {
    let result = "";
    result += this.advance();
    this.column++;

    while (this.pos < this.source.length && this.peek() !== '"') {
      if (this.peek() === "\\") {
        this.advance();
        this.column++;
        if (this.pos < this.source.length) {
          const escaped = this.peek();
          // #440: an escaped character is counted as any character of the string is (`skipCounted`): a new
          // line written after a backslash begins a line, so that what follows the string has its own place
          this.skipCounted(1);
          switch (escaped) {
            case "n": result += "\n"; break;
            case "t": result += "\t"; break;
            case "r": result += "\r"; break;
            case "e": result += "\x1b"; break;
            case "\\": result += "\\"; break;
            case '"': result += '"'; break;
            default: result += escaped;
          }
        }
      } else {
        const ch = this.advance();
        if (ch === "\n") {
          this.line++;
          this.lineStart = this.pos;
          this.column = 0;
        } else {
          this.column++;
        }
        result += ch;
      }
    }

    if (this.pos < this.source.length) {
      result += this.advance();
      this.column++;
      return Either.right({ text: result, span: { start, end: this.currentPos() } });
    }

    // RFC-043, Phase 1: the error has the span of the string, up to the end
    // of the input.
    return Either.left({
      ...createConfigError('ParseError',
        `Unterminated string literal starting at line ${start.line + 1}, column ${start.column + 1}`),
      code: "TL0002",
      span: { start, end: this.currentPos() },
    });
  }

  private readNumber(): string {
    let result = "";
    if (this.peek() === "-") {
      result += this.advance();
      this.column++;
    }
    while (this.pos < this.source.length && this.isDigit(this.peek())) {
      result += this.advance();
      this.column++;
    }
    let fraction = false;
    if (this.peek() === ".") {
      result += this.advance();
      this.column++;
      while (this.pos < this.source.length && this.isDigit(this.peek())) {
        result += this.advance();
        this.column++;
        fraction = true;
      }
    }
    // #440: an exponent, after an integer or a fraction. After a dot with no digit (`1.`) it is not
    // read: `1.e3` stays the token `1.`, then the symbol `e3`, as the parser reads no number there.
    if ((fraction || !result.includes(".")) && this.exponentFollows()) {
      result += this.advance();
      this.column++;
      if (this.peek() === "+" || this.peek() === "-") {
        result += this.advance();
        this.column++;
      }
      while (this.pos < this.source.length && this.isDigit(this.peek())) {
        result += this.advance();
        this.column++;
      }
    }
    return result;
  }

  /** Whether an exponent begins at the current position: `e` or `E`, an optional sign, and one digit. */
  private exponentFollows(): boolean {
    const marker = this.peek();
    if (marker !== "e" && marker !== "E") return false;
    const afterSign = this.peek(1) === "+" || this.peek(1) === "-" ? 2 : 1;
    return this.isDigit(this.peek(afterSign));
  }

  private readSymbol(): string {
    let result = "";
    while (this.pos < this.source.length && this.isSymbolChar(this.peek())) {
      result += this.advance();
      this.column++;
    }
    return result;
  }

  private peek(offset = 0): string {
    const pos = this.pos + offset;
    return pos < this.source.length ? this.source[pos]! : "";
  }

  private advance(): string {
    return this.source[this.pos++] || "";
  }

  private isWhitespace(char: string): boolean {
    return /\s/.test(char);
  }

  private isDigit(char: string): boolean {
    return /\d/.test(char);
  }

  private isSymbolStart(char: string): boolean {
    return /[a-zA-Z_+\-*/=<>!?&#:]/.test(char);
  }

  private isSymbolChar(char: string): boolean {
    return /[a-zA-Z0-9_+\-*/=<>!?&#:]/.test(char);
  }
}
