import { useMemo, useState } from 'react';
import { useApp } from '../app/AppContext';
import { Artwork } from './Artwork';
import { EmptyState, Eq, IconButton } from './Controls';
import { formatSeconds } from '../lib/format';

export { LyricsView } from './LyricsView';

/* ==========================================================================
   Up Next
   ========================================================================== */
const MAX_UPCOMING = 150;

export function QueueView() {
  const { playback, library } = useApp();
  const [showHistory, setShowHistory] = useState(false);
  const byId = useMemo(() => new Map(library.tracks.map((t) => [t.id, t])), [library.tracks]);
  const { queueTrackIds, queueIndex, currentTrack, isPlaying } = playback;

  const upcoming = queueTrackIds
    .map((id, i) => ({ track: byId.get(id), i }))
    .filter((x) => x.i > queueIndex && x.track);
  const history = queueTrackIds
    .map((id, i) => ({ track: byId.get(id), i }))
    .filter((x) => x.i < queueIndex && x.track);

  if (!currentTrack && queueTrackIds.length === 0) {
    return <EmptyState icon="queue" title="Your Queue Is Empty" description="Play an album, playlist or song — what's coming up next shows here." />;
  }

  return (
    <div className="queue">
      {currentTrack && (
        <>
          <div className="queue-heading">Now Playing</div>
          <div className="queue-row is-now">
            <Artwork src={currentTrack.cover_art_data_url} seed={currentTrack.album} radius={9} />
            <div className="tl-main" style={{ flex: 1 }}>
              <span className="tl-title truncate">{currentTrack.title}</span>
              <span className="tl-sub truncate">{currentTrack.artist}</span>
            </div>
            <Eq playing={isPlaying} />
          </div>
        </>
      )}

      <div className="queue-heading">
        <span>Up Next{upcoming.length ? ` · ${upcoming.length}` : ''}</span>
        {upcoming.length > 0 && (
          <button type="button" className="btn btn-gray" onClick={playback.clearUpNext}>
            Clear
          </button>
        )}
      </div>
      {upcoming.length === 0 && (
        <p className="tl-sub" style={{ padding: '4px 6px 12px', lineHeight: 1.45 }}>
          Nothing queued. Right-click any song and choose Play Next or Add to Queue.
        </p>
      )}
      {upcoming.slice(0, MAX_UPCOMING).map(({ track, i }) => (
        <div
          key={`${track!.id}-${i}`}
          className="queue-row"
          role="button"
          tabIndex={0}
          onDoubleClick={() => void playback.playAtIndex(i)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void playback.playAtIndex(i);
          }}
          onClick={() => void playback.playAtIndex(i)}
        >
          <Artwork src={track!.cover_art_data_url} seed={track!.album} radius={8} />
          <div className="tl-main" style={{ flex: 1 }}>
            <span className="tl-title truncate">{track!.title}</span>
            <span className="tl-sub truncate">{track!.artist}</span>
          </div>
          <span className="tl-dur">{formatSeconds(track!.duration)}</span>
          <IconButton
            icon="close"
            label="Remove from Up Next"
            size="sm"
            iconSize={14}
            noTip
            className="queue-remove"
            onClick={(e) => {
              e.stopPropagation();
              playback.removeFromQueue(i);
            }}
          />
        </div>
      ))}
      {upcoming.length > MAX_UPCOMING && (
        <p className="tl-sub" style={{ padding: '10px 6px' }}>
          and {upcoming.length - MAX_UPCOMING} more…
        </p>
      )}

      {history.length > 0 && (
        <>
          <div className="queue-heading">
            <span>History</span>
            <button type="button" className="btn btn-gray" onClick={() => setShowHistory((s) => !s)}>
              {showHistory ? 'Hide' : 'Show'}
            </button>
          </div>
          {showHistory &&
            history
              .slice(-50)
              .reverse()
              .map(({ track, i }) => (
                <div key={`h-${track!.id}-${i}`} className="queue-row is-history" role="button" tabIndex={0} onClick={() => void playback.playAtIndex(i)}>
                  <Artwork src={track!.cover_art_data_url} seed={track!.album} radius={8} />
                  <div className="tl-main" style={{ flex: 1 }}>
                    <span className="tl-title truncate">{track!.title}</span>
                    <span className="tl-sub truncate">{track!.artist}</span>
                  </div>
                  <span className="tl-dur">{formatSeconds(track!.duration)}</span>
                </div>
              ))}
        </>
      )}
    </div>
  );
}
