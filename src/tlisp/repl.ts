/**
 * @file repl.ts
 * @description Standalone T-Lisp REPL.
 */

import { createInterface, type Interface } from "node:readline";
import { Either } from "../utils/task-either.ts";
import { createStandaloneInterpreter, type StandaloneProfileOptions } from "./profiles/standalone.ts";
import type { TLispInterpreterImpl } from "./interpreter.ts";
import type { TLispValue } from "./types.ts";
import { createNil, createString, valueToString } from "./values.ts";
import { renderDiagnostic } from "./diagnostic-renderer.ts";
import { TLispTokenizer } from "./tokenizer.ts";

export interface TLispREPLOptions extends StandaloneProfileOptions {
  input?: NodeJS.ReadStream;
  output?: NodeJS.WriteStream;
}

/**
 * What the reader does with a `#` that ends SEGMENT, the text before a `#|` (#440): `#` is a character of
 * a symbol, so a block comment opens there only if the `#` begins a token. That is asked of the tokenizer
 * itself, which classifies no token here: SEGMENT with the `#` is read, and
 * - "opens": the `#` stands alone as a token (`1`, `-1.`, `)`, a quote or a string let it: the comment opens);
 * - "joined": the `#` became the end of a longer token (`a` gives `a#`: no comment opens there);
 * - "unreadable": the tokenizer refuses SEGMENT: the reader stops in it, before this `#`.
 */
function readerAtHash(segment: string): "opens" | "joined" | "unreadable" {
  const withHash = new TLispTokenizer().tokenizeWithSpans(`${segment}#`, "repl");
  if (Either.isLeft(withHash)) return "unreadable";
  const last = withHash.right[withHash.right.length - 1];
  const joined = last !== undefined && last.text.length > 1 && last.text.endsWith("#") && last.span.end.offset === segment.length + 1;
  return joined ? "joined" : "opens";
}

/**
 * How many parentheses of SOURCE are open outside its strings and its comments, plus the block comments
 * that are open (#440); and at least one while a block comment is open, so that the REPL reads on until
 * each is closed. The REPL gives a form to the evaluation when this gives zero or less (a string or a
 * quote left open is not counted: such a text is given to the evaluation and fails there). A block
 * comment opens exactly where the reader opens one (`readerAtHash`). Where the text before a `#|` does
 * not read, this gives zero at once, whatever is open: the reader stops in that text and the evaluation
 * reports it; the REPL waits for no comment there. Each `#|` is asked about the text since the comment
 * that closed before it only, so that many comments in a text cost as their length; the whole text is
 * read once for each call, and the REPL calls it once for each line of a form, as it did before the row.
 */
export function formBalance(source: string): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  let inComment = false;
  // #440: a block comment `#| ... |#`, nested as the reader reads it. Nothing inside it counts.
  let blockDepth = 0;
  // where the text that a next opener is asked about begins: the start, or after a comment that closed
  let segmentStart = 0;

  for (let i = 0; i < source.length; i++) {
    const ch = source[i]!;
    const next = source[i + 1];
    if (inComment) {
      if (ch === "\n") inComment = false;
      continue;
    }

    if (blockDepth > 0) {
      if (ch === "#" && next === "|") {
        blockDepth++;
        i++;
      } else if (ch === "|" && next === "#") {
        blockDepth--;
        i++;
        if (blockDepth === 0) segmentStart = i + 1;
      }
      continue;
    }

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === ";") {
      inComment = true;
      continue;
    }
    if (ch === "#" && next === "|") {
      const reader = readerAtHash(source.slice(segmentStart, i));
      if (reader === "unreadable") return 0;
      if (reader === "opens") {
        blockDepth = 1;
        i++;
        continue;
      }
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "(") depth++;
    if (ch === ")") depth--;
  }

  // a block comment that is still open makes the form unfinished, whatever its parentheses
  return blockDepth > 0 ? Math.max(1, depth + blockDepth) : depth;
}

export class TLispREPL {
  private interpreter: TLispInterpreterImpl;
  private running = false;
  private rl: Interface;
  private output: NodeJS.WriteStream;
  private recent: TLispValue[] = [createNil(), createNil(), createNil()];

  constructor(options: TLispREPLOptions = {}) {
    this.output = options.output ?? process.stdout;
    this.interpreter = createStandaloneInterpreter({
      ...options,
      stdout: options.stdout ?? this.output,
    });
    this.rl = createInterface({
      input: options.input ?? process.stdin,
      output: this.output,
      historySize: 1000,
    });
    this.installReplBindings();
  }

  async start(): Promise<void> {
    this.running = true;
    this.write("T-Lisp REPL\n");
    this.write("Type 'exit' or 'quit' to exit, 'help' for help\n\n");

    while (this.running) {
      try {
        const input = await this.readForm();
        const trimmed = input.trim();
        if (trimmed === "") continue;
        if (this.handleCommand(trimmed)) continue;
        const result = this.evaluate(trimmed);
        if (Either.isRight(result)) {
          this.recordResult(result.right);
          this.write(`${valueToString(result.right)}\n`);
        } else {
          const err = result.left;
          if (err.diagnostic) {
            this.recordError(err.message);
            this.write(`${renderDiagnostic(err.diagnostic)}\n`);
          } else {
            this.recordError(err.message);
            this.write(`Error: ${err.message}\n`);
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.recordError(message);
        this.write(`Error: ${message}\n`);
      }
    }
  }

  stop(): void {
    this.running = false;
    this.rl.close();
  }

  evaluate(source: string) {
    return this.interpreter.execute(source);
  }

  private installReplBindings(): void {
    this.interpreter.globalEnv.define("*1", this.recent[0]!);
    this.interpreter.globalEnv.define("*2", this.recent[1]!);
    this.interpreter.globalEnv.define("*3", this.recent[2]!);
    this.interpreter.globalEnv.define("*e", createNil());
  }

  private recordResult(value: TLispValue): void {
    this.recent = [value, this.recent[0]!, this.recent[1]!];
    this.interpreter.globalEnv.define("*1", this.recent[0]!);
    this.interpreter.globalEnv.define("*2", this.recent[1]!);
    this.interpreter.globalEnv.define("*3", this.recent[2]!);
  }

  private recordError(message: string): void {
    this.interpreter.globalEnv.define("*e", createString(message));
  }

  private handleCommand(input: string): boolean {
    switch (input.toLowerCase()) {
      case "exit":
      case "quit":
        this.stop();
        return true;
      case "help":
        this.showHelp();
        return true;
      case "env":
        this.showEnvironment();
        return true;
      case "clear":
        this.write("\x1Bc");
        return true;
      default:
        return false;
    }
  }

  private showHelp(): void {
    this.write("T-Lisp REPL Commands:\n");
    this.write("  help    Show this help message\n");
    this.write("  env     Show current environment bindings\n");
    this.write("  clear   Clear the screen\n");
    this.write("  exit    Exit the REPL\n");
    this.write("  quit    Exit the REPL\n\n");
    this.write("REPL bindings: *1, *2, *3 for recent results; *e for the last error\n");
  }

  private showEnvironment(): void {
    this.write("Environment bindings:\n");
    for (const [name, value] of this.interpreter.globalEnv.bindings) {
      this.write(`  ${name}: ${valueToString(value)}\n`);
    }
    this.write("\n");
  }

  private async readForm(): Promise<string> {
    let source = "";
    let prompt = "tlisp> ";

    while (true) {
      const line = await this.question(prompt);
      source += source.length === 0 ? line : `\n${line}`;
      if (formBalance(source) <= 0) return source;
      prompt = "....> ";
    }
  }

  private question(prompt: string): Promise<string> {
    return new Promise((resolve) => {
      this.rl.question(prompt, (answer: string) => resolve(answer));
    });
  }

  private write(text: string): void {
    this.output.write(text);
  }
}

export async function runREPL(options: TLispREPLOptions = {}): Promise<void> {
  const repl = new TLispREPL(options);
  await repl.start();
}
