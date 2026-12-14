/**
 * @file input-order.ts
 * @description The TUI client sends the keys of the terminal in the order the terminal gave them, across the
 * chunks they arrive in.
 */

/**
 * Send the keys of ONE chunk of the terminal after those of every chunk before it have been sent (#449; the
 * class of #195 / BUG-81 in the embedded frontend).
 *
 * The terminal gives its keys in chunks, and a chunk's keys are sent one after the other, each waiting for the
 * answer of the one before it. A second chunk can arrive while the first is still being sent — a name written in
 * one write and Enter right after it. Every chunk had a loop of its own, so the keys of the second went out
 * between those of the first: the daemon opened the page of the prompt on Enter and the keys that were left of
 * the name fell into the page it had just opened.
 *
 * The price: a chunk waits for the round trip (the key and its render) of every key of the chunks before it. Each
 * key already waited the round trip of the key before it; what is new is that no chunk is sent beside another, so
 * keys held down on a slow daemon queue (O-21 of SPEC-RFC054-run-repair.md, decided on 2026-12-15: the order of
 * the keys is what a person types, and it stays as it is).
 *
 * `after` is the sending of the chunks before this one; the promise returned is the sending with this chunk at
 * its end, to be given to the next. An error that escapes `send` (a key the daemon answered with an error is
 * handled inside `send`) is written to stderr and ends nothing: the chunks after this one are still sent.
 */
export function sendInOrder(after: Promise<void>, send: () => Promise<void>): Promise<void> {
  return after
    .then(send)
    .catch((error: unknown) => {
      console.error("input dispatch error:", error);
    });
}
