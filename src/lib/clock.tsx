import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

/* The backend reports playback position a few times per second. The clock
   interpolates between those samples so progress bars and synced lyrics move
   smoothly at display refresh rate without re-rendering the whole app. */

/** A tiny subscribable store so position updates never re-render the app shell. */
export interface PositionStore {
  get: () => number;
  set: (v: number) => void;
  subscribe: (fn: () => void) => () => void;
}

export function createPositionStore(initial = 0): PositionStore {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (v: number) => {
      if (v === value) return;
      value = v;
      listeners.forEach((l) => l());
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

interface ClockAnchor {
  pos: number;
  at: number;
  playing: boolean;
  duration: number;
}

interface ClockApi {
  now: () => number;
  anchor: ClockAnchor;
}

const ClockContext = createContext<ClockApi>({
  now: () => 0,
  anchor: { pos: 0, at: 0, playing: false, duration: 0 },
});

export function PlaybackClockProvider({
  store,
  playing,
  durationMs,
  trackKey,
  children,
}: {
  store: PositionStore;
  playing: boolean;
  durationMs: number;
  trackKey: string | number | null;
  children: ReactNode;
}) {
  const positionMs = useSyncExternalStore(store.subscribe, store.get, store.get);
  const anchorRef = useRef<ClockAnchor>({ pos: positionMs, at: performance.now(), playing, duration: durationMs });
  const lastTrack = useRef(trackKey);

  // Re-anchor when the reported position drifts, playback state flips, or the track changes.
  const predicted = (() => {
    const a = anchorRef.current;
    return a.playing ? a.pos + (performance.now() - a.at) : a.pos;
  })();
  const drift = Math.abs(predicted - positionMs);
  if (
    lastTrack.current !== trackKey ||
    anchorRef.current.playing !== playing ||
    drift > 220 ||
    anchorRef.current.duration !== durationMs
  ) {
    anchorRef.current = { pos: positionMs, at: performance.now(), playing, duration: durationMs };
    lastTrack.current = trackKey;
  }

  const anchor = anchorRef.current;
  const api = useMemo<ClockApi>(
    () => ({
      anchor,
      now: () => {
        const a = anchorRef.current;
        const raw = a.playing ? a.pos + (performance.now() - a.at) : a.pos;
        return a.duration > 0 ? Math.min(raw, a.duration) : raw;
      },
    }),
    [anchor],
  );

  return <ClockContext.Provider value={api}>{children}</ClockContext.Provider>;
}

/** Imperative access to the interpolated playback clock (no re-renders). */
export function usePlaybackClock(): ClockApi {
  return useContext(ClockContext);
}

/** Current interpolated position, updated every animation frame while playing. */
export function useClockPosition(): number {
  const clock = useContext(ClockContext);
  const [pos, setPos] = useState(clock.now);

  useEffect(() => {
    setPos(clock.now());
    if (!clock.anchor.playing) return;
    let raf = 0;
    const tick = () => {
      setPos(clock.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock]);

  return pos;
}

/** Index of the active lyric line; only re-renders when the index changes. */
export function useActiveLyricIndex(lines: { time: number }[] | undefined, leadMs = 180): number {
  const clock = useContext(ClockContext);
  const compute = () => {
    if (!lines || lines.length === 0) return -1;
    const t = clock.now() + leadMs;
    let lo = 0;
    let hi = lines.length - 1;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid].time <= t) {
        ans = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return ans;
  };
  const [index, setIndex] = useState(compute);

  useEffect(() => {
    setIndex(compute());
    if (!clock.anchor.playing || !lines || lines.length === 0) return;
    let raf = 0;
    let last = -2;
    const tick = () => {
      const i = compute();
      if (i !== last) {
        last = i;
        setIndex(i);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock, lines, leadMs]);

  return index;
}
