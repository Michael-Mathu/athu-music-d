import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppContext, type AppActions, type AppContextValue } from './app/AppContext';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { Inspector } from './components/layout/Inspector';
import { PlayerBar } from './components/layout/PlayerBar';
import { Sidebar } from './components/layout/Sidebar';
import { Toolbar } from './components/layout/Toolbar';
import { WindowControls } from './components/layout/WindowControls';
import { ConfirmDialog, PromptDialog } from './components/Dialog';
import { MenuProvider, type MenuItem } from './components/Menu';
import { SearchPalette } from './components/SearchPalette';
import { ToastProvider, useToast } from './components/Toast';
import { useArtworkPalette } from './hooks/useArtworkPalette';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useLibrary } from './hooks/useLibrary';
import { useLyrics } from './hooks/useLyrics';
import { LyricsSearchDialog } from './components/LyricsSearch';
import type { LyricsCandidate } from './lib/lyrics';
import { PlaybackClockProvider } from './lib/clock';
import { accentFromPalette, onAccentFor } from './lib/color';
import { PreferencesProvider, usePreferences } from './lib/preferences';
import { openDirectory } from './lib/tauri';
import { usePlayback } from './lib/usePlayback';
import { appWindow } from './lib/window';
import { Albums } from './views/Albums';
import { Artists } from './views/Artists';
import { Home } from './views/Home';
import { LyricsEditor } from './views/LyricsEditor';
import { NowPlayingFullscreen } from './views/NowPlayingFullscreen';
import { Playlists } from './views/Playlists';
import { Settings } from './views/Settings';
import { SmartPlaylistDialog } from './views/SmartPlaylistDialog';
import { Songs } from './views/Songs';
import type { InspectorTab, NavView, Playlist, Route, Track } from './types/library';

const INSPECTOR_KEY = 'athu-inspector';

function useWindowWidth() {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setWidth(window.innerWidth));
    };
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', on);
    };
  }, []);
  return width;
}

const sameRoute = (a: Route, b: Route) => a.view === b.view && (a.id ?? null) === (b.id ?? null);

function Shell() {
  const { prefs, setPref, resolvedMode } = usePreferences();
  const library = useLibrary();
  const { playback, positionStore } = usePlayback({ tracks: library.tracks, loadLibrary: library.loadLibrary });
  const { toast, update } = useToast();
  const palette = useArtworkPalette(playback.currentTrack?.cover_art_data_url);
  const width = useWindowWidth();

  /* ---------- Lyrics engine ---------- */
  const nextTrackId = playback.queueTrackIds[playback.queueIndex + 1];
  const nextTrack = useMemo(() => library.tracks.find((t) => t.id === nextTrackId) ?? null, [library.tracks, nextTrackId]);
  const lyrics = useLyrics({
    track: playback.currentTrack,
    nextTrack,
    network: prefs.lyricsOnline,
    saveFiles: prefs.lyricsSaveFiles,
  });
  const [lyricsSearch, setLyricsSearch] = useState<{ track: Track; onPick?: (c: LyricsCandidate) => void } | null>(null);
  const lyricsRef = useRef(lyrics);
  lyricsRef.current = lyrics;
  const openLyricsSearch = useCallback((opts: { track?: Track; onPick?: (c: LyricsCandidate) => void } = {}) => {
    const track = opts.track ?? playbackRef.current.currentTrack;
    if (track) setLyricsSearch({ track, onPick: opts.onPick });
  }, []);

  /* ---------- Adaptive accent ---------- */
  useEffect(() => {
    const artAccent = prefs.adaptiveAccent && palette ? accentFromPalette(palette, resolvedMode) : null;
    const accent = artAccent ?? prefs.accent;
    const root = document.documentElement;
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--on-accent', onAccentFor(accent));
  }, [palette, prefs.adaptiveAccent, prefs.accent, resolvedMode]);

  /* ---------- Navigation with history + scroll restoration ---------- */
  const [nav, setNav] = useState<{ stack: Route[]; index: number }>({ stack: [{ view: 'home' }], index: 0 });
  const navRef = useRef(nav);
  navRef.current = nav;
  const scrollMemo = useRef<number[]>([0]);
  const pendingScroll = useRef<number | null>(null);
  const [scrollEl, setScrollEl] = useState<HTMLDivElement | null>(null);
  const scrollElRef = useRef<HTMLDivElement | null>(null);
  scrollElRef.current = scrollEl;
  const route = nav.stack[nav.index];

  const navigate = useCallback((view: NavView, id: number | null = null) => {
    const prev = navRef.current;
    const target: Route = { view, id };
    if (sameRoute(prev.stack[prev.index], target)) {
      scrollElRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    scrollMemo.current[prev.index] = scrollElRef.current?.scrollTop ?? 0;
    const stack = [...prev.stack.slice(0, prev.index + 1), target].slice(-60);
    scrollMemo.current = scrollMemo.current.slice(0, prev.index + 1).slice(-59);
    pendingScroll.current = 0;
    setNav({ stack, index: stack.length - 1 });
  }, []);

  const go = useCallback((delta: -1 | 1) => {
    const prev = navRef.current;
    const nextIndex = prev.index + delta;
    if (nextIndex < 0 || nextIndex >= prev.stack.length) return;
    scrollMemo.current[prev.index] = scrollElRef.current?.scrollTop ?? 0;
    pendingScroll.current = scrollMemo.current[nextIndex] ?? 0;
    setNav({ ...prev, index: nextIndex });
  }, []);
  const back = useCallback(() => go(-1), [go]);
  const forward = useCallback(() => go(1), [go]);

  useLayoutEffect(() => {
    const el = scrollElRef.current;
    const target = pendingScroll.current;
    if (!el || target === null) return;
    pendingScroll.current = null;
    el.scrollTop = target;
    if (target > 0) requestAnimationFrame(() => (el.scrollTop = target));
  }, [nav]);

  const [scrolled, setScrolled] = useState(false);
  const onScroll = useCallback(() => {
    const s = (scrollElRef.current?.scrollTop ?? 0) > 24;
    setScrolled((prev) => (prev === s ? prev : s));
  }, []);
  useEffect(() => onScroll(), [nav, onScroll]);

  /* ---------- Panels & overlays ---------- */
  const [inspector, setInspectorState] = useState<InspectorTab | null>(() => {
    try {
      const v = localStorage.getItem(INSPECTOR_KEY);
      return v === 'lyrics' || v === 'queue' ? v : null;
    } catch {
      return null;
    }
  });
  const setInspector = useCallback((tab: InspectorTab | null) => {
    setInspectorState(tab);
    try {
      if (tab) localStorage.setItem(INSPECTOR_KEY, tab);
      else localStorage.removeItem(INSPECTOR_KEY);
    } catch {
      /* no-op */
    }
  }, []);
  const toggleInspector = useCallback(
    (tab: InspectorTab) => setInspector(inspectorRef.current === tab ? null : tab),
    [setInspector],
  );
  const inspectorRef = useRef(inspector);
  inspectorRef.current = inspector;

  const [searchOpen, setSearchOpen] = useState(false);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [newPlaylist, setNewPlaylist] = useState<{ open: boolean; seed: number[] }>({ open: false, seed: [] });
  const [smartOpen, setSmartOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Playlist | null>(null);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const openNowPlaying = useCallback(() => {
    if (playbackRef.current.currentTrack) setNowPlayingOpen(true);
  }, []);
  const playbackRef = useRef(playback);
  playbackRef.current = playback;
  const libraryRef = useRef(library);
  libraryRef.current = library;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  /* ---------- Actions ---------- */
  const actions = useMemo<AppActions>(() => {
    const pb = () => playbackRef.current;
    const lib = () => libraryRef.current;
    const titleOf = (ids: number[]) => {
      if (ids.length !== 1) return `${ids.length} songs`;
      const t = lib().tracks.find((x) => x.id === ids[0]);
      return t ? `“${t.title}”` : '1 song';
    };

    const scan = async (path: string) => {
      const id = toast(`Scanning ${path}…`, { icon: 'spinner', duration: 0 });
      try {
        await lib().scanFolder(path);
        update(id, 'Library updated', { icon: 'check' });
      } catch (err) {
        console.error(err);
        update(id, "Couldn't scan that folder", { icon: 'info', duration: 4000 });
      }
    };

    const a: AppActions = {
      playList: (ids, start = 0, opts) => void pb().playFromList(ids, start, opts),
      shuffleList: (ids) => void pb().playFromList(ids, -1, { shuffle: true }),
      playNext: (ids) => {
        if (!ids.length) return;
        if (!pb().currentTrack) return void pb().playFromList(ids, 0);
        [...ids].reverse().forEach((id) => pb().handlePlayNext(id));
        toast(`${titleOf(ids)} will play next`, { icon: 'queue' });
      },
      addToQueue: (ids) => {
        if (!ids.length) return;
        if (!pb().currentTrack) return void pb().playFromList(ids, 0);
        pb().addManyToQueue(ids);
        toast(`Added ${titleOf(ids)} to Up Next`, { icon: 'plus' });
      },
      addToPlaylist: (pl, ids) => {
        if (!ids.length) return;
        void lib()
          .addManyToPlaylist(pl.id, ids)
          .then(() =>
            toast(`Added ${titleOf(ids)} to “${pl.name}”`, {
              icon: 'playlist',
              action: { label: 'View', onClick: () => navigate('playlists', pl.id) },
            }),
          )
          .catch(() => toast("Couldn't add to playlist", { icon: 'info' }));
      },
      newPlaylist: (seed = []) => setNewPlaylist({ open: true, seed }),
      newSmartPlaylist: () => setSmartOpen(true),
      deletePlaylist: (pl) => setToDelete(pl),
      showAlbum: (albumId) => {
        if (albumId != null) navigate('albums', albumId);
      },
      showArtist: (artistId) => {
        if (artistId != null) navigate('artists', artistId);
      },
      showArtistByName: (name) => {
        const artist = lib().artists.find((x) => x.name === name);
        if (artist) navigate('artists', artist.id);
      },
      findLyrics: (track: Track) => openLyricsSearch({ track }),
      chooseFolderAndScan: () => {
        void openDirectory().then((path) => {
          if (!path) return;
          setPref('musicFolder', path);
          void scan(path);
        });
      },
      rescan: () => {
        const folder = prefsRef.current.musicFolder;
        if (folder) void scan(folder);
        else a.chooseFolderAndScan();
      },
      trackMenu: (tracks, opts = {}) => {
        const ids = tracks.map((t) => t.id);
        const one = tracks.length === 1 ? tracks[0] : null;
        const playlists = lib().playlists;
        const items: MenuItem[] = [
          {
            label: one ? 'Play' : `Play ${tracks.length} Songs`,
            icon: 'play',
            onSelect: () => (opts.list ? a.playList(opts.list.ids, opts.list.index) : a.playList(ids, 0)),
          },
          { label: 'Play Next', icon: 'queue', onSelect: () => a.playNext(ids) },
          { label: 'Add to Queue', icon: 'plus', onSelect: () => a.addToQueue(ids) },
          { separator: true },
          {
            label: 'Add to Playlist',
            icon: 'playlist',
            submenu: [
              { label: 'New Playlist…', icon: 'plus', onSelect: () => a.newPlaylist(ids) },
              ...(playlists.length ? [{ separator: true } as MenuItem] : []),
              ...playlists.map((pl) => ({ label: pl.name, onSelect: () => a.addToPlaylist(pl, ids) })),
            ],
          },
        ];
        if (one) {
          items.push(
            { separator: true },
            { label: 'Go to Album', icon: 'albums', disabled: one.album_id == null, onSelect: () => a.showAlbum(one.album_id) },
            { label: 'Go to Artist', icon: 'mic', disabled: one.artist_id == null, onSelect: () => a.showArtist(one.artist_id) },
            { separator: true },
            { label: 'Search Lyrics…', icon: 'lyrics', onSelect: () => a.findLyrics(one) },
          );
          if (pb().currentTrackId === one.id) {
            items.push({ label: 'Edit Lyrics…', icon: 'pencil', onSelect: () => navigate('lyrics-editor') });
          }
        }
        if (opts.extra?.length) items.push(...opts.extra);
        return items;
      },
    };
    return a;
  }, [toast, update, navigate, setPref, openLyricsSearch]);

  /* ---------- Keyboard ---------- */
  useKeyboardShortcuts({
    playPause: () => void playback.handleTogglePlayback(),
    next: () => void playback.handleSkip(1),
    previous: () => void playback.handleSkip(-1),
    seekBy: (d) => {
      const t = playback.currentTrack;
      if (!t) return;
      void playback.handleSeek(Math.min(Math.max(0, playback.getPositionMs() + d), t.duration * 1000 - 500));
    },
    volumeBy: (d) => playback.setVolume((v) => Math.round(Math.min(1, Math.max(0, v + d)) * 100) / 100),
    search: () => setSearchOpen((o) => !o),
    toggleLyrics: () => toggleInspector('lyrics'),
    toggleQueue: () => toggleInspector('queue'),
    fullscreenPlayer: () => (nowPlayingOpen ? setNowPlayingOpen(false) : openNowPlaying()),
    lyricsEditor: () => navigate('lyrics-editor'),
    navigate: (v) => navigate(v),
    back,
    forward,
  });

  /* ---------- Window title follows the song (taskbar / dock / alt-tab) ---------- */
  const titleTrack = playback.currentTrack;
  useEffect(() => {
    void appWindow.setTitle(titleTrack ? `${titleTrack.title} — ${titleTrack.artist}` : 'Athu Music');
  }, [titleTrack?.id, titleTrack?.title, titleTrack?.artist]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- Desktop polish: no browser context menu in production ---------- */
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
    };
    window.addEventListener('contextmenu', h);
    return () => window.removeEventListener('contextmenu', h);
  }, []);

  /* ---------- Context value ---------- */
  const ctx = useMemo<AppContextValue>(
    () => ({
      library,
      playback,
      route,
      navigate,
      back,
      forward,
      canBack: nav.index > 0,
      canForward: nav.index < nav.stack.length - 1,
      scrollEl,
      inspector,
      setInspector,
      toggleInspector,
      openSearch,
      openNowPlaying,
      palette,
      actions,
      lyrics,
      openLyricsSearch,
    }),
    [library, playback, route, navigate, back, forward, nav, scrollEl, inspector, setInspector, toggleInspector, openSearch, openNowPlaying, palette, actions, lyrics, openLyricsSearch],
  );

  const title = useMemo(() => {
    switch (route.view) {
      case 'home':
        return 'Home';
      case 'songs':
        return 'Songs';
      case 'albums':
        return route.id ? library.albums.find((a) => a.id === route.id)?.title ?? 'Album' : 'Albums';
      case 'artists':
        return route.id ? library.artists.find((a) => a.id === route.id)?.name ?? 'Artist' : 'Artists';
      case 'playlists':
        return route.id ? library.playlists.find((p) => p.id === route.id)?.name ?? 'Playlist' : 'Playlists';
      case 'settings':
        return 'Settings';
      case 'lyrics-editor':
        return 'Lyrics Editor';
      default:
        return '';
    }
  }, [route, library.albums, library.artists, library.playlists]);

  const view = (() => {
    switch (route.view) {
      case 'home':
        return <Home />;
      case 'songs':
        return <Songs />;
      case 'albums':
        return <Albums />;
      case 'artists':
        return <Artists />;
      case 'playlists':
        return <Playlists />;
      case 'settings':
        return <Settings />;
      case 'lyrics-editor':
        return <LyricsEditor />;
      default:
        return null;
    }
  })();

  const compact = width < 880 || prefs.sidebarCollapsed;
  const narrow = width < 1200;

  return (
    <AppContext.Provider value={ctx}>
      <PlaybackClockProvider
        store={positionStore}
        playing={playback.isPlaying}
        durationMs={(playback.currentTrack?.duration ?? 0) * 1000}
        trackKey={playback.currentTrackId}
      >
        <AmbientBackground palette={palette} mode={resolvedMode} enabled={prefs.ambient} />
        <div className={['app', compact ? 'is-compact' : '', narrow ? 'is-narrow' : '', inspector ? 'inspector-open' : ''].join(' ')}>
          <Sidebar />
          <main className="main">
            <Toolbar title={title} scrolled={scrolled} sidebarCollapsed={compact} onToggleSidebar={width < 880 ? undefined : () => setPref('sidebarCollapsed', !prefs.sidebarCollapsed)} />
            <div className="main-scroll" ref={setScrollEl} onScroll={onScroll}>
              <div key={`${route.view}:${route.id ?? ''}`} style={{ minHeight: '100%' }}>
                {view}
              </div>
            </div>
            <PlayerBar />
          </main>
          <Inspector />
        </div>
        <WindowControls />
        <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
        <NowPlayingFullscreen open={nowPlayingOpen} onClose={() => setNowPlayingOpen(false)} />

        <PromptDialog
          open={newPlaylist.open}
          onClose={() => setNewPlaylist({ open: false, seed: [] })}
          title="New Playlist"
          description={newPlaylist.seed.length ? `It will start with ${newPlaylist.seed.length === 1 ? '1 song' : `${newPlaylist.seed.length} songs`}.` : 'Give your playlist a name.'}
          placeholder="Playlist name"
          onSubmit={(name) => {
            const seed = newPlaylist.seed;
            void library
              .createPlaylist(name)
              .then(async (pl) => {
                if (seed.length) {
                  await library.addManyToPlaylist(pl.id, seed);
                  toast(`Created “${pl.name}”`, { icon: 'playlist', action: { label: 'View', onClick: () => navigate('playlists', pl.id) } });
                } else {
                  navigate('playlists', pl.id);
                }
              })
              .catch(() => toast("Couldn't create playlist", { icon: 'info' }));
          }}
        />
        <SmartPlaylistDialog
          open={smartOpen}
          onClose={() => setSmartOpen(false)}
          tracks={library.tracks}
          onCreate={(name, ids) => {
            void library
              .createPlaylist(name)
              .then(async (pl) => {
                await library.addManyToPlaylist(pl.id, ids);
                navigate('playlists', pl.id);
                toast(`Created “${pl.name}” with ${ids.length} songs`, { icon: 'sparkles' });
              })
              .catch(() => toast("Couldn't create playlist", { icon: 'info' }));
          }}
        />
        <LyricsSearchDialog
          open={!!lyricsSearch}
          track={lyricsSearch?.track ?? null}
          onClose={() => setLyricsSearch(null)}
          onPick={(c) => {
            const target = lyricsSearch;
            if (!target) return;
            if (target.onPick) target.onPick(c);
            else
              void lyricsRef.current
                .applyCandidate(c, target.track)
                .then(() => toast(`Lyrics updated for “${target.track.title}”`, { icon: 'lyrics' }));
          }}
        />
        <ConfirmDialog
          open={!!toDelete}
          onClose={() => setToDelete(null)}
          title={`Delete “${toDelete?.name ?? ''}”?`}
          description="This removes the playlist. The songs stay in your library."
          confirmLabel="Delete Playlist"
          onConfirm={() => {
            const pl = toDelete;
            if (!pl) return;
            void library
              .deletePlaylist(pl.id)
              .then(() => {
                const cur = navRef.current.stack[navRef.current.index];
                if (cur.view === 'playlists' && cur.id === pl.id) navigate('playlists');
                toast(`Deleted “${pl.name}”`, { icon: 'trash' });
              })
              .catch(() => toast("Couldn't delete playlist", { icon: 'info' }));
          }}
        />
      </PlaybackClockProvider>
    </AppContext.Provider>
  );
}

export default function App() {
  return (
    <PreferencesProvider>
      <ToastProvider>
        <MenuProvider>
          <Shell />
        </MenuProvider>
      </ToastProvider>
    </PreferencesProvider>
  );
}
