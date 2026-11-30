import { useMemo } from 'react';
import { useApp } from '../app/AppContext';
import { Artwork } from '../components/Artwork';
import { ArtistCard, MediaCard, PageHeader, PlaylistMosaic, Shelf } from '../components/Collections';
import { BrandMark, Icon, type IconName } from '../components/Icon';
import { Eq } from '../components/Controls';
import { useMenu } from '../components/Menu';
import { HomeSkeleton } from '../components/Skeletons';
import { formatTotalDuration, greeting } from '../lib/format';
import { immersiveFromPalette } from '../lib/color';
import { useArtworkPalette } from '../hooks/useArtworkPalette';
import type { Album, Track } from '../types/library';

export function Home() {
  const { library, playback, actions, navigate } = useApp();
  const { openMenu } = useMenu();
  const { tracks, albums, artists, playlists, loaded } = library;

  const trackById = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const recentTracks = useMemo(
    () => playback.recentIds.map((id) => trackById.get(id)).filter((t): t is Track => !!t).slice(0, 12),
    [playback.recentIds, trackById],
  );
  const recentlyAdded = useMemo(() => [...albums].sort((a, b) => b.date_modified - a.date_modified).slice(0, 16), [albums]);
  const topArtists = useMemo(() => [...artists].sort((a, b) => b.track_count - a.track_count).slice(0, 14), [artists]);
  const totalSeconds = useMemo(() => tracks.reduce((s, t) => s + t.duration, 0), [tracks]);
  const discover = useMemo(() => {
    // A rotating daily pick of albums you haven't touched recently
    const seed = Math.floor(Date.now() / 86400000);
    const recentAlbumIds = new Set(recentTracks.map((t) => t.album_id));
    const pool = albums.filter((a) => !recentAlbumIds.has(a.id));
    return [...pool].sort((a, b) => ((a.id * 9301 + seed * 49297) % 233280) - ((b.id * 9301 + seed * 49297) % 233280)).slice(0, 12);
  }, [albums, recentTracks]);

  if (!loaded) return <HomeSkeleton />;
  if (tracks.length === 0) return <Welcome />;
  // Keep the quick grid tidy: an even number of tiles (2-column friendly)
  const quick = recentTracks.slice(0, 6);
  const quickTiles = quick.length > 2 && quick.length % 2 ? quick.slice(0, -1) : quick;

  const feature = playback.currentTrack ?? recentTracks[0] ?? null;

  const albumTrackIds = (album: Album) => tracks.filter((t) => t.album_id === album.id).map((t) => t.id);
  const albumMenu = (album: Album) => () => {
    const ids = albumTrackIds(album);
    return [
      { label: 'Play', icon: 'play' as const, onSelect: () => actions.playList(ids, 0) },
      { label: 'Shuffle', icon: 'shuffle' as const, onSelect: () => actions.shuffleList(ids) },
      { label: 'Play Next', icon: 'queue' as const, onSelect: () => actions.playNext(ids) },
      { label: 'Add to Queue', icon: 'plus' as const, onSelect: () => actions.addToQueue(ids) },
      { separator: true },
      { label: 'Go to Artist', icon: 'mic' as const, onSelect: () => actions.showArtist(album.artist_id) },
    ];
  };

  return (
    <div className="page view-enter">
      <PageHeader eyebrow={greeting()} title="Home" />

      <FeatureCard track={feature} />

      <div className="stats">
        <Stat icon="note" value={tracks.length} label="Songs" onClick={() => navigate('songs')} />
        <Stat icon="albums" value={albums.length} label="Albums" onClick={() => navigate('albums')} />
        <Stat icon="mic" value={artists.length} label="Artists" onClick={() => navigate('artists')} />
        <Stat icon="clock" value={formatTotalDuration(totalSeconds)} label="Of music" />
      </div>

      {recentTracks.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Jump Back In</h2>
          </div>
          <div className="quick-grid">
            {quickTiles.map((t, i) => (
              <button
                key={t.id}
                type="button"
                className="quick-item"
                onClick={() => actions.playList(recentTracks.map((x) => x.id), i)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openMenu(actions.trackMenu([t], { list: { ids: recentTracks.map((x) => x.id), index: i } }), {
                    clientX: e.clientX,
                    clientY: e.clientY,
                  });
                }}
              >
                <Artwork src={t.cover_art_data_url} seed={t.album} radius={10} />
                <div className="tl-main">
                  <span className="tl-title truncate">{t.title}</span>
                  <span className="tl-sub truncate">{t.artist}</span>
                </div>
                {playback.currentTrackId === t.id ? (
                  <span style={{ marginLeft: 'auto' }}>
                    <Eq playing={playback.isPlaying} />
                  </span>
                ) : (
                  <span className="quick-play">
                    <Icon name="play" size={18} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {recentlyAdded.length > 0 && (
        <Shelf title="Recently Added" onSeeAll={() => navigate('albums')}>
          {recentlyAdded.map((album) => (
            <MediaCard
              key={album.id}
              title={album.title}
              subtitle={album.artist}
              art={<Artwork src={album.cover_art_data_url} seed={album.title} icon="albums" />}
              onOpen={() => navigate('albums', album.id)}
              onPlay={() => actions.playList(albumTrackIds(album), 0)}
              menu={albumMenu(album)}
            />
          ))}
        </Shelf>
      )}

      {playlists.length > 0 && (
        <Shelf title="Your Playlists" onSeeAll={() => navigate('playlists')}>
          {playlists.map((pl) => {
            const ids = (library.playlistTracks[pl.id] ?? []).map((p) => p.track_id);
            return (
              <MediaCard
                key={pl.id}
                title={pl.name}
                subtitle={`${pl.track_count} ${pl.track_count === 1 ? 'song' : 'songs'}`}
                art={<PlaylistMosaic covers={ids.map((id) => trackById.get(id)?.cover_art_data_url)} name={pl.name} />}
                onOpen={() => navigate('playlists', pl.id)}
                onPlay={ids.length ? () => actions.playList(ids, 0) : undefined}
              />
            );
          })}
        </Shelf>
      )}

      {topArtists.length > 0 && (
        <Shelf title="Artists in Your Library" onSeeAll={() => navigate('artists')} itemWidth={150}>
          {topArtists.map((a) => (
            <ArtistCard key={a.id} name={a.name} subtitle={`${a.track_count} songs`} onOpen={() => navigate('artists', a.id)} />
          ))}
        </Shelf>
      )}

      {discover.length > 0 && (
        <Shelf title="Rediscover">
          {discover.map((album) => (
            <MediaCard
              key={album.id}
              title={album.title}
              subtitle={album.year ? `${album.artist} · ${album.year}` : album.artist}
              art={<Artwork src={album.cover_art_data_url} seed={album.title} icon="albums" />}
              onOpen={() => navigate('albums', album.id)}
              onPlay={() => actions.playList(albumTrackIds(album), 0)}
              menu={albumMenu(album)}
            />
          ))}
        </Shelf>
      )}
    </div>
  );
}

function Stat({ icon, value, label, onClick }: { icon: IconName; value: number | string; label: string; onClick?: () => void }) {
  const content = (
    <>
      <span className="stat-icon">
        <Icon name={icon} size={20} />
      </span>
      <span>
        <div className="stat-value">{typeof value === 'number' ? value.toLocaleString() : value}</div>
        <div className="stat-label">{label}</div>
      </span>
    </>
  );
  return onClick ? (
    <button type="button" className="stat" onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className="stat">{content}</div>
  );
}

function FeatureCard({ track }: { track: Track | null }) {
  const { playback, actions, library, openNowPlaying } = useApp();
  const palette = useArtworkPalette(track?.cover_art_data_url);
  const colors = palette ? immersiveFromPalette(palette) : null;
  const isCurrent = !!track && playback.currentTrackId === track.id;

  const style = colors ? ({ '--f-1': colors[0], '--f-2': colors[1], '--f-3': colors[2] } as React.CSSProperties) : undefined;

  if (!track) {
    const allIds = library.tracks.map((t) => t.id);
    return (
      <div className="feature" style={{ ['--f-1' as string]: 'color-mix(in srgb, var(--accent) 70%, #000)', ['--f-2' as string]: '#141428', ['--f-3' as string]: '#272750' }}>
        <div className="feature-bg" />
        <div className="feature-art">
          <div className="art" style={{ display: 'grid', placeItems: 'center', background: 'rgba(255,255,255,0.1)' }}>
            <Icon name="shuffle" size={64} strokeWidth={1.4} style={{ color: '#fff', opacity: 0.9 }} />
          </div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="feature-eyebrow">Start Listening</div>
          <div className="feature-title">Shuffle your library</div>
          <div className="feature-sub">{library.tracks.length.toLocaleString()} songs, ready when you are.</div>
          <div className="hero-actions">
            <button type="button" className="btn btn-filled btn-lg" onClick={() => actions.shuffleList(allIds)}>
              <Icon name="shuffle" size={17} /> Shuffle All
            </button>
            <button type="button" className="btn btn-glass btn-lg" onClick={() => actions.playList(allIds, 0)}>
              <Icon name="play" size={16} /> Play All
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="feature" style={style}>
      <div className="feature-bg" />
      {track.cover_art_data_url && <div className="feature-bg-art" style={{ backgroundImage: `url("${track.cover_art_data_url}")` }} />}
      <button type="button" className="feature-art" onClick={isCurrent ? openNowPlaying : () => actions.playList([track.id], 0)} aria-label="Open player">
        <Artwork src={track.cover_art_data_url} seed={track.album} radius={14} />
      </button>
      <div style={{ minWidth: 0 }}>
        <div className="feature-eyebrow">
          {isCurrent && <Eq playing={playback.isPlaying} className="on-light" />}
          {isCurrent ? (playback.isPlaying ? 'Now Playing' : 'Paused') : 'Pick Up Where You Left Off'}
        </div>
        <div className="feature-title truncate">{track.title}</div>
        <div className="feature-sub truncate">
          {track.artist} — {track.album}
        </div>
        <div className="hero-actions">
          {isCurrent ? (
            <button type="button" className="btn btn-filled btn-lg" onClick={() => void playback.handleTogglePlayback()}>
              <Icon name={playback.isPlaying ? 'pause' : 'play'} size={16} /> {playback.isPlaying ? 'Pause' : 'Resume'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-filled btn-lg"
              onClick={() => {
                const albumIds = library.tracks.filter((t) => t.album_id === track.album_id).map((t) => t.id);
                const idx = albumIds.indexOf(track.id);
                actions.playList(albumIds.length ? albumIds : [track.id], Math.max(0, idx));
              }}
            >
              <Icon name="play" size={16} /> Play
            </button>
          )}
          <button type="button" className="btn btn-glass btn-lg" onClick={isCurrent ? openNowPlaying : () => actions.showAlbum(track.album_id)}>
            {isCurrent ? (
              <>
                <Icon name="expand" size={16} /> Full Screen
              </>
            ) : (
              <>
                <Icon name="albums" size={16} /> View Album
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function Welcome() {
  const { actions, library } = useApp();
  return (
    <div className="page">
      <div className="welcome">
        <BrandMark size={104} className="welcome-mark" />
        <h1>Welcome to Athu Music</h1>
        <p>Your music, beautifully organized. Point Athu at the folder where you keep your songs and we'll build your library — fully offline and private.</p>
        <div className="welcome-actions">
          <button type="button" className="btn btn-filled btn-lg" onClick={actions.chooseFolderAndScan} disabled={library.scanning}>
            {library.scanning ? (
              <>
                <span className="spinner" style={{ width: 16, height: 16, borderTopColor: 'var(--on-accent)' }} /> Scanning…
              </>
            ) : (
              <>
                <Icon name="folderPlus" size={18} /> Choose Music Folder
              </>
            )}
          </button>
        </div>
        <div className="welcome-features">
          <div className="welcome-feature">
            <div className="stat-icon">
              <Icon name="lyrics" size={20} />
            </div>
            <h3>Synced Lyrics</h3>
            <p className="muted">Sing along with time-synced lyrics, or write and sync your own.</p>
          </div>
          <div className="welcome-feature">
            <div className="stat-icon">
              <Icon name="sparkles" size={20} />
            </div>
            <h3>Adaptive Design</h3>
            <p className="muted">The interface takes on the colors of whatever you're playing.</p>
          </div>
          <div className="welcome-feature">
            <div className="stat-icon">
              <Icon name="waveform" size={20} />
            </div>
            <h3>Lossless &amp; Local</h3>
            <p className="muted">FLAC, MP3, AAC, OGG and more — straight from your disk, no account needed.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
