import { useDeferredValue, useMemo, useState } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';
import { useApp } from '../app/AppContext';
import { Artwork } from '../components/Artwork';
import { FilterField, MediaCard, PageHeader, Shelf, SortButton } from '../components/Collections';
import { EmptyState, IconButton } from '../components/Controls';
import { Icon } from '../components/Icon';
import { useMenu, type MenuItem } from '../components/Menu';
import { TrackList } from '../components/TrackList';
import { GridSkeleton } from '../components/Skeletons';
import { useSort } from '../hooks/useSort';
import { useArtworkPalette } from '../hooks/useArtworkPalette';
import { sortItems } from '../lib/utils/sorting';
import { ambientFromPalette } from '../lib/color';
import { usePreferences } from '../lib/preferences';
import { formatTotalDuration, plural } from '../lib/format';
import type { Album } from '../types/library';

export function Albums() {
  const { route } = useApp();
  return route.id ? <AlbumDetail albumId={route.id} /> : <AlbumGrid />;
}

function useAlbumMenu() {
  const { library, actions } = useApp();
  return (album: Album): MenuItem[] => {
    const ids = library.tracks.filter((t) => t.album_id === album.id).map((t) => t.id);
    return [
      { label: 'Play', icon: 'play', onSelect: () => actions.playList(ids, 0) },
      { label: 'Shuffle', icon: 'shuffle', onSelect: () => actions.shuffleList(ids) },
      { separator: true },
      { label: 'Play Next', icon: 'queue', onSelect: () => actions.playNext(ids) },
      { label: 'Add to Queue', icon: 'plus', onSelect: () => actions.addToQueue(ids) },
      {
        label: 'Add to Playlist',
        icon: 'playlist',
        submenu: [
          { label: 'New Playlist…', icon: 'plus', onSelect: () => actions.newPlaylist(ids) },
          ...(library.playlists.length ? [{ separator: true }] : []),
          ...library.playlists.map((pl) => ({ label: pl.name, onSelect: () => actions.addToPlaylist(pl, ids) })),
        ],
      },
      { separator: true },
      { label: 'Go to Artist', icon: 'mic', onSelect: () => actions.showArtist(album.artist_id) },
    ];
  };
}

function AlbumGrid() {
  const { library, navigate, actions, scrollEl } = useApp();
  const [sort, setSort] = useSort('athu_sort_albums', 'name_asc');
  const [filter, setFilter] = useState('');
  const deferred = useDeferredValue(filter);
  const albumMenu = useAlbumMenu();

  const shown = useMemo(() => {
    const sorted = sortItems(library.albums, sort);
    const q = deferred.trim().toLowerCase();
    return q ? sorted.filter((a) => `${a.title} ${a.artist}`.toLowerCase().includes(q)) : sorted;
  }, [library.albums, sort, deferred]);

  const tracksByAlbum = useMemo(() => {
    const m = new Map<number, number[]>();
    for (const t of library.tracks) {
      if (t.album_id == null) continue;
      const list = m.get(t.album_id);
      if (list) list.push(t.id);
      else m.set(t.album_id, [t.id]);
    }
    return m;
  }, [library.tracks]);

  if (library.loaded && library.albums.length === 0) {
    return (
      <div className="page view-enter">
        <PageHeader title="Albums" />
        <EmptyState icon="albums" title="No Albums Yet" description="Albums appear here once your music folder has been scanned.">
          <button type="button" className="btn btn-filled" onClick={actions.chooseFolderAndScan}>
            <Icon name="folderPlus" size={16} /> Add Music Folder
          </button>
        </EmptyState>
      </div>
    );
  }

  const renderCard = (album: Album) => (
    <MediaCard
      title={album.title}
      subtitle={album.year ? `${album.artist} · ${album.year}` : album.artist}
      art={<Artwork src={album.cover_art_data_url} seed={album.title} icon="albums" />}
      onOpen={() => navigate('albums', album.id)}
      onPlay={() => actions.playList(tracksByAlbum.get(album.id) ?? [], 0)}
      menu={() => albumMenu(album)}
    />
  );

  return (
    <div className="page view-enter">
      <PageHeader title="Albums" subtitle={plural(library.albums.length, 'album')}>
        <FilterField value={filter} onChange={setFilter} placeholder="Filter albums" />
        <SortButton value={sort} onChange={setSort} />
      </PageHeader>
      {!library.loaded ? (
        <GridSkeleton />
      ) : shown.length === 0 ? (
        <div className="tl-empty">No albums match “{filter}”</div>
      ) : scrollEl && shown.length > 60 ? (
        <VirtuosoGrid
          customScrollParent={scrollEl}
          data={shown}
          listClassName="card-grid"
          increaseViewportBy={600}
          computeItemKey={(_, a) => a.id}
          itemContent={(_, album) => renderCard(album)}
        />
      ) : (
        <div className="card-grid">
          {shown.map((album) => (
            <div key={album.id}>{renderCard(album)}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function AlbumDetail({ albumId }: { albumId: number }) {
  const { library, actions, navigate, playback } = useApp();
  const { resolvedMode } = usePreferences();
  const { openMenu } = useMenu();
  const albumMenu = useAlbumMenu();
  const album = library.albums.find((a) => a.id === albumId);
  const palette = useArtworkPalette(album?.cover_art_data_url);
  const hero = palette ? ambientFromPalette(palette, resolvedMode) : null;

  const tracks = useMemo(() => library.tracks.filter((t) => t.album_id === albumId), [library.tracks, albumId]);
  const ids = useMemo(() => tracks.map((t) => t.id), [tracks]);
  const total = tracks.reduce((s, t) => s + t.duration, 0);
  const moreByArtist = useMemo(
    () => (album ? library.albums.filter((a) => a.artist_id === album.artist_id && a.id !== album.id) : []),
    [library.albums, album],
  );
  const isThisPlaying = !!playback.currentTrack && playback.currentTrack.album_id === albumId;

  if (!album) {
    return (
      <div className="page">
        <EmptyState icon="albums" title="Album Not Found" description="It may have been removed from your library.">
          <button type="button" className="btn btn-gray" onClick={() => navigate('albums')}>
            Back to Albums
          </button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page view-enter" key={album.id}>
      <div
        className="hero-backdrop"
        style={hero ? ({ '--hero-1': hero[0], '--hero-2': hero[1] } as React.CSSProperties) : undefined}
      />
      <div className="hero">
        <div className="hero-art">
          <Artwork src={album.cover_art_data_url} seed={album.title} icon="albums" radius={14} />
        </div>
        <div className="hero-meta">
          <div className="t-eyebrow">Album</div>
          <h1 className="hero-title">{album.title}</h1>
          <button type="button" className="hero-artist" onClick={() => actions.showArtist(album.artist_id)}>
            {album.artist}
          </button>
          <div className="hero-info">
            {[album.year, plural(tracks.length, 'song'), formatTotalDuration(total)].filter(Boolean).join(' · ')}
          </div>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-filled btn-lg"
              onClick={() => (isThisPlaying ? void playback.handleTogglePlayback() : actions.playList(ids, 0))}
              disabled={!ids.length}
            >
              <Icon name={isThisPlaying && playback.isPlaying ? 'pause' : 'play'} size={16} />
              {isThisPlaying && playback.isPlaying ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="btn btn-tinted btn-lg" onClick={() => actions.shuffleList(ids)} disabled={!ids.length}>
              <Icon name="shuffle" size={17} /> Shuffle
            </button>
            <IconButton
              icon="more"
              label="More"
              className="btn-gray"
              style={{ background: 'var(--surface-2)' }}
              onClick={(e) => openMenu(albumMenu(album), e.currentTarget)}
            />
          </div>
        </div>
      </div>

      <TrackList tracks={tracks} variant="album" showHeader={false} />

      {moreByArtist.length > 0 && (
        <Shelf title={`More by ${album.artist}`} onSeeAll={() => actions.showArtist(album.artist_id)}>
          {moreByArtist.map((a) => (
            <MediaCard
              key={a.id}
              title={a.title}
              subtitle={a.year ? String(a.year) : undefined}
              art={<Artwork src={a.cover_art_data_url} seed={a.title} icon="albums" />}
              onOpen={() => navigate('albums', a.id)}
              onPlay={() => actions.playList(library.tracks.filter((t) => t.album_id === a.id).map((t) => t.id), 0)}
              menu={() => albumMenu(a)}
            />
          ))}
        </Shelf>
      )}
    </div>
  );
}
