import { useDeferredValue, useMemo, useState } from 'react';
import { VirtuosoGrid } from 'react-virtuoso';
import { useApp } from '../app/AppContext';
import { Artwork } from '../components/Artwork';
import { ArtistAvatar } from '../components/ArtistAvatar';
import { ArtistCard, FilterField, MediaCard, PageHeader, Shelf, SortButton } from '../components/Collections';
import { EmptyState } from '../components/Controls';
import { Icon } from '../components/Icon';
import type { MenuItem } from '../components/Menu';
import { TrackList } from '../components/TrackList';
import { GridSkeleton } from '../components/Skeletons';
import { useSort } from '../hooks/useSort';
import { useArtworkPalette } from '../hooks/useArtworkPalette';
import { useArtistMetadata } from '../lib/metadataWaterfall';
import { sortItems } from '../lib/utils/sorting';
import { immersiveFromPalette, seededGradient } from '../lib/color';
import { cleanBio, plural } from '../lib/format';
import type { Artist } from '../types/library';

export function Artists() {
  const { route } = useApp();
  return route.id ? <ArtistDetail artistId={route.id} /> : <ArtistGrid />;
}

function ArtistGrid() {
  const { library, navigate, actions, scrollEl } = useApp();
  const [sort, setSort] = useSort('athu_sort_artists', 'name_asc');
  const [filter, setFilter] = useState('');
  const deferred = useDeferredValue(filter);

  const shown = useMemo(() => {
    const sorted = sortItems(library.artists, sort);
    const q = deferred.trim().toLowerCase();
    return q ? sorted.filter((a) => a.name.toLowerCase().includes(q)) : sorted;
  }, [library.artists, sort, deferred]);

  const menuFor = (artist: Artist) => (): MenuItem[] => {
    const ids = library.tracks.filter((t) => t.artist_id === artist.id).map((t) => t.id);
    return [
      { label: 'Play', icon: 'play', onSelect: () => actions.playList(ids, 0) },
      { label: 'Shuffle', icon: 'shuffle', onSelect: () => actions.shuffleList(ids) },
      { separator: true },
      { label: 'Play Next', icon: 'queue', onSelect: () => actions.playNext(ids) },
      { label: 'Add to Queue', icon: 'plus', onSelect: () => actions.addToQueue(ids) },
    ];
  };

  if (library.loaded && library.artists.length === 0) {
    return (
      <div className="page view-enter">
        <PageHeader title="Artists" />
        <EmptyState icon="mic" title="No Artists Yet" description="Artists appear here once your music folder has been scanned.">
          <button type="button" className="btn btn-filled" onClick={actions.chooseFolderAndScan}>
            <Icon name="folderPlus" size={16} /> Add Music Folder
          </button>
        </EmptyState>
      </div>
    );
  }

  const card = (a: Artist) => (
    <ArtistCard
      name={a.name}
      subtitle={`${plural(a.album_count, 'album')} · ${plural(a.track_count, 'song')}`}
      onOpen={() => navigate('artists', a.id)}
      menu={menuFor(a)}
    />
  );

  return (
    <div className="page view-enter">
      <PageHeader title="Artists" subtitle={plural(library.artists.length, 'artist')}>
        <FilterField value={filter} onChange={setFilter} placeholder="Filter artists" />
        <SortButton value={sort} onChange={setSort} />
      </PageHeader>
      {!library.loaded ? (
        <GridSkeleton round />
      ) : shown.length === 0 ? (
        <div className="tl-empty">No artists match “{filter}”</div>
      ) : scrollEl && shown.length > 48 ? (
        <VirtuosoGrid
          customScrollParent={scrollEl}
          data={shown}
          listClassName="card-grid"
          increaseViewportBy={500}
          computeItemKey={(_, a) => a.id}
          itemContent={(_, a) => card(a)}
          style={{ ['--card-min' as string]: '150px' }}
        />
      ) : (
        <div className="card-grid" style={{ ['--card-min' as string]: '150px' }}>
          {shown.map((a) => (
            <div key={a.id}>{card(a)}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function ArtistDetail({ artistId }: { artistId: number }) {
  const { library, actions, navigate } = useApp();
  const artist = library.artists.find((a) => a.id === artistId);
  const { data, loading } = useArtistMetadata(artist?.name);
  const [expanded, setExpanded] = useState(false);

  const albums = useMemo(
    () => library.albums.filter((a) => a.artist_id === artistId).sort((a, b) => (b.year ?? 0) - (a.year ?? 0)),
    [library.albums, artistId],
  );
  const tracks = useMemo(() => library.tracks.filter((t) => t.artist_id === artistId), [library.tracks, artistId]);
  const ids = useMemo(() => tracks.map((t) => t.id), [tracks]);
  const palette = useArtworkPalette(data?.image_url ?? albums[0]?.cover_art_data_url);
  const colors = palette ? immersiveFromPalette(palette) : artist ? seededGradient(artist.name) : null;
  const bio = data?.bio ? cleanBio(data.bio) : '';

  if (!artist) {
    return (
      <div className="page">
        <EmptyState icon="mic" title="Artist Not Found" description="They may have been removed from your library.">
          <button type="button" className="btn btn-gray" onClick={() => navigate('artists')}>
            Back to Artists
          </button>
        </EmptyState>
      </div>
    );
  }

  const heroImage = data?.image_url ?? albums[0]?.cover_art_data_url ?? null;

  return (
    <div className="page view-enter" key={artist.id}>
      <div
        className="artist-hero"
        style={colors ? ({ '--hero-1': colors[0], '--hero-2': colors[1] } as React.CSSProperties) : undefined}
      >
        {heroImage && <div className="artist-hero-bg" style={{ backgroundImage: `url("${heroImage}")` }} />}
        <ArtistAvatar name={artist.name} />
        <div style={{ minWidth: 0 }}>
          <div className="t-eyebrow" style={{ color: 'rgba(255,255,255,0.7)', marginBottom: 8 }}>
            Artist
          </div>
          <h1 className="artist-hero-name">{artist.name}</h1>
          <div className="artist-hero-info">
            {plural(albums.length || artist.album_count, 'album')} · {plural(tracks.length || artist.track_count, 'song')}
            {data?.details?.formed ? ` · Since ${data.details.formed}` : ''}
          </div>
          <div className="hero-actions">
            <button type="button" className="btn btn-filled btn-lg" style={{ background: '#fff', color: '#111' }} onClick={() => actions.playList(ids, 0)} disabled={!ids.length}>
              <Icon name="play" size={16} /> Play
            </button>
            <button type="button" className="btn btn-tinted btn-lg" onClick={() => actions.shuffleList(ids)} disabled={!ids.length}>
              <Icon name="shuffle" size={17} /> Shuffle
            </button>
          </div>
        </div>
      </div>

      {tracks.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Top Songs</h2>
          </div>
          <TrackList tracks={tracks.slice(0, 10)} variant="compact" showHeader={false} className="top-songs" />
        </section>
      )}

      {albums.length > 0 && (
        <Shelf title="Albums">
          {albums.map((a) => (
            <MediaCard
              key={a.id}
              title={a.title}
              subtitle={a.year ? String(a.year) : undefined}
              art={<Artwork src={a.cover_art_data_url} seed={a.title} icon="albums" />}
              onOpen={() => navigate('albums', a.id)}
              onPlay={() => actions.playList(library.tracks.filter((t) => t.album_id === a.id).map((t) => t.id), 0)}
            />
          ))}
        </Shelf>
      )}

      {tracks.length > 10 && (
        <section className="section">
          <div className="section-head">
            <h2>All Songs</h2>
          </div>
          <TrackList tracks={tracks} variant="songs" showHeader showAlbum />
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>About</h2>
        </div>
        <div className="bio-card">
          {loading ? (
            <>
              <div className="skeleton" style={{ height: 14, width: '92%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 14, width: '86%', marginBottom: 10 }} />
              <div className="skeleton" style={{ height: 14, width: '60%' }} />
            </>
          ) : bio ? (
            <>
              <p className={`bio-text ${expanded ? '' : 'is-clamped'}`}>{bio}</p>
              {bio.length > 380 && (
                <button type="button" className="btn btn-plain" style={{ marginTop: 8, marginLeft: -8 }} onClick={() => setExpanded((e) => !e)}>
                  {expanded ? 'Show Less' : 'Read More'}
                </button>
              )}
              {data?.source && <div className="bio-source">Source: {data.source}</div>}
            </>
          ) : (
            <p className="muted">No biography available for {artist.name}.</p>
          )}
        </div>
      </section>
    </div>
  );
}
