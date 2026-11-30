/**
 * @file terminal-keys.ts
 * @description The table from a key to the bytes a terminal takes (#365).
 *   One table for every way a key reaches a terminal: a key pressed in a
 *   window (`handlers/terminal-handler.ts`) and a key sent by a call
 *   (`terminal-send-key`, the primitive `shell-send-key`). It lived in the
 *   handler alone, so no call could send a key as a key.
 */

import { isTextKey } from "./text-key.ts";

/**
 * The bytes a terminal takes for a key.
 * @param normalizedKey - The name the editor gives the key (`Enter`, `C-c`, `Up`)
 * @param rawKey - The key as it came (text is sent as it is)
 * @returns The bytes, or null for a key nobody knows: nothing is sent and no byte is invented
 */
export function keyToPtyBytes(normalizedKey: string, rawKey: string): string | null {
  switch (normalizedKey) {
    case "Enter": return "\r";
    case "Backspace": return "\x7f";
    case "Tab": return "\t";
    case "Escape": return "\x1b";
    case "Up": return "\x1b[A";
    case "Down": return "\x1b[B";
    case "Right": return "\x1b[C";
    case "Left": return "\x1b[D";
    case "Home": return "\x1b[H";
    case "End": return "\x1b[F";
    case "PageUp": return "\x1b[5~";
    case "PageDown": return "\x1b[6~";
    case "Delete": return "\x1b[3~";
    // Ctrl combos → control bytes
    case "C-c": return "\x03";
    case "C-d": return "\x04";
    case "C-z": return "\x1a";
    case "C-l": return "\x0c";
    case "C-a": return "\x01";
    case "C-e": return "\x05";
    case "C-k": return "\x0b";
    case "C-u": return "\x15";
    case "C-w": return "\x17";
    case "C-r": return "\x12";
    case "C-s": return "\x13";
    case "C-n": return "\x0e";
    case "C-p": return "\x10";
    case "C-f": return "\x06";
    case "C-b": return "\x02";
    case "C-g": return "\x07";
    case "C-v": return "\x16";
    default:
      // Text → send as it is (#381: an emoji is text too, not one UTF-16 unit
      // only). A key of text is ONE character: the input layer delivers one
      // key per code point, and a call that sends more sends no key.
      if ([...rawKey].length === 1 && isTextKey(rawKey, normalizedKey)) return rawKey;
      // Other Ctrl combos: C-x where x is a-z → control byte 1-26
      if (normalizedKey.length === 3 && normalizedKey.startsWith("C-")) {
        const ch = normalizedKey[2]!.toLowerCase();
        if (ch >= "a" && ch <= "z") return String.fromCharCode(ch.charCodeAt(0) - 96);
      }
      // #399: an Alt key — `M-<byte>`, the editor's name for Escape and a printable byte
      // — goes to the shell as those two bytes, the way a terminal sends an Alt chord.
      // Bound in a keymap or not: the shell decides what the key means there.
      const alt = /^M-(.)$/.exec(normalizedKey);
      if (alt) return "\x1b" + alt[1];
      return null;
  }
}
