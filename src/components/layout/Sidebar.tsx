import { useMemo, useState, type DragEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { BrandMark, Icon, type IconName } from '../Icon';
import { IconButton } from '../Controls';
import { PlaylistMosaic } from '../Collections';
import { useMenu } from '../Menu';
import { readTrackDragData, DRAG_MIME } from '../TrackList';
import { modKey } from '../../lib/platform';
import type { NavView, Playlist } from '../../types/library';

const LIBRARY: { view: NavView; icon: IconName; label: string }[] = [
  { view: 'songs', icon: 'note', label: 'Songs' },
  { view: 'albums', icon: 'albums', label: 'Albums' },
  { view: 'artists', icon: 'mic', label: 'Artists' },
  { view: 'playlists', icon: 'playlist', label: 'Playlists' },
];

export function Sidebar() {
  const { route, navigate, library, openSearch, actions, playback } = useApp();
  const { openMenu } = useMenu();
  const [dropId, setDropId] = useState<number | null>(null);

  const trackById = useMemo(() => new Map(library.tracks.map((t) => [t.id, t])), [library.tracks]);

  const coversFor = (pl: Playlist) =>
    (library.playlistTracks[pl.id] ?? []).map((pt) => trackById.get(pt.track_id)?.cover_art_data_url ?? null);

  const isActive = (view: NavView, id?: number) =>
    route.view === view && (id === undefined ? route.id == null || view !== 'playlists' : route.id === id);

  const acceptsTracks = (e: DragEvent) =>
    e.dataTransfer.types.includes(DRAG_MIME) || e.dataTransfer.types.includes('application/json');

  const playlistMenu = (pl: Playlist) => {
    const ids = (library.playlistTracks[pl.id] ?? []).map((pt) => pt.track_id);
    return [
      { label: 'Play', icon: 'play' as const, disabled: ids.length === 0, onSelect: () => actions.playList(ids, 0) },
      { label: 'Shuffle', icon: 'shuffle' as const, disabled: ids.length === 0, onSelect: () => actions.shuffleList(ids) },
      { label: 'Play Next', icon: 'queue' as const, disabled: ids.length === 0, onSelect: () => actions.playNext(ids) },
      { separator: true },
      {
        label: 'Add Current Song',
        icon: 'plus' as const,
        disabled: !playback.currentTrack,
        onSelect: () => playback.currentTrack && actions.addToPlaylist(pl, [playback.currentTrack.id]),
      },
      { separator: true },
      { label: 'Delete Playlist…', icon: 'trash' as const, danger: true, onSelect: () => actions.deletePlaylist(pl) },
    ];
  };

  return (
    <aside className="sidebar glass" aria-label="Sidebar">
      <div className="sidebar-top" data-tauri-drag-region>
        <div className="brand">
          <BrandMark size={26} />
          <span className="brand-name">
            Athu <span>Music</span>
          </span>
        </div>
      </div>

      <button type="button" className="sidebar-search" onClick={openSearch} aria-label="Search" data-tip-pos="bottom">
        <Icon name="search" size={15} />
        <span>Search</span>
        <span className="kbd">{modKey === '⌘' ? '⌘K' : 'Ctrl K'}</span>
      </button>

      <nav className="sidebar-nav">
        <button
          type="button"
          className={`nav-item ${isActive('home') ? 'is-active' : ''}`}
          onClick={() => navigate('home')}
          aria-current={isActive('home') ? 'page' : undefined}
          title="Home"
        >
          <Icon name="home" size={19} />
          <span className="nav-label">Home</span>
        </button>

        <div className="nav-section">Library</div>
        {LIBRARY.map((item) => (
          <button
            key={item.view}
            type="button"
            className={`nav-item ${isActive(item.view) ? 'is-active' : ''}`}
            onClick={() => navigate(item.view)}
            aria-current={isActive(item.view) ? 'page' : undefined}
            title={item.label}
          >
            <Icon name={item.icon} size={19} />
            <span className="nav-label">{item.label}</span>
            <span className="nav-meta">
              {item.view === 'songs'
                ? library.tracks.length || ''
                : item.view === 'albums'
                  ? library.albums.length || ''
                  : item.view === 'artists'
                    ? library.artists.length || ''
                    : ''}
            </span>
          </button>
        ))}

        <div className="nav-section">
          <span>Playlists</span>
          <IconButton icon="plus" label="New Playlist" size="sm" iconSize={15} noTip onClick={() => actions.newPlaylist()} />
        </div>
        <div className="nav-playlists">
          {library.playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              className={`nav-item ${isActive('playlists', pl.id) ? 'is-active' : ''} ${dropId === pl.id ? 'is-drop' : ''}`}
              onClick={() => navigate('playlists', pl.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                openMenu(playlistMenu(pl), { clientX: e.clientX, clientY: e.clientY });
              }}
              onDragOver={(e) => {
                if (!acceptsTracks(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                if (dropId !== pl.id) setDropId(pl.id);
              }}
              onDragLeave={() => setDropId((d) => (d === pl.id ? null : d))}
              onDrop={(e) => {
                e.preventDefault();
                setDropId(null);
                const ids = readTrackDragData(e);
                if (ids?.length) actions.addToPlaylist(pl, ids);
              }}
              title={pl.name}
            >
              <PlaylistMosaic covers={coversFor(pl)} name={pl.name} size={22} radius={6} className="nav-playlist-art" />
              <span className="nav-label">{pl.name}</span>
            </button>
          ))}
          {library.playlists.length === 0 && (
            <button type="button" className="nav-item" onClick={() => actions.newPlaylist()} style={{ color: 'var(--label-2)' }}>
              <Icon name="plus" size={18} />
              <span className="nav-label">New Playlist</span>
            </button>
          )}
        </div>
      </nav>

      <div className="sidebar-foot">
        <button
          type="button"
          className={`nav-item ${isActive('settings') ? 'is-active' : ''}`}
          onClick={() => navigate('settings')}
          title="Settings"
        >
          <Icon name="gear" size={19} />
          <span className="nav-label">Settings</span>
        </button>
      </div>
    </aside>
  );
}
