/**
 * Small TTL cache on top of localStorage, used for lightweight metadata such as
 * artist info. Lyrics have their own IndexedDB-backed store (see lyricsStore.ts).
 */

const CACHE_PREFIX = 'athu-meta-';
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days

export const getCached = <T>(key: string): T | null => {
  try {
    const item = localStorage.getItem(CACHE_PREFIX + key);
    if (!item) return null;
    const { data, expiry } = JSON.parse(item);
    if (Date.now() > expiry) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    return data;
  } catch {
    return null;
  }
};

export const setCached = <T>(key: string, data: T) => {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ data, expiry: Date.now() + CACHE_TTL }));
  } catch {
    /* storage full or unavailable — caching is best-effort */
  }
};

export const clearCached = (key: string) => {
  try {
    localStorage.removeItem(CACHE_PREFIX + key);
  } catch {
    /* no-op */
  }
};
