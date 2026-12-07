// Saves waiting on a timer (the draft's autosave). Anything that ends the session (closing the vault,
// quitting) calls flushAll first, so the last keystrokes reach the disk.
const flushers = new Set<() => Promise<void>>();

export function registerFlush(flush: () => Promise<void>): () => void {
  flushers.add(flush);
  return () => {
    flushers.delete(flush);
  };
}

/** Runs every pending save; a failing one doesn't stop the others. */
export async function flushAll(): Promise<void> {
  await Promise.allSettled([...flushers].map((f) => f()));
}
