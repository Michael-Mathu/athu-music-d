import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  lrcPathFor,
  lyricsKey,
  pinLyrics,
  resolveLyrics,
  searchLyrics,
  unpinLyrics,
  type Lyrics,
  type LyricsCandidate,
} from '../lib/lyrics';
import { cleanupLegacyCache, getOffset, setOffset as persistOffset } from '../lib/lyricsStore';
import { call } from '../lib/tauri';
import type { Track } from '../types/library';

export interface LyricsApi {
  lyrics: Lyrics | null;
  loading: boolean;
  /** Positive = lyrics shown earlier. */
  offsetMs: number;
  setOffset: (ms: number) => void;
  /** Look online again, ignoring cached automatic results. */
  refresh: () => Promise<void>;
  /** Use a specific search result for a song (defaults to the current one). */
  applyCandidate: (c: LyricsCandidate, track?: Track) => Promise<void>;
  /** Save lyrics written in the editor; also writes the .lrc file. Returns whether the file was written. */
  saveEdited: (raw: string, track?: Track) => Promise<{ fileWritten: boolean }>;
  /** Write the current lyrics next to the song as .lrc. */
  saveToFile: () => Promise<boolean>;
  /** Embed the current lyrics into the audio file's tags. */
  embedInFile: () => Promise<boolean>;
  /** Forget user choices for the current song and resolve automatically again. */
  reset: () => Promise<void>;
  search: (query: string, track?: Track) => Promise<LyricsCandidate[]>;
}

interface Options {
  track: Track | null;
  nextTrack: Track | null;
  network: boolean;
  saveFiles: boolean;
}

export function useLyrics({ track, nextTrack, network, saveFiles }: Options): LyricsApi {
  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [offsetMs, setOffsetState] = useState(0);
  const [version, setVersion] = useState(0);
  const forceRef = useRef(false);
  const trackRef = useRef(track);
  trackRef.current = track;
  const lyricsRef = useRef(lyrics);
  lyricsRef.current = lyrics;
  const resolvedKeyRef = useRef<string | null>(null);

  useEffect(() => cleanupLegacyCache(), []);

  const key = track ? lyricsKey(track) : null;

  // Resolve for the current track
  useEffect(() => {
    if (!track) {
      setLyrics(null);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    const force = forceRef.current;
    forceRef.current = false;
    setOffsetState(getOffset(lyricsKey(track)));
    setLoading(true);
    // New song: clear immediately. Same song (refresh/settings change): keep showing until replaced.
    if (resolvedKeyRef.current !== key) setLyrics(null);
    resolveLyrics(track, { network, signal: ctrl.signal, force, saveFile: saveFiles })
      .then((l) => {
        if (ctrl.signal.aborted) return;
        resolvedKeyRef.current = key;
        setLyrics(l);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setLyrics(null);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version, network]);

  // Warm the cache for the next song so its lyrics appear instantly
  const nextKey = nextTrack ? lyricsKey(nextTrack) : null;
  useEffect(() => {
    if (!nextTrack || !network || loading) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      void resolveLyrics(nextTrack, { network, signal: ctrl.signal, saveFile: saveFiles }).catch(() => {});
    }, 2500);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextKey, network, loading]);

  const setOffset = useCallback((ms: number) => {
    const t = trackRef.current;
    if (!t) return;
    const clamped = Math.max(-10000, Math.min(10000, Math.round(ms / 50) * 50));
    persistOffset(lyricsKey(t), clamped);
    setOffsetState(clamped);
  }, []);

  const refresh = useCallback(async () => {
    forceRef.current = true;
    setVersion((v) => v + 1);
  }, []);

  const applyCandidate = useCallback(
    async (c: LyricsCandidate, target?: Track) => {
      const t = target ?? trackRef.current;
      if (!t || !c.raw) return;
      const l = await pinLyrics(t, c.raw, 'chosen', c.provider, c.id);
      if (saveFiles && t.file_path) void call('write_lrc_file', { path: lrcPathFor(t.file_path), content: c.raw }).catch(() => {});
      if (trackRef.current && lyricsKey(trackRef.current) === lyricsKey(t)) setLyrics(l);
    },
    [saveFiles],
  );

  const saveEdited = useCallback(async (raw: string, target?: Track) => {
    const t = target ?? trackRef.current;
    if (!t) return { fileWritten: false };
    const l = await pinLyrics(t, raw, 'edited', 'You');
    let fileWritten = false;
    if (t.file_path) {
      try {
        await call('write_lrc_file', { path: lrcPathFor(t.file_path), content: raw });
        fileWritten = true;
      } catch {
        fileWritten = false;
      }
    }
    if (trackRef.current && lyricsKey(trackRef.current) === lyricsKey(t)) setLyrics({ ...l, path: fileWritten ? lrcPathFor(t.file_path) : null });
    return { fileWritten };
  }, []);

  const saveToFile = useCallback(async () => {
    const t = trackRef.current;
    const l = lyricsRef.current;
    if (!t?.file_path || !l?.raw) return false;
    try {
      await call('write_lrc_file', { path: lrcPathFor(t.file_path), content: l.raw });
      setLyrics({ ...l, path: lrcPathFor(t.file_path) });
      return true;
    } catch {
      return false;
    }
  }, []);

  const embedInFile = useCallback(async () => {
    const t = trackRef.current;
    const l = lyricsRef.current;
    if (!t?.file_path || !l?.raw) return false;
    try {
      await call('embed_track_lyrics', { filePath: t.file_path, content: l.raw });
      return true;
    } catch {
      return false;
    }
  }, []);

  const reset = useCallback(async () => {
    const t = trackRef.current;
    if (!t) return;
    await unpinLyrics(t);
    persistOffset(lyricsKey(t), 0);
    setOffsetState(0);
    forceRef.current = false;
    setVersion((v) => v + 1);
  }, []);

  const search = useCallback((query: string, t?: Track) => searchLyrics(query, t ?? trackRef.current ?? undefined), []);

  return useMemo(
    () => ({ lyrics, loading, offsetMs, setOffset, refresh, applyCandidate, saveEdited, saveToFile, embedInFile, reset, search }),
    [lyrics, loading, offsetMs, setOffset, refresh, applyCandidate, saveEdited, saveToFile, embedInFile, reset, search],
  );
}
