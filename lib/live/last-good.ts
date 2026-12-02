import "server-only";

// The shared public reads (scores, tables, medals, fantasy rules and prices),
// cached in this server's own memory. Free and with no quota, unlike Vercel's
// Runtime Cache, which ran out on 2 Dec and sent every visit to the database.
//
// For each key:
//   * a result younger than `freshMs` is reused without touching the database;
//   * requests that arrive together share one database read;
//   * when a read fails (timeouts, a restart, stuck connections), the last
//     good result (up to 6 hours old) is served instead of an error page, so a
//     database hiccup looks like data a minute behind, not "the site is down".
// A server that has never read the key successfully still throws.
//
// Console writes still expire the Next.js cache at once (liveTags); on other
// servers new events show within `freshMs`.

const MAX_STALE_MS = 6 * 60 * 60 * 1000;

const store = new Map<string, { value: unknown; at: number }>();
const inFlight = new Map<string, Promise<unknown>>();

export async function lastGood<T>(key: string, load: () => Promise<T>, freshMs = 0): Promise<T> {
  const kept = store.get(key);
  if (kept && Date.now() - kept.at < freshMs) return kept.value as T;

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const read = (async () => {
    try {
      const value = await load();
      store.set(key, { value, at: Date.now() });
      return value;
    } catch (error) {
      const last = store.get(key);
      if (last && Date.now() - last.at < MAX_STALE_MS) {
        console.warn(`[last-good] ${key}: serving the result from ${Math.round((Date.now() - last.at) / 1000)} s ago`, {
          reason: error instanceof Error ? error.message.slice(0, 120) : "unknown",
        });
        return last.value as T;
      }
      throw error;
    } finally {
      inFlight.delete(key);
    }
  })();
  inFlight.set(key, read);
  return read;
}

/** For tests. */
export function forgetLastGood() {
  store.clear();
  inFlight.clear();
}
