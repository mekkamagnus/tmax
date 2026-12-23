/**
 * @file embedded-asset.ts
 * @description The place, beside the cache of the compiled binary, of a file the binary carries inside it (an
 * asset): written the first time it is asked for, and WRITTEN AGAIN when that place holds another text — an asset
 * changed by an upgrade reaches what is installed from it. Mechanism only.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Puts what READ answers (the text of the asset) at OUT: written when OUT is absent or holds another text, left
 * alone when it already holds it. Answers OUT. Nothing is written when READ throws.
 */
export const assetInstalled = (out: string, read: () => string): string => {
  const text = read();
  if (existsSync(out) && readFileSync(out, "utf8") === text) return out;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text, { mode: 0o700 });
  return out;
};
