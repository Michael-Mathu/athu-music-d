/* ==========================================================================
   Lyrics engine
   Resolution order for a song:
     1. Lyrics the user chose or edited in Athu (pinned)
     2. Lyrics that live with the music: sidecar .lrc, then embedded tags
     3. Previously downloaded lyrics (IndexedDB cache)
     4. Online lookup (LRCLIB) with fuzzy matching — if enabled
     5. Backend fallback (legacy cache / server-side search)
   ========================================================================== */
import { call } from './tauri';
import { isTauri } from './platform';
import { parseLrc, type LyricLine } from './lrc';
import { deleteStored, getStored, isFresh, putStored, type LyricsSource, type StoredLyrics } from './lyricsStore';
import type { LyricsPayload, Track } from '../types/library';

export interface Lyrics {
  status: 'found' | 'none' | 'instrumental';
  synced: boolean;
  wordSynced: boolean;
  lines: LyricLine[];
  plain: string[];
  raw: string;
  source: LyricsSource;
  provider: string;
  pinned: boolean;
  /** Path of the .lrc file the lyrics were read from, if any. */
  path?: string | null;
  /** True when the online lookup failed because of the network (not cached). */
  offline?: boolean;
}

export interface LyricsCandidate {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  synced: boolean;
  instrumental: boolean;
  raw: string;
  score: number;
  provider: string;
}

export const lyricsKey = (t: Pick<Track, 'file_path' | 'artist' | 'title'>) => t.file_path || `${t.artist}|${t.title}`;

const SOURCE_LABEL: Record<LyricsSource, string> = {
  file: 'Lyrics file',
  embedded: 'Embedded in song',
  lrclib: 'LRCLIB',
  chosen: 'Chosen by you',
  edited: 'Edited by you',
  backend: 'Library',
  demo: 'Demo',
};
export const sourceLabel = (l: Pick<Lyrics, 'source' | 'provider'>) =>
  l.source === 'lrclib' || l.source === 'backend' ? l.provider || SOURCE_LABEL[l.source] : SOURCE_LABEL[l.source];

export function buildLyrics(raw: string, source: LyricsSource, provider: string, pinned: boolean, path?: string | null): Lyrics {
  const parsed = parseLrc(raw);
  const hasText = parsed.synced || parsed.plain.some((l) => l.trim());
  return {
    status: hasText ? 'found' : 'none',
    synced: parsed.synced,
    wordSynced: parsed.wordSynced,
    lines: parsed.lines,
    plain: parsed.plain,
    raw,
    source,
    provider,
    pinned,
    path: path ?? null,
  };
}

const emptyLyrics = (status: Lyrics['status'], extra: Partial<Lyrics> = {}): Lyrics => ({
  status,
  synced: false,
  wordSynced: false,
  lines: [],
  plain: [],
  raw: '',
  source: 'lrclib',
  provider: 'LRCLIB',
  pinned: false,
  ...extra,
});

const fromStored = (r: StoredLyrics): Lyrics =>
  r.status === 'found' ? buildLyrics(r.raw, r.source, r.provider, r.pinned) : emptyLyrics(r.status, { source: r.source, provider: r.provider });

/* --------------------------------------------------------------------------
   Matching helpers
   -------------------------------------------------------------------------- */

const VERSION_NOISE =
  /\s*[([](?:feat\.?|ft\.?|featuring|with|prod\.?|remaster(?:ed)?|\d{4}\s+remaster(?:ed)?|remix|radio edit|single version|album version|explicit|clean|official.*?|lyrics?|audio|hq|hd|mono|stereo|deluxe.*?|bonus track)[^)\]]*[)\]]/gi;

export function cleanTitle(title: string): string {
  return title
    .replace(/^\s*\d{1,3}\s*[-._)]\s*/, '') // leading track numbers from file names
    .replace(VERSION_NOISE, '')
    .replace(/\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|live|radio edit|single version|mono|stereo).*$/i, '')
    .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.*$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function primaryArtist(artist: string): string {
  return (artist.split(/\s*(?:,|;|\/|&|\bfeat\.?|\bft\.?|\bfeaturing\b|\sx\s|\swith\s)\s*/i)[0] || artist).trim();
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** 0..1 similarity on word sets, rewarding containment. */
export function similarity(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.85;
  const A = new Set(na.split(' '));
  const B = new Set(nb.split(' '));
  let inter = 0;
  A.forEach((w) => B.has(w) && (inter += 1));
  return inter / Math.max(A.size, B.size);
}

export function scoreCandidate(c: Omit<LyricsCandidate, 'score'>, track: Pick<Track, 'title' | 'artist' | 'duration'>): number {
  let s = 0;
  if (track.duration > 0 && c.duration > 0) {
    const d = Math.abs(c.duration - track.duration);
    s += d <= 2 ? 40 : d <= 5 ? 28 : d <= 10 ? 12 : d <= 20 ? -5 : -30;
  } else {
    s += 10;
  }
  s += similarity(cleanTitle(c.title), cleanTitle(track.title)) * 35;
  s += similarity(primaryArtist(c.artist), primaryArtist(track.artist)) * 25;
  if (c.synced) s += 12;
  if (!c.raw && !c.instrumental) s -= 100;
  return Math.round(s);
}

export const MATCH_THRESHOLD = 50;

/* --------------------------------------------------------------------------
   LRCLIB
   -------------------------------------------------------------------------- */

interface LrclibRecord {
  id: number;
  trackName: string;
  artistName: string;
  albumName: string | null;
  duration: number;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
}

class NetworkError extends Error {}

async function fetchJson<T>(url: string, signal?: AbortSignal, timeoutMs = 8000): Promise<T | null> {
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort);
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (res.status === 404) return null;
    if (!res.ok) throw new NetworkError(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if (signal?.aborted) throw err;
    throw err instanceof NetworkError ? err : new NetworkError(String(err));
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

const toCandidate = (r: LrclibRecord, track: Pick<Track, 'title' | 'artist' | 'duration'>): LyricsCandidate => {
  const base = {
    id: String(r.id),
    title: r.trackName,
    artist: r.artistName,
    album: r.albumName ?? '',
    duration: r.duration ?? 0,
    synced: !!r.syncedLyrics,
    instrumental: !!r.instrumental,
    raw: r.syncedLyrics || r.plainLyrics || '',
    provider: 'LRCLIB',
  };
  return { ...base, score: scoreCandidate(base, track) };
};

const API = 'https://lrclib.net/api';

/** Free-text search, scored against a reference track when given. */
export async function searchLyrics(query: string, track?: Pick<Track, 'title' | 'artist' | 'duration'>, signal?: AbortSignal): Promise<LyricsCandidate[]> {
  if (!isTauri) {
    const { mockLyricsSearch } = await import('./mock');
    return mockLyricsSearch(query, track);
  }
  const ref = track ?? { title: query, artist: '', duration: 0 };
  const rows = (await fetchJson<LrclibRecord[]>(`${API}/search?q=${encodeURIComponent(query)}`, signal)) ?? [];
  return dedupe(rows.map((r) => toCandidate(r, ref))).sort((a, b) => b.score - a.score);
}

function dedupe(list: LyricsCandidate[]): LyricsCandidate[] {
  const seen = new Set<string>();
  return list.filter((c) => {
    const k = `${normalize(c.title)}|${normalize(c.artist)}|${Math.round(c.duration)}|${c.synced}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Best automatic match for a track, plus the ranked candidates considered. */
export async function lookupOnline(track: Track, signal?: AbortSignal): Promise<{ best: LyricsCandidate | null; candidates: LyricsCandidate[] }> {
  if (!isTauri) {
    const { mockLyricsLookup } = await import('./mock');
    return mockLyricsLookup(track);
  }
  const title = cleanTitle(track.title) || track.title;
  const artist = primaryArtist(track.artist);

  // 1. Exact signature match (fast, cached by LRCLIB)
  const params = new URLSearchParams({ track_name: track.title, artist_name: track.artist, duration: String(Math.round(track.duration)) });
  if (track.album) params.set('album_name', track.album);
  const exact = await fetchJson<LrclibRecord>(`${API}/get?${params}`, signal);
  if (exact && (exact.syncedLyrics || exact.plainLyrics || exact.instrumental)) {
    const c = toCandidate(exact, track);
    // Prefer an exact hit unless it only has plain lyrics and a synced version exists
    if (c.synced || c.instrumental) return { best: { ...c, score: Math.max(c.score, 100) }, candidates: [c] };
  }

  // 2. Structured search with cleaned title + primary artist
  let rows = (await fetchJson<LrclibRecord[]>(`${API}/search?${new URLSearchParams({ track_name: title, artist_name: artist })}`, signal)) ?? [];
  // 3. Free-text fallback
  if (rows.length === 0) rows = (await fetchJson<LrclibRecord[]>(`${API}/search?q=${encodeURIComponent(`${title} ${artist}`)}`, signal)) ?? [];

  const candidates = dedupe([...(exact ? [exact] : []), ...rows].map((r) => toCandidate(r, track))).sort((a, b) => b.score - a.score);
  const best = candidates.find((c) => c.score >= MATCH_THRESHOLD) ?? null;
  return { best, candidates };
}

/* --------------------------------------------------------------------------
   Resolution
   -------------------------------------------------------------------------- */

interface LocalLyrics {
  source: 'file' | 'embedded';
  content: string;
  path: string | null;
}

async function readLocal(track: Track): Promise<LocalLyrics | null> {
  try {
    return await call<LocalLyrics | null>('read_local_lyrics', { filePath: track.file_path, trackId: track.id });
  } catch {
    return null;
  }
}

export interface ResolveOptions {
  network: boolean;
  signal?: AbortSignal;
  /** Ignore cached automatic results (and negative cache) and look online again. */
  force?: boolean;
  /** When set, lyrics found online are also written next to the song as .lrc. */
  saveFile?: boolean;
}

export async function resolveLyrics(track: Track, opts: ResolveOptions): Promise<Lyrics> {
  const key = lyricsKey(track);
  const stored = await getStored(key);

  if (stored?.pinned && stored.status === 'found' && !opts.force) return fromStored(stored);

  const local = await readLocal(track);
  if (opts.signal?.aborted) throw new DOMException('aborted', 'AbortError');
  if (local && local.content.trim()) {
    const l = buildLyrics(local.content, local.source, SOURCE_LABEL[local.source], false, local.path);
    if (l.status === 'found') return l;
  }

  if (stored && !opts.force && isFresh(stored)) return fromStored(stored);
  if (!opts.network) return stored ? fromStored(stored) : emptyLyrics('none');

  let best: LyricsCandidate | null = null;
  let offline = false;
  try {
    best = (await lookupOnline(track, opts.signal)).best;
  } catch (err) {
    if (opts.signal?.aborted) throw err;
    offline = true;
  }

  if (best) {
    const rec: StoredLyrics = {
      key,
      status: best.raw ? 'found' : 'instrumental',
      raw: best.raw,
      source: isTauri ? 'lrclib' : 'demo',
      provider: best.provider,
      pinned: false,
      fetchedAt: Date.now(),
      remoteId: best.id,
    };
    await putStored(rec);
    if (opts.saveFile && best.raw && track.file_path) {
      void call('write_lrc_file', { path: lrcPathFor(track.file_path), content: best.raw }).catch(() => {});
    }
    return fromStored(rec);
  }

  // Desktop fallback: legacy cache / server-side search
  if (isTauri) {
    try {
      const p = await call<LyricsPayload>('fetch_track_lyrics', { trackId: track.id });
      if (p?.raw_lrc?.trim()) {
        const rec: StoredLyrics = { key, status: 'found', raw: p.raw_lrc, source: 'backend', provider: p.provider === 'lrclib' ? 'LRCLIB' : p.provider, pinned: false, fetchedAt: Date.now() };
        await putStored(rec);
        return fromStored(rec);
      }
    } catch {
      /* not found */
    }
  }

  if (offline) return emptyLyrics('none', { offline: true });
  const none: StoredLyrics = { key, status: 'none', raw: '', source: 'lrclib', provider: 'LRCLIB', pinned: false, fetchedAt: Date.now() };
  await putStored(none);
  return fromStored(none);
}

export const lrcPathFor = (audioPath: string) => audioPath.replace(/\.[^./\\]+$/, '') + '.lrc';

/** Persist lyrics the user picked or wrote; they take priority from now on. */
export async function pinLyrics(track: Track, raw: string, source: 'chosen' | 'edited', provider: string, remoteId?: string): Promise<Lyrics> {
  const rec: StoredLyrics = { key: lyricsKey(track), status: 'found', raw, source, provider, pinned: true, fetchedAt: Date.now(), remoteId };
  await putStored(rec);
  return fromStored(rec);
}

export async function unpinLyrics(track: Track) {
  await deleteStored(lyricsKey(track));
}
