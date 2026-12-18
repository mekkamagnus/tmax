/**
 * @file file-text.ts
 * @description The rules of a file of a buffer: whether its bytes are a text (SPEC-504, #504, round 7),
 * and where a path spelled with `~` leads (round 8). The core owns them: the editor, the manager and
 * the server read one file under one name.
 */
import { statSync } from 'node:fs';

/**
 * The path a person spelled with `~`: the home of the account in its place. The reader of a path
 * which starts with `~` goes there (`read-file-content` does); a buffer made by `:e ~/notes/a.txt`
 * KEEPS that spelling for its name and for its file (SPEC-504, round 8, F-44). So the rule is applied
 * where a file is READ, never where a buffer is named.
 *
 * @param path - A path as spelled
 * @returns The path with the home in the place of a leading `~`
 */
export const expandHomePath = (path: string): string => path.replace(/^~/, process.env.HOME ?? '~');

/**
 * Whether the file is THERE and is not a regular file: a folder, a device, a pipe. Such a file is
 * not the file of a text (SPEC-504, round 8, F-45): a buffer which carries one for its file — the
 * listing of dired carries its folder — keeps nothing to compare. A file which is not there is NOT
 * this case: a file gone keeps its text.
 *
 * @param path - The file, as spelled
 * @returns Whether it is there and is not a regular file
 */
export const isThereAndNotARegularFile = (path: string): boolean => {
  try {
    return !statSync(expandHomePath(path)).isFile();
  } catch {
    return false;
  }
};

/**
 * The text of the bytes of a file, or nothing when they are not a text.
 *
 * ONE rule for every place which compares a buffer with its file (SPEC-504, round 7, F-40): a file
 * which is not valid UTF-8 holds no text, exactly as `read-file-content` answers nil for it — a
 * byte which is not UTF-8 would come back as U+FFFD, and an empty buffer would then be told to
 * "keep a text". A file which is gone, a folder or one which cannot be read is not given here: the
 * caller answers nothing for it.
 *
 * @param bytes - The bytes of the file
 * @returns The text, or undefined when the bytes are not a valid UTF-8 text
 */
export const textOfFileBytes = (bytes: Uint8Array): string | undefined => {
  const buffer = Buffer.from(bytes);
  const text = buffer.toString('utf-8');
  return Buffer.from(text, 'utf-8').equals(buffer) ? text : undefined;
};
