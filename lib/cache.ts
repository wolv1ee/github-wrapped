// Per-tab cache of a signed-in user's stats (sessionStorage: gone when the tab closes).
// Saves a round of GitHub requests when someone reopens a year or makes their card.
import type { Stats } from "./stats";

const PREFIX = "yir:stats:";
export const CACHE_MS = 10 * 60 * 1000;

export function readCachedStats(year: number, now = Date.now()): Stats | null {
  try {
    const hit = JSON.parse(sessionStorage.getItem(PREFIX + year) ?? "null") as { at: number; stats: Stats } | null;
    return hit && now - hit.at < CACHE_MS && hit.stats?.year === year ? hit.stats : null;
  } catch {
    return null; // storage blocked or corrupt: just fetch
  }
}

export function writeCachedStats(stats: Stats) {
  try {
    sessionStorage.setItem(PREFIX + stats.year, JSON.stringify({ at: Date.now(), stats }));
  } catch {
    /* storage full or blocked: caching is optional */
  }
}

/** Call before signing out so the next person on this tab never sees the previous person's year. */
export function clearCachedStats() {
  try {
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(PREFIX)) sessionStorage.removeItem(key);
  } catch {
    /* nothing to clear */
  }
}
