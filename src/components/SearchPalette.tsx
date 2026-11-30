import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../app/AppContext';
import { Artwork } from './Artwork';
import { ArtistAvatar } from './ArtistAvatar';
import { PlaylistMosaic } from './Collections';
import { Icon } from './Icon';
import type { Album, Artist, Playlist, Track } from '../types/library';

const RECENT_KEY = 'athu-recent-searches';

type Result =
  | { kind: 'track'; item: Track }
  | { kind: 'album'; item: Album }
  | { kind: 'artist'; item: Artist }
  | { kind: 'playlist'; item: Playlist };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Score: prefix matches beat word-prefix beat substring. */
function score(text: string, q: string): number {
  const t = norm(text);
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.split(/[\s\-–—()&,.]+/).some((w) => w.startsWith(q))) return 60;
  if (t.includes(q)) return 40;
  return 0;
}

/** Mounted fresh on every open, so the query and selection always start clean. */
export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <PaletteInner onClose={onClose} />;
}

function PaletteInner({ onClose }: { onClose: () => void }) {
  const { library, actions, navigate } = useApp();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    } catch {
      return [];
    }
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const q = norm(query.trim());

  const results = useMemo(() => {
    if (q.length < 1) return { top: null as Result | null, tracks: [] as Track[], albums: [] as Album[], artists: [] as Artist[], playlists: [] as Playlist[] };
    const rank = <T,>(items: T[], fields: (x: T) => string[], limit: number) =>
      items
        .map((x) => ({ x, s: Math.max(...fields(x).map((f, i) => score(f, q) - i * 8)) }))
        .filter((r) => r.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, limit);
    const artists = rank(library.artists, (a) => [a.name], 4);
    const albums = rank(library.albums, (a) => [a.title, a.artist], 5);
    const tracks = rank(library.tracks, (t) => [t.title, t.artist, t.album], 8);
    const playlists = rank(library.playlists, (p) => [p.name], 3);
    const candidates: { r: Result; s: number }[] = [
      ...artists.slice(0, 1).map((a) => ({ r: { kind: 'artist', item: a.x } as Result, s: a.s + 6 })),
      ...albums.slice(0, 1).map((a) => ({ r: { kind: 'album', item: a.x } as Result, s: a.s + 3 })),
      ...tracks.slice(0, 1).map((a) => ({ r: { kind: 'track', item: a.x } as Result, s: a.s })),
      ...playlists.slice(0, 1).map((a) => ({ r: { kind: 'playlist', item: a.x } as Result, s: a.s + 2 })),
    ].sort((a, b) => b.s - a.s);
    const top = candidates[0]?.r ?? null;
    const notTop = <T extends { id: number }>(kind: Result['kind'], list: { x: T }[]) =>
      list.map((r) => r.x).filter((x) => !(top && top.kind === kind && top.item.id === x.id));
    return {
      top,
      tracks: notTop('track', tracks),
      albums: notTop('album', albums),
      artists: notTop('artist', artists),
      playlists: notTop('playlist', playlists),
    };
  }, [q, library.artists, library.albums, library.tracks, library.playlists]);

  const flat: Result[] = useMemo(() => {
    const list: Result[] = [];
    if (results.top) list.push(results.top);
    results.tracks.forEach((item) => list.push({ kind: 'track', item }));
    results.albums.forEach((item) => list.push({ kind: 'album', item }));
    results.artists.forEach((item) => list.push({ kind: 'artist', item }));
    results.playlists.forEach((item) => list.push({ kind: 'playlist', item }));
    return list;
  }, [results]);

  useEffect(() => setActive(0), [q]);

  useEffect(() => {
    bodyRef.current?.querySelector<HTMLElement>(`[data-ri="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const remember = () => {
    const v = query.trim();
    if (!v) return;
    const next = [v, ...recent.filter((s) => s.toLowerCase() !== v.toLowerCase())].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* no-op */
    }
  };

  const choose = (r: Result) => {
    remember();
    onClose();
    if (r.kind === 'track') {
      const ids = [r.item.id, ...results.tracks.filter((t) => t.id !== r.item.id).map((t) => t.id)];
      actions.playList(ids, 0);
    } else if (r.kind === 'album') navigate('albums', r.item.id);
    else if (r.kind === 'artist') navigate('artists', r.item.id);
    else navigate('playlists', r.item.id);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (query) setQuery('');
      else onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(flat.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = flat[active];
      if (r) choose(r);
    }
  };

  let ri = -1;
  const row = (r: Result, top = false) => {
    ri += 1;
    const idx = ri;
    const kindLabel = { track: 'Song', album: 'Album', artist: 'Artist', playlist: 'Playlist' }[r.kind];
    let art: React.ReactNode;
    let title = '';
    let sub = '';
    if (r.kind === 'track') {
      art = <Artwork src={r.item.cover_art_data_url} seed={r.item.album} radius={top ? 10 : 8} />;
      title = r.item.title;
      sub = `${r.item.artist} · ${r.item.album}`;
    } else if (r.kind === 'album') {
      art = <Artwork src={r.item.cover_art_data_url} seed={r.item.title} radius={top ? 10 : 8} icon="albums" />;
      title = r.item.title;
      sub = r.item.artist;
    } else if (r.kind === 'artist') {
      art = <ArtistAvatar name={r.item.name} />;
      title = r.item.name;
      sub = `${r.item.album_count} albums · ${r.item.track_count} songs`;
    } else {
      const covers = (library.playlistTracks[r.item.id] ?? []).map(
        (pt) => library.tracks.find((t) => t.id === pt.track_id)?.cover_art_data_url ?? null,
      );
      art = <PlaylistMosaic covers={covers} name={r.item.name} size={top ? 56 : 38} radius={top ? 10 : 8} />;
      title = r.item.name;
      sub = `${r.item.track_count} songs`;
    }
    return (
      <button
        key={`${r.kind}-${r.item.id}-${top ? 't' : ''}`}
        type="button"
        data-ri={idx}
        className={`palette-item ${top ? 'palette-top' : ''} ${active === idx ? 'is-active' : ''}`}
        onMouseMove={() => active !== idx && setActive(idx)}
        onClick={() => choose(r)}
      >
        {art}
        <div className="tl-main" style={{ flex: 1 }}>
          <span className="tl-title truncate">{title}</span>
          <span className="tl-sub truncate">{sub}</span>
        </div>
        <span className="palette-kind">{active === idx ? (r.kind === 'track' ? 'Play ↵' : 'Open ↵') : kindLabel}</span>
      </button>
    );
  };

  const hasResults = flat.length > 0;

  return createPortal(
    <div
      className="palette-scrim"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKeyDown}>
        <div className="palette-input">
          <Icon name="search" size={20} />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, albums, artists, playlists"
            spellCheck={false}
            aria-label="Search library"
          />
          {query && (
            <button type="button" aria-label="Clear" onClick={() => setQuery('')} style={{ display: 'grid', color: 'var(--label-3)' }}>
              <Icon name="close" size={15} strokeWidth={2.2} />
            </button>
          )}
        </div>
        <div className="palette-body" ref={bodyRef}>
          {!q && (
            <>
              {recent.length > 0 && (
                <>
                  <div className="palette-section" style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Recent Searches</span>
                    <button
                      type="button"
                      style={{ color: 'var(--accent-text)', font: 'inherit' }}
                      onClick={() => {
                        setRecent([]);
                        try {
                          localStorage.removeItem(RECENT_KEY);
                        } catch {
                          /* no-op */
                        }
                      }}
                    >
                      Clear
                    </button>
                  </div>
                  <div className="recent-chips">
                    {recent.map((s) => (
                      <button key={s} type="button" className="chip" onClick={() => setQuery(s)}>
                        <Icon name="clock" size={12} />
                        {s}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="palette-empty">
                Search across {library.tracks.length.toLocaleString()} songs, {library.albums.length.toLocaleString()} albums and{' '}
                {library.artists.length.toLocaleString()} artists.
              </div>
            </>
          )}
          {q && !hasResults && <div className="palette-empty">No results for “{query.trim()}”</div>}
          {results.top && (
            <>
              <div className="palette-section">Top Result</div>
              {row(results.top, true)}
            </>
          )}
          {results.tracks.length > 0 && (
            <>
              <div className="palette-section">Songs</div>
              {results.tracks.map((item) => row({ kind: 'track', item }))}
            </>
          )}
          {results.albums.length > 0 && (
            <>
              <div className="palette-section">Albums</div>
              {results.albums.map((item) => row({ kind: 'album', item }))}
            </>
          )}
          {results.artists.length > 0 && (
            <>
              <div className="palette-section">Artists</div>
              {results.artists.map((item) => row({ kind: 'artist', item }))}
            </>
          )}
          {results.playlists.length > 0 && (
            <>
              <div className="palette-section">Playlists</div>
              {results.playlists.map((item) => row({ kind: 'playlist', item }))}
            </>
          )}
        </div>
        <div className="palette-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> Navigate
          </span>
          <span>
            <kbd>↵</kbd> Open
          </span>
          <span>
            <kbd>esc</kbd> Close
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
