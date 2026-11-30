import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchAlbumArt,
  getPlaybackPosMs,
  pauseAudio,
  playAudio,
  resumeAudio,
  seekPlaybackMs,
  setVolume as setPlayerVolume,
  updateOsMetadata,
} from './tauri';
import { isTauri } from './platform';
import { createPositionStore, type PositionStore } from './clock';
import type { Track } from '../types/library';
import { shuffleArray } from '../hooks/useLibrary';

interface UsePlaybackOptions {
  tracks: Track[];
  loadLibrary: () => Promise<Track[]>;
}

export type RepeatMode = 'off' | 'all' | 'one';

const RECENT_KEY = 'athu-recent-v1';
const VOLUME_KEY = 'athu-volume-v1';

const loadRecent = (): number[] => {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as number[]).filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
};

const loadVolume = (): number => {
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY) ?? '');
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7;
  } catch {
    return 0.7;
  }
};

export function usePlayback({ tracks, loadLibrary }: UsePlaybackOptions) {
  const [currentTrackId, setCurrentTrackId] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState<number>(loadVolume);
  const posStoreRef = useRef<PositionStore | null>(null);
  if (!posStoreRef.current) posStoreRef.current = createPositionStore();
  const posStore = posStoreRef.current;
  const [queueTrackIds, setQueueTrackIds] = useState<number[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [shuffleEnabled, setShuffleEnabled] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [recentIds, setRecentIds] = useState<number[]>(loadRecent);

  const trackEndHandledRef = useRef<number | null>(null);
  const [isSeeking, setIsSeeking] = useState(false);
  const seekTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const artAttemptedRef = useRef<Set<number>>(new Set());
  const preMuteVolumeRef = useRef(0.7);
  const skipRef = useRef<(direction: -1 | 1, fromTrackEnd?: boolean) => Promise<void>>(async () => {});

  // Sync + persist volume
  useEffect(() => {
    void setPlayerVolume(volume).catch(() => {});
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      /* no-op */
    }
  }, [volume]);

  // Keep queueIndex pointing at the current track (tolerates duplicates in the queue)
  useEffect(() => {
    if (currentTrackId === null) return;
    if (queueTrackIds[queueIndex] === currentTrackId) return;
    const idx = queueTrackIds.indexOf(currentTrackId);
    if (idx >= 0) setQueueIndex(idx);
  }, [currentTrackId, queueIndex, queueTrackIds]);

  // Clamp queueIndex
  useEffect(() => {
    if (queueTrackIds.length === 0) {
      setQueueIndex(-1);
      return;
    }
    if (queueIndex >= queueTrackIds.length) setQueueIndex(queueTrackIds.length - 1);
  }, [queueIndex, queueTrackIds]);

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? null;
  const currentKey = currentTrack ? `${currentTrack.id}:${currentTrack.artist}:${currentTrack.title}` : null;

  // Update OS media metadata (SMTC / MPRIS / Now Playing)
  useEffect(() => {
    if (!currentTrack) return;
    updateOsMetadata(currentTrack.title, currentTrack.artist, currentTrack.album, currentTrack.duration * 1000, isPlaying).catch(
      () => {},
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey, isPlaying]);

  // Fetch album art once per album if missing (never retry in a loop)
  useEffect(() => {
    if (!currentTrack || currentTrack.cover_art_data_url || currentTrack.album_id === null) return;
    const albumId = currentTrack.album_id;
    if (artAttemptedRef.current.has(albumId)) return;
    artAttemptedRef.current.add(albumId);
    fetchAlbumArt(albumId)
      .then(() => loadLibrary())
      .catch(() => {});
  }, [currentTrack, loadLibrary]);

  // Playback position polling (outside React state — see PositionStore) + end-of-track detection
  useEffect(() => {
    if (!currentTrack || !isPlaying || isSeeking) return;
    let cancelled = false;
    const durationMs = currentTrack.duration * 1000;
    const id = currentTrack.id;
    const interval = window.setInterval(async () => {
      try {
        const next = await getPlaybackPosMs();
        if (cancelled) return;
        posStore.set(next);
        if (durationMs > 0 && next >= durationMs - 300 && trackEndHandledRef.current !== id) {
          trackEndHandledRef.current = id;
          void skipRef.current(1, true);
        }
      } catch {
        /* ignore */
      }
    }, 400);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [currentTrack, isPlaying, isSeeking, posStore]);

  const recordRecent = useCallback((id: number) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 60);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* no-op */
      }
      return next;
    });
  }, []);

  const startTrack = useCallback(
    async (track: Track) => {
      await playAudio(track.file_path);
      setCurrentTrackId(track.id);
      setIsPlaying(true);
      posStore.set(0);
      trackEndHandledRef.current = null;
      recordRecent(track.id);
    },
    [recordRecent, posStore],
  );

  /** Play a single track; appends it to the queue if it isn't there yet. */
  const handlePlayTrack = useCallback(
    async (trackId: number) => {
      const track = tracks.find((t) => t.id === trackId);
      if (!track) return;
      try {
        await startTrack(track);
        setQueueTrackIds((prev) => {
          if (prev.includes(track.id)) {
            setQueueIndex(prev.indexOf(track.id));
            return prev;
          }
          const next = [...prev, track.id];
          setQueueIndex(next.length - 1);
          return next;
        });
      } catch (err) {
        console.error(err);
      }
    },
    [tracks, startTrack],
  );

  /** Replace the queue with a list (album, playlist, songs view…) and start at an index. */
  const playFromList = useCallback(
    async (ids: number[], startIndex = 0, opts: { shuffle?: boolean } = {}) => {
      if (ids.length === 0) return;
      let queue = ids.slice();
      let start = Math.min(Math.max(startIndex, 0), queue.length - 1);
      if (opts.shuffle) {
        const first = opts.shuffle && startIndex < 0 ? queue[Math.floor(Math.random() * queue.length)] : queue[start];
        queue = [first, ...shuffleArray(queue.filter((id) => id !== first))];
        start = 0;
        setShuffleEnabled(true);
      } else if (shuffleEnabled) {
        const first = queue[start];
        queue = [first, ...shuffleArray(queue.filter((id) => id !== first))];
        start = 0;
      }
      const track = tracks.find((t) => t.id === queue[start]);
      if (!track) return;
      try {
        await startTrack(track);
        setQueueTrackIds(queue);
        setQueueIndex(start);
      } catch (err) {
        console.error(err);
      }
    },
    [tracks, startTrack, shuffleEnabled],
  );

  /** Jump to a specific position in the current queue. */
  const playAtIndex = useCallback(
    async (index: number) => {
      const id = queueTrackIds[index];
      const track = tracks.find((t) => t.id === id);
      if (!track) return;
      try {
        await startTrack(track);
        setQueueIndex(index);
      } catch (err) {
        console.error(err);
      }
    },
    [queueTrackIds, tracks, startTrack],
  );

  const handleTogglePlayback = useCallback(async () => {
    if (!currentTrack) {
      if (tracks.length > 0) await playFromList(tracks.map((t) => t.id), 0);
      return;
    }
    try {
      if (isPlaying) {
        await pauseAudio();
        setIsPlaying(false);
      } else {
        await resumeAudio();
        setIsPlaying(true);
      }
    } catch (err) {
      console.error(err);
    }
  }, [currentTrack, playFromList, isPlaying, tracks]);

  const handleSeek = useCallback(async (posMs: number) => {
    const target = Math.max(0, Math.floor(posMs));
    try {
      setIsSeeking(true);
      if (seekTimeoutRef.current) clearTimeout(seekTimeoutRef.current);
      posStore.set(target);
      await seekPlaybackMs(target);
      seekTimeoutRef.current = setTimeout(() => setIsSeeking(false), 600);
    } catch {
      setIsSeeking(false);
    }
  }, [posStore]);

  const handleSkip = useCallback(
    async (direction: -1 | 1, fromTrackEnd = false) => {
      if (tracks.length === 0 || queueTrackIds.length === 0) return;

      if (repeatMode === 'one' && fromTrackEnd && currentTrack) {
        await startTrack(currentTrack);
        return;
      }

      // "Previous" restarts the song when we're more than 3 seconds in
      if (direction === -1 && !fromTrackEnd && posStore.get() > 3000 && currentTrack) {
        await handleSeek(0);
        return;
      }

      const currentIdx = queueIndex >= 0 ? queueIndex : 0;
      const nextIdx = currentIdx + direction;

      if (nextIdx < 0) {
        if (repeatMode === 'all') await playAtIndex(queueTrackIds.length - 1);
        else if (currentTrack) await handleSeek(0);
        return;
      }

      if (nextIdx >= queueTrackIds.length) {
        if (repeatMode === 'all') await playAtIndex(0);
        else if (fromTrackEnd) setIsPlaying(false);
        return;
      }

      await playAtIndex(nextIdx);
    },
    [tracks.length, queueTrackIds, repeatMode, currentTrack, queueIndex, playAtIndex, startTrack, handleSeek],
  );

  skipRef.current = handleSkip;

  // OS media key actions
  useEffect(() => {
    if (!isTauri) return;
    let unlisten: (() => void) | null = null;
    let disposed = false;
    void import('@tauri-apps/api/event')
      .then(({ listen }) =>
        listen<string>('os-media-action', (event) => {
          if (event.payload === 'play' && !isPlaying) void handleTogglePlayback();
          else if (event.payload === 'pause' && isPlaying) void handleTogglePlayback();
          else if (event.payload === 'next') void handleSkip(1);
          else if (event.payload === 'previous') void handleSkip(-1);
        }),
      )
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => {});
    return () => {
      disposed = true;
      if (unlisten) unlisten();
    };
  }, [handleTogglePlayback, handleSkip, isPlaying]);

  // Shuffle toggle — shuffles the upcoming queue, keeping the current track first
  const handleToggleShuffle = useCallback(() => {
    setShuffleEnabled((prev) => {
      const next = !prev;
      if (next && queueTrackIds.length > 1) {
        const withoutCurrent = queueTrackIds.filter((id) => id !== currentTrackId);
        const shuffled = shuffleArray(withoutCurrent);
        const newQueue = currentTrackId ? [currentTrackId, ...shuffled] : shuffled;
        setQueueTrackIds(newQueue);
        setQueueIndex(currentTrackId ? 0 : -1);
      }
      return next;
    });
  }, [currentTrackId, queueTrackIds]);

  const handleCycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  /** Insert a track right after the current one. */
  const handlePlayNext = useCallback(
    (trackId: number) => {
      setQueueTrackIds((prev) => {
        const cur = queueIndex >= 0 && prev[queueIndex] === currentTrackId ? queueIndex : prev.indexOf(currentTrackId ?? -1);
        // Drop a pending duplicate further down so the track isn't queued twice
        const next = prev.filter((id, i) => !(id === trackId && i > cur));
        next.splice(cur >= 0 ? cur + 1 : next.length, 0, trackId);
        return next;
      });
    },
    [currentTrackId, queueIndex],
  );

  /** Append to the end of the queue. */
  const handleAddToQueue = useCallback((trackId: number) => {
    setQueueTrackIds((prev) => [...prev, trackId]);
  }, []);

  const addManyToQueue = useCallback((ids: number[]) => {
    setQueueTrackIds((prev) => [...prev, ...ids]);
  }, []);

  const removeFromQueue = useCallback(
    (index: number) => {
      setQueueTrackIds((prev) => {
        if (index < 0 || index >= prev.length || index === queueIndex) return prev;
        const next = prev.slice();
        next.splice(index, 1);
        if (index < queueIndex) setQueueIndex((q) => q - 1);
        return next;
      });
    },
    [queueIndex],
  );

  /** Clear everything after the current track. */
  const clearUpNext = useCallback(() => {
    setQueueTrackIds((prev) => (queueIndex >= 0 ? prev.slice(0, queueIndex + 1) : []));
  }, [queueIndex]);

  const toggleMute = useCallback(() => {
    setVolume((v) => {
      if (v > 0) {
        preMuteVolumeRef.current = v;
        return 0;
      }
      return preMuteVolumeRef.current || 0.7;
    });
  }, []);

  const playback = useMemo(
    () => ({
      currentTrack,
      currentTrackId,
      isPlaying,
      volume,
      setVolume,
      toggleMute,
      queueTrackIds,
      setQueueTrackIds,
      queueIndex,
      shuffleEnabled,
      repeatMode,
      recentIds,
      handlePlayTrack,
      playFromList,
      playAtIndex,
      handleTogglePlayback,
      handleSeek,
      handleSkip,
      handleToggleShuffle,
      handleCycleRepeatMode,
      handlePlayNext,
      handleAddToQueue,
      addManyToQueue,
      removeFromQueue,
      clearUpNext,
      /** Last reported position (ms) — prefer the playback clock for smooth UI. */
      getPositionMs: () => posStore.get(),
    }),
    [
      currentTrack,
      currentTrackId,
      isPlaying,
      volume,
      toggleMute,
      queueTrackIds,
      queueIndex,
      shuffleEnabled,
      repeatMode,
      recentIds,
      handlePlayTrack,
      playFromList,
      playAtIndex,
      handleTogglePlayback,
      handleSeek,
      handleSkip,
      handleToggleShuffle,
      handleCycleRepeatMode,
      handlePlayNext,
      handleAddToQueue,
      addManyToQueue,
      removeFromQueue,
      clearUpNext,
    ],
  );

  return { playback, positionStore: posStore };
}

export type Playback = ReturnType<typeof usePlayback>['playback'];
