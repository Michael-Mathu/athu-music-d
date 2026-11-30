/* ==========================================================================
   Lyrics storage
   IndexedDB-backed (no 5 MB localStorage ceiling), with an in-memory layer.
   - Found lyrics are kept indefinitely (offline-first).
   - "Not found" / "instrumental" results are retried after NEGATIVE_TTL.
   - Pinned entries (lyrics the user chose or edited) win over everything.
   ========================================================================== */

export type LyricsSource = 'file' | 'embedded' | 'lrclib' | 'chosen' | 'edited' | 'backend' | 'demo';

export interface StoredLyrics {
  key: string;
  status: 'found' | 'none' | 'instrumental';
  raw: string;
  source: LyricsSource;
  provider: string;
  pinned: boolean;
  fetchedAt: number;
  remoteId?: string;
}

const DB_NAME = 'athu-lyrics';
const STORE = 'lyrics';
const NEGATIVE_TTL = 3 * 24 * 60 * 60 * 1000;

const memory = new Map<string, StoredLyrics | null>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) return resolve(null);
        try {
          const request = run(db.transaction(STORE, mode).objectStore(STORE));
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

export async function getStored(key: string): Promise<StoredLyrics | null> {
  if (memory.has(key)) return memory.get(key) ?? null;
  const rec = (await tx<StoredLyrics>('readonly', (s) => s.get(key))) ?? null;
  memory.set(key, rec);
  return rec;
}

export async function putStored(rec: StoredLyrics): Promise<void> {
  memory.set(rec.key, rec);
  await tx('readwrite', (s) => s.put(rec));
}

export async function deleteStored(key: string): Promise<void> {
  memory.set(key, null);
  await tx('readwrite', (s) => s.delete(key));
}

export const isFresh = (rec: StoredLyrics) => rec.status === 'found' || Date.now() - rec.fetchedAt < NEGATIVE_TTL;

export async function storageStats(): Promise<{ total: number; found: number; pinned: number }> {
  const all = (await tx<StoredLyrics[]>('readonly', (s) => s.getAll() as IDBRequest<StoredLyrics[]>)) ?? [...memory.values()].filter((x): x is StoredLyrics => !!x);
  return {
    total: all.length,
    found: all.filter((r) => r.status === 'found').length,
    pinned: all.filter((r) => r.pinned).length,
  };
}

/** Clears automatically downloaded lyrics; keeps lyrics the user chose or edited. */
export async function clearAutomatic(): Promise<number> {
  const all = (await tx<StoredLyrics[]>('readonly', (s) => s.getAll() as IDBRequest<StoredLyrics[]>)) ?? [];
  const victims = all.filter((r) => !r.pinned);
  for (const r of victims) await deleteStored(r.key);
  for (const [k, v] of memory) if (v && !v.pinned) memory.delete(k);
  return victims.length;
}

/* ---------- Per-song timing offsets (small, synchronous) ---------- */
const OFFSETS_KEY = 'athu-lyric-offsets';
let offsets: Record<string, number> | null = null;

const loadOffsets = (): Record<string, number> => {
  if (offsets) return offsets;
  try {
    offsets = JSON.parse(localStorage.getItem(OFFSETS_KEY) ?? '{}');
  } catch {
    offsets = {};
  }
  return offsets!;
};

export const getOffset = (key: string): number => loadOffsets()[key] ?? 0;

export function setOffset(key: string, ms: number) {
  const all = loadOffsets();
  if (ms === 0) delete all[key];
  else all[key] = ms;
  try {
    localStorage.setItem(OFFSETS_KEY, JSON.stringify(all));
  } catch {
    /* no-op */
  }
}

/* ---------- One-time cleanup of the 1.x localStorage lyrics cache ---------- */
export function cleanupLegacyCache() {
  try {
    if (localStorage.getItem('athu-lyrics-migrated') === '1') return;
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('athu-meta-lyrics-')) doomed.push(k);
    }
    doomed.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem('athu-lyrics-migrated', '1');
  } catch {
    /* no-op */
  }
}
