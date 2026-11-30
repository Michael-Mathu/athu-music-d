import { useMemo, useState } from 'react';
import { useApp } from '../app/AppContext';
import { MediaCard, PageHeader, PlaylistMosaic } from '../components/Collections';
import { EmptyState, IconButton } from '../components/Controls';
import { Icon } from '../components/Icon';
import { useMenu, type MenuItem } from '../components/Menu';
import { readTrackDragData, TrackList } from '../components/TrackList';
import { useArtworkPalette } from '../hooks/useArtworkPalette';
import { ambientFromPalette } from '../lib/color';
import { usePreferences } from '../lib/preferences';
import { formatTotalDuration, plural } from '../lib/format';
import type { Playlist, Track } from '../types/library';

export function Playlists() {
  const { route } = useApp();
  return route.id ? <PlaylistDetail playlistId={route.id} /> : <PlaylistGrid />;
}

function usePlaylistData() {
  const { library } = useApp();
  const trackById = useMemo(() => new Map(library.tracks.map((t) => [t.id, t])), [library.tracks]);
  const tracksOf = (pl: Playlist): Track[] =>
    (library.playlistTracks[pl.id] ?? [])
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((pt) => trackById.get(pt.track_id))
      .filter((t): t is Track => !!t);
  return { trackById, tracksOf };
}

function usePlaylistMenu() {
  const { actions, playback } = useApp();
  const { tracksOf } = usePlaylistData();
  return (pl: Playlist): MenuItem[] => {
    const ids = tracksOf(pl).map((t) => t.id);
    return [
      { label: 'Play', icon: 'play', disabled: !ids.length, onSelect: () => actions.playList(ids, 0) },
      { label: 'Shuffle', icon: 'shuffle', disabled: !ids.length, onSelect: () => actions.shuffleList(ids) },
      { separator: true },
      { label: 'Play Next', icon: 'queue', disabled: !ids.length, onSelect: () => actions.playNext(ids) },
      { label: 'Add to Queue', icon: 'plus', disabled: !ids.length, onSelect: () => actions.addToQueue(ids) },
      {
        label: 'Add Current Song',
        icon: 'note',
        disabled: !playback.currentTrack,
        onSelect: () => playback.currentTrack && actions.addToPlaylist(pl, [playback.currentTrack.id]),
      },
      { separator: true },
      { label: 'Delete Playlist…', icon: 'trash', danger: true, onSelect: () => actions.deletePlaylist(pl) },
    ];
  };
}

function PlaylistGrid() {
  const { library, navigate, actions } = useApp();
  const { tracksOf } = usePlaylistData();
  const menuFor = usePlaylistMenu();

  return (
    <div className="page view-enter">
      <PageHeader title="Playlists" subtitle={plural(library.playlists.length, 'playlist')}>
        <button type="button" className="btn btn-gray" onClick={actions.newSmartPlaylist}>
          <Icon name="sparkles" size={16} /> Smart Playlist
        </button>
        <button type="button" className="btn btn-filled" onClick={() => actions.newPlaylist()}>
          <Icon name="plus" size={16} /> New Playlist
        </button>
      </PageHeader>

      {library.playlists.length === 0 ? (
        <EmptyState icon="playlist" title="No Playlists Yet" description="Collect your favorite songs in one place. Tip: drag songs onto a playlist in the sidebar.">
          <button type="button" className="btn btn-filled" onClick={() => actions.newPlaylist()}>
            <Icon name="plus" size={16} /> New Playlist
          </button>
          <button type="button" className="btn btn-gray" onClick={actions.newSmartPlaylist}>
            <Icon name="sparkles" size={16} /> Smart Playlist
          </button>
        </EmptyState>
      ) : (
        <div className="card-grid">
          <div className="card" role="button" tabIndex={0} onClick={() => actions.newPlaylist()} onKeyDown={(e) => e.key === 'Enter' && actions.newPlaylist()}>
            <div className="card-art">
              <div className="card-new">
                <Icon name="plus" size={36} strokeWidth={1.5} />
              </div>
            </div>
            <div className="card-title">New Playlist</div>
            <div className="card-sub">Start a fresh collection</div>
          </div>
          {library.playlists.map((pl, i) => {
            const items = tracksOf(pl);
            const ids = items.map((t) => t.id);
            return (
              <MediaCard
                key={pl.id}
                delay={Math.min(i, 12) * 25}
                title={pl.name}
                subtitle={`${plural(items.length, 'song')}${items.length ? ` · ${formatTotalDuration(items.reduce((s, t) => s + t.duration, 0))}` : ''}`}
                art={<PlaylistMosaic covers={items.map((t) => t.cover_art_data_url)} name={pl.name} />}
                onOpen={() => navigate('playlists', pl.id)}
                onPlay={ids.length ? () => actions.playList(ids, 0) : undefined}
                menu={() => menuFor(pl)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function PlaylistDetail({ playlistId }: { playlistId: number }) {
  const { library, actions, navigate, playback } = useApp();
  const { resolvedMode } = usePreferences();
  const { openMenu } = useMenu();
  const { tracksOf } = usePlaylistData();
  const menuFor = usePlaylistMenu();
  const [dropping, setDropping] = useState(false);

  const playlist = library.playlists.find((p) => p.id === playlistId);
  const tracks = useMemo(() => (playlist ? tracksOf(playlist) : []), [playlist, library.playlistTracks, library.tracks]); // eslint-disable-line react-hooks/exhaustive-deps
  const ids = tracks.map((t) => t.id);
  const covers = tracks.map((t) => t.cover_art_data_url);
  const palette = useArtworkPalette(covers.find(Boolean));
  const hero = palette ? ambientFromPalette(palette, resolvedMode) : null;
  const total = tracks.reduce((s, t) => s + t.duration, 0);
  const isThisPlaying =
    !!playback.currentTrackId && ids.includes(playback.currentTrackId) && playback.queueTrackIds.length === ids.length;

  if (!playlist) {
    return (
      <div className="page">
        <EmptyState icon="playlist" title="Playlist Not Found" description="It may have been deleted.">
          <button type="button" className="btn btn-gray" onClick={() => navigate('playlists')}>
            Back to Playlists
          </button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div
      className="page view-enter"
      key={playlist.id}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('application/x-athu-tracks')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDropping(false);
      }}
      onDrop={(e) => {
        setDropping(false);
        const dropped = readTrackDragData(e);
        if (dropped?.length) {
          e.preventDefault();
          actions.addToPlaylist(playlist, dropped);
        }
      }}
      style={dropping ? { outline: '2px dashed var(--accent)', outlineOffset: -8, borderRadius: 20 } : undefined}
    >
      <div className="hero-backdrop" style={hero ? ({ '--hero-1': hero[0], '--hero-2': hero[1] } as React.CSSProperties) : undefined} />
      <div className="hero">
        <div className="hero-art">
          <PlaylistMosaic covers={covers} name={playlist.name} radius={14} className="has-shadow" />
        </div>
        <div className="hero-meta">
          <div className="t-eyebrow">Playlist</div>
          <h1 className="hero-title">{playlist.name}</h1>
          <div className="hero-info">{tracks.length ? `${plural(tracks.length, 'song')} · ${formatTotalDuration(total)}` : 'Empty playlist'}</div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-filled btn-lg"
              disabled={!ids.length}
              onClick={() => (isThisPlaying ? void playback.handleTogglePlayback() : actions.playList(ids, 0))}
            >
              <Icon name={isThisPlaying && playback.isPlaying ? 'pause' : 'play'} size={16} />
              {isThisPlaying && playback.isPlaying ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="btn btn-tinted btn-lg" disabled={!ids.length} onClick={() => actions.shuffleList(ids)}>
              <Icon name="shuffle" size={17} /> Shuffle
            </button>
            <IconButton
              icon="more"
              label="More"
              style={{ background: 'var(--surface-2)' }}
              onClick={(e) => openMenu(menuFor(playlist), e.currentTarget)}
            />
          </div>
        </div>
      </div>

      {tracks.length === 0 ? (
        <EmptyState
          icon="note"
          title="This Playlist Is Empty"
          description="Right-click any song and choose Add to Playlist, or drag songs here from your library."
        >
          <button type="button" className="btn btn-gray" onClick={() => navigate('songs')}>
            Browse Songs
          </button>
          {playback.currentTrack && (
            <button type="button" className="btn btn-filled" onClick={() => actions.addToPlaylist(playlist, [playback.currentTrack!.id])}>
              <Icon name="plus" size={15} /> Add “{playback.currentTrack.title}”
            </button>
          )}
        </EmptyState>
      ) : (
        <TrackList
          tracks={tracks}
          variant="playlist"
          extraMenu={(t) => [
            { separator: true },
            {
              label: 'Remove from Playlist',
              icon: 'trash',
              danger: true,
              onSelect: () => void library.removeFromPlaylist(playlist.id, t.id),
            },
          ]}
        />
      )}
    </div>
  );
}
