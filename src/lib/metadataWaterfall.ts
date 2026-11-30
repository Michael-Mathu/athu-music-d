import { useEffect, useState } from 'react';
import { call } from './tauri';
import { getCached, setCached } from './metadata';

export interface ArtistMeta {
  image_url: string | null;
  bio: string | null;
  details: Record<string, string> | null;
  source: string;
}

/* In-memory layer on top of the localStorage cache so many components asking
   for the same artist (grid + hero + search) only trigger one backend call. */
const memory = new Map<string, ArtistMeta | null>();
const inflight = new Map<string, Promise<ArtistMeta | null>>();

export const fetchArtistInfo = async (artistName: string): Promise<ArtistMeta | null> => {
  if (!artistName || artistName === 'Unknown Artist') return null;
  if (memory.has(artistName)) return memory.get(artistName) ?? null;
  const pending = inflight.get(artistName);
  if (pending) return pending;

  const cacheKey = `artist-info-v7d-${artistName}`;
  const cached = getCached<ArtistMeta>(cacheKey);
  if (cached) {
    memory.set(artistName, cached);
    return cached;
  }

  const p = call<ArtistMeta>('fetch_artist_info', { artistName })
    .then((result) => {
      const value = result ?? null;
      memory.set(artistName, value);
      if (value) setCached(cacheKey, value);
      return value;
    })
    .catch(() => {
      memory.set(artistName, null);
      return null;
    })
    .finally(() => inflight.delete(artistName));
  inflight.set(artistName, p);
  return p;
};

export const useArtistMetadata = (artistName: string | null | undefined) => {
  const [data, setData] = useState<ArtistMeta | null>(() => (artistName ? memory.get(artistName) ?? null : null));
  const [loading, setLoading] = useState<boolean>(() => !!artistName && !memory.has(artistName));

  useEffect(() => {
    if (!artistName) {
      setData(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    if (memory.has(artistName)) {
      setData(memory.get(artistName) ?? null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void fetchArtistInfo(artistName).then((meta) => {
      if (!cancelled) {
        setData(meta);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [artistName]);

  return { data, loading };
};
