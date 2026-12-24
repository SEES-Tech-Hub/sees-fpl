/** After this many failed tries (about a minute and a half), say it's taking long. */
export const SLOW_AFTER_TRIES = 10;

/**
 * Milliseconds before try number `tries` (0 is the first): 2 s, growing to
 * 15 s, plus up to 30% so waiting phones don't all ask a small server at once.
 */
export function retryDelay(tries: number, random: number) {
  return Math.min(2000 * 1.35 ** tries, 15_000) * (1 + 0.3 * random);
}
