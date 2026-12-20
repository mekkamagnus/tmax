/**
 * @file definitions.ts
 * @description The named places of a tree the parsers give (issue #691): the index of a buffer of code.
 *              Pure functions on a tree; the table of kinds is the one of SPEC-691.
 */

import type { ASTNode } from "./types.ts";
import { getText } from "./tree-ops.ts";

/** The kinds of a node that are a named place, by the language of the tree. */
const KINDS: Readonly<Record<string, readonly string[]>> = {
  typescript: ["function", "class", "interface", "type-alias", "enum"],
  python: ["function", "class"],
  tlisp: ["function"],
  go: ["function", "method", "struct", "interface"],
  c: ["function", "struct", "union", "enum"],
};

/**
 * Labels a parser gives by itself: to a function without a name, and to the keyword that wraps a
 * declaration of TypeScript. None is a name a person reads.
 */
const NO_NAME: ReadonlySet<string> = new Set(["lambda", "fn", "func-literal", "generator", "async", "const", "let", "var", ";"]);

const isFunction = (kind: string): boolean => kind === "function" || kind === "arrow-function";

/** A definition of the tree: the kind of the entry it gives, and the node it comes from. */
export interface Definition {
  kind: string;
  node: ASTNode;
  children: Definition[];
}

/**
 * The kind of the entry a node gives, or undefined when the node is passed and its descendants are
 * read. A node is kept when its kind is in the table of its language and it carries a label; in C a
 * struct, a union or an enum named in a declaration is a reference and has no body; a `variable` is
 * kept in TypeScript when a child is a function and in C when its declaration begins with `typedef`.
 */
const kindOf = (node: ASTNode, language: string, source: string): string | undefined => {
  if (!node.label || NO_NAME.has(node.label)) return undefined;
  if (KINDS[language]?.includes(node.kind)) {
    const isCType = language === "c" && (node.kind === "struct" || node.kind === "union" || node.kind === "enum");
    if (isCType && !getText(node, source).includes("{")) return undefined;
    return node.kind;
  }
  if (node.kind === "variable") {
    if (language === "typescript" && node.children.some((child) => isFunction(child.kind))) return "function";
    if (language === "c" && getText(node, source).startsWith("typedef")) return "typedef";
  }
  return undefined;
};

/**
 * The named places of a tree, nested as the tree nests them: a definition holds the definitions kept
 * among its own children and their descendants down to the next kept node.
 */
export const definitionsOf = (root: ASTNode, language: string, source: string): Definition[] => {
  const read = (node: ASTNode): Definition[] => {
    const out: Definition[] = [];
    for (const child of node.children) {
      const kind = kindOf(child, language, source);
      if (kind === undefined) out.push(...read(child));
      else out.push({ kind, node: child, children: read(child) });
    }
    return out;
  };
  return read(root);
};
