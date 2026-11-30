import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../app/AppContext';
import { useActiveLyricIndex, usePlaybackClock } from '../lib/clock';
import { sourceLabel } from '../lib/lyrics';
import { usePreferences, type LyricsSize } from '../lib/preferences';
import type { LyricLine } from '../lib/lrc';
import { EmptyState, IconButton } from './Controls';
import { Icon } from './Icon';
import { useMenu, type MenuItem } from './Menu';
import { useToast } from './Toast';

interface DisplayLine extends LyricLine {
  gap: boolean;
}

/** Display lead so a line lights up just as it's sung (perceived latency). */
const LEAD_MS = 180;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

const offsetLabel = (ms: number) => {
  const n = String(Number((Math.abs(ms) / 1000).toFixed(2)));
  return ms > 0 ? `${n}s earlier` : `${n}s later`;
};

export function LyricsView({ variant = 'panel', onLeave }: { variant?: 'panel' | 'immersive'; onLeave?: () => void }) {
  const { playback, lyrics: api, navigate, openLyricsSearch } = useApp();
  const { prefs, setPref } = usePreferences();
  const { openMenu } = useMenu();
  const { toast } = useToast();
  const clock = usePlaybackClock();
  const track = playback.currentTrack;
  const lyrics = api.lyrics;
  const found = lyrics?.status === 'found';
  const synced = found && lyrics!.synced;

  const display = useMemo<DisplayLine[]>(() => {
    if (!synced) return [];
    const lines = lyrics!.lines;
    const out: DisplayLine[] = [];
    // Long intro: show breathing dots until the first line
    if (lines.length && lines[0].time > 5000) out.push({ time: 0, text: '', gap: true });
    for (const l of lines) out.push({ ...l, gap: !l.text.trim() });
    return out;
  }, [lyrics, synced]);

  const active = useActiveLyricIndex(synced ? display : undefined, LEAD_MS + api.offsetMs);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLElement | null)[]>([]);
  const [detached, setDetached] = useState(false);
  const detachTimer = useRef<number | null>(null);

  /* ---- Auto-scroll: keep the active line in the reading zone ---- */
  const scrollToActive = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      const el = lineRefs.current[active];
      const sc = scrollerRef.current;
      if (!el || !sc) return;
      const anchor = variant === 'immersive' ? 0.38 : 0.32;
      sc.scrollTo({ top: el.offsetTop - sc.clientHeight * anchor + el.offsetHeight / 2, behavior });
    },
    [active, variant],
  );

  useEffect(() => {
    if (!synced || active < 0 || detached) return;
    scrollToActive();
  }, [active, synced, detached, scrollToActive]);

  // Reset on song change
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 });
    setDetached(false);
  }, [track?.id]);

  const markUserScroll = () => {
    if (!synced) return;
    setDetached(true);
    if (detachTimer.current) window.clearTimeout(detachTimer.current);
    detachTimer.current = window.setTimeout(() => setDetached(false), 6000);
  };
  useEffect(
    () => () => {
      if (detachTimer.current) window.clearTimeout(detachTimer.current);
    },
    [],
  );

  /* ---- Per-frame effects for the active line: word fill + gap progress ---- */
  useEffect(() => {
    if (!synced || active < 0) return;
    const line = display[active];
    const el = lineRefs.current[active];
    if (!line || !el) return;
    const next = display[active + 1];
    const end = next ? next.time : line.time + 6000;
    const words = line.words;
    if (!line.gap && !words) return;
    const wordEls = words ? Array.from(el.querySelectorAll<HTMLElement>('.lw')) : [];

    let raf = 0;
    const tick = () => {
      const t = clock.now() + api.offsetMs;
      if (line.gap) {
        el.style.setProperty('--gp', clamp01((t - line.time) / Math.max(1, end - line.time)).toFixed(3));
      } else if (words) {
        for (let i = 0; i < words.length; i += 1) {
          const wEnd = words[i + 1]?.time ?? Math.min(end, words[i].time + 1400);
          const p = clamp01((t - words[i].time) / Math.max(120, wEnd - words[i].time));
          wordEls[i]?.style.setProperty('--wp', p.toFixed(3));
        }
      }
      if (clock.anchor.playing) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [active, display, synced, clock, api.offsetMs]);

  /* ---- Options menu ---- */
  const leave = (fn: () => void) => {
    onLeave?.();
    fn();
  };

  const menuItems = (): MenuItem[] => {
    if (!lyrics) return [];
    const items: MenuItem[] = [
      { heading: found ? `${sourceLabel(lyrics)} · ${synced ? 'Synced' : 'Not synced'}` : 'Lyrics' },
      { label: 'Find Different Lyrics…', icon: 'search', onSelect: () => openLyricsSearch() },
      { label: found ? 'Edit Lyrics…' : 'Write Lyrics…', icon: 'pencil', onSelect: () => leave(() => navigate('lyrics-editor')) },
    ];
    if (synced) {
      items.push({
        label: 'Timing',
        icon: 'clock',
        submenu: [
          { label: 'Show 0.5 s Earlier', onSelect: () => api.setOffset(api.offsetMs + 500) },
          { label: 'Show 0.1 s Earlier', onSelect: () => api.setOffset(api.offsetMs + 100) },
          { label: 'Show 0.1 s Later', onSelect: () => api.setOffset(api.offsetMs - 100) },
          { label: 'Show 0.5 s Later', onSelect: () => api.setOffset(api.offsetMs - 500) },
          { separator: true },
          { label: 'Reset Timing', disabled: api.offsetMs === 0, onSelect: () => api.setOffset(0) },
        ],
      });
    }
    items.push({
      label: 'Text Size',
      icon: 'sort',
      submenu: (['small', 'medium', 'large'] as LyricsSize[]).map((s) => ({
        label: s[0].toUpperCase() + s.slice(1),
        checked: prefs.lyricsSize === s,
        onSelect: () => setPref('lyricsSize', s),
      })),
    });
    if (found) {
      items.push(
        { separator: true },
        {
          label: lyrics.source === 'file' ? 'Saved as .lrc File' : 'Save as .lrc File',
          icon: 'save',
          disabled: lyrics.source === 'file' || !!lyrics.path,
          onSelect: () =>
            void api.saveToFile().then((ok) => toast(ok ? 'Saved lyrics next to the song' : "Couldn't write the .lrc file", { icon: ok ? 'save' : 'info' })),
        },
        {
          label: 'Embed in Song File',
          icon: 'import',
          disabled: lyrics.source === 'embedded',
          onSelect: () =>
            void api
              .embedInFile()
              .then((ok) => toast(ok ? 'Lyrics embedded in the song file' : 'This file type doesn’t support embedded lyrics', { icon: ok ? 'check' : 'info' })),
        },
      );
    }
    items.push({ separator: true }, { label: 'Look Up Again', icon: 'refresh', onSelect: () => void api.refresh() });
    if (lyrics.pinned || api.offsetMs !== 0) items.push({ label: 'Reset to Automatic', icon: 'close', onSelect: () => void api.reset() });
    return items;
  };

  const tools = lyrics && track && (
    <div className="lyrics-tools">
      {api.offsetMs !== 0 && (
        <button type="button" className="chip lyrics-offset" onClick={() => api.setOffset(0)} title="Reset timing">
          <Icon name="clock" size={12} />
          {offsetLabel(api.offsetMs)}
          <Icon name="close" size={11} strokeWidth={2.4} />
        </button>
      )}
      <IconButton icon="more" label="Lyrics options" size="sm" noTip onClick={(e) => openMenu(menuItems(), e.currentTarget)} />
    </div>
  );

  /* ---- States ---- */
  const sizeClass = `size-${prefs.lyricsSize}`;
  const ghostBtn = variant === 'immersive' ? 'btn-glass' : 'btn-gray';

  if (!track) {
    return <EmptyState icon="lyrics" title="Nothing Playing" description="Play a song and its lyrics will appear here, perfectly in time." />;
  }

  if (api.loading && !lyrics) {
    return (
      <div className={`lyrics ${sizeClass}`} aria-busy="true">
        {[82, 64, 90, 55, 74, 68].map((w, i) => (
          <div key={i} className="skeleton lyrics-skeleton" style={{ width: `${w}%`, animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
    );
  }

  if (!lyrics || lyrics.status !== 'found') {
    if (lyrics?.status === 'instrumental') {
      return (
        <div className="lyrics-state">
          {tools}
          <EmptyState icon="waveform" title="Instrumental" description="No lyrics to sing along to — just enjoy the music." />
        </div>
      );
    }
    const offline = !!lyrics?.offline;
    const lookupsOff = !prefs.lyricsOnline;
    return (
      <div className="lyrics-state">
        {tools}
        <EmptyState
          icon="lyrics"
          title={offline ? "You're Offline" : 'No Lyrics Found'}
          description={
            offline
              ? "We couldn't reach the lyrics service. Lyrics you've played before still work offline."
              : lookupsOff
                ? 'Online lyrics are turned off in Settings. Search manually or write your own.'
                : "We couldn't find lyrics for this song. Search with a different title, or write and sync your own."
          }
        >
          {offline ? (
            <button type="button" className="btn btn-filled btn-sm" onClick={() => void api.refresh()}>
              <Icon name="refresh" size={14} /> Try Again
            </button>
          ) : (
            <button type="button" className="btn btn-filled btn-sm" onClick={() => openLyricsSearch()}>
              <Icon name="search" size={14} /> Search Lyrics
            </button>
          )}
          <button type="button" className={`btn btn-sm ${ghostBtn}`} onClick={() => leave(() => navigate('lyrics-editor'))}>
            Write Lyrics
          </button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="lyrics-wrap">
      {tools}
      <div
        ref={scrollerRef}
        className="lyrics-scroller"
        onWheel={markUserScroll}
        onTouchMove={markUserScroll}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse') markUserScroll();
        }}
      >
        <div className={`lyrics ${synced ? '' : 'is-plain'} ${sizeClass}`}>
          {!synced && (
            <div className="lyrics-note">
              <Icon name="info" size={14} />
              <span>These lyrics aren't time-synced.</span>
              <button type="button" className="btn btn-plain btn-sm" onClick={() => leave(() => navigate('lyrics-editor'))}>
                Sync Them
              </button>
            </div>
          )}
          {synced
            ? display.map((line, i) => {
                const isActive = i === active;
                if (line.gap) {
                  return (
                    <div
                      key={`g-${line.time}-${i}`}
                      ref={(el) => {
                        lineRefs.current[i] = el;
                      }}
                      className={`lyrics-gap ${isActive ? 'is-active' : ''}`}
                      aria-hidden
                    >
                      <i />
                      <i />
                      <i />
                    </div>
                  );
                }
                const d = active < 0 ? 2 : Math.abs(i - active);
                const blur = isActive ? 0 : Math.min(d, 4) * (variant === 'immersive' ? 0.45 : 0.3);
                return (
                  <button
                    key={`${line.time}-${i}`}
                    ref={(el) => {
                      lineRefs.current[i] = el;
                    }}
                    type="button"
                    aria-current={isActive ? 'true' : undefined}
                    className={`lyrics-line ${isActive ? 'is-active' : ''} ${i < active ? 'is-past' : ''} ${line.words ? 'has-words' : ''}`}
                    style={{ ['--lyric-blur' as string]: `${blur}px` }}
                    onClick={() => {
                      setDetached(false);
                      void playback.handleSeek(Math.max(0, line.time - api.offsetMs));
                    }}
                  >
                    {isActive && line.words
                      ? line.words.map((w, wi) => (
                          <span key={wi} className="lw">
                            {w.text}
                          </span>
                        ))
                      : line.text}
                  </button>
                );
              })
            : lyrics.plain.map((line, i) => (
                <div key={i} className={`lyrics-line ${line.trim() ? '' : 'is-blank'}`}>
                  {line || ' '}
                </div>
              ))}
          <div className="lyrics-credit">
            {sourceLabel(lyrics)}
            {lyrics.wordSynced ? ' · Word-synced' : synced ? ' · Synced' : ''}
          </div>
        </div>
      </div>
      {synced && detached && active >= 0 && (
        <button
          type="button"
          className="lyrics-return"
          onClick={() => {
            setDetached(false);
            scrollToActive();
          }}
        >
          <Icon name="arrowRight" size={13} strokeWidth={2.2} style={{ transform: 'rotate(90deg)' }} />
          Back to Current Line
        </button>
      )}
    </div>
  );
}
