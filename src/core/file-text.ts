/**
 * @file file-text.ts
 * @description Whether the bytes of a file are a text, and which (SPEC-504, #504, round 7).
 */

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
