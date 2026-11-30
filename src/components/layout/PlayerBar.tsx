import { useState } from 'react';
import { useApp } from '../../app/AppContext';
import { Artwork } from '../Artwork';
import { IconButton } from '../Controls';
import { Icon, type IconName } from '../Icon';
import { Slider } from '../Slider';
import { useClockPosition } from '../../lib/clock';
import { formatMs } from '../../lib/format';
import { setVolume as setEngineVolume } from '../../lib/tauri';

export const volumeIcon = (v: number): IconName => (v <= 0.001 ? 'volume0' : v < 0.5 ? 'volume1' : 'volume2');

/** Scrubber isolated in its own component so only it re-renders every frame. */
export function Scrubber({ variant = 'bar' }: { variant?: 'bar' | 'immersive' }) {
  const { playback } = useApp();
  const pos = useClockPosition();
  const [scrub, setScrub] = useState<number | null>(null);
  const duration = (playback.currentTrack?.duration ?? 0) * 1000;
  const shown = scrub ?? Math.min(pos, duration || pos);
  const disabled = !playback.currentTrack;

  if (variant === 'immersive') {
    return (
      <div className="np-scrub">
        <Slider
          className="on-dark"
          value={shown}
          max={duration || 1}
          disabled={disabled}
          ariaLabel="Seek"
          ariaValueText={`${formatMs(shown)} of ${formatMs(duration)}`}
          onScrub={setScrub}
          onCommit={(v) => void playback.handleSeek(v)}
        />
        <div className="np-times">
          <span>{formatMs(shown)}</span>
          <span>-{formatMs(Math.max(0, duration - shown))}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="scrub">
      <span className="scrub-time">{formatMs(shown)}</span>
      <Slider
        value={shown}
        max={duration || 1}
        disabled={disabled}
        ariaLabel="Seek"
        ariaValueText={`${formatMs(shown)} of ${formatMs(duration)}`}
        onScrub={setScrub}
        onCommit={(v) => void playback.handleSeek(v)}
      />
      <span className="scrub-time is-end">{duration ? formatMs(duration) : '0:00'}</span>
    </div>
  );
}

export function PlayerBar() {
  const { playback, openNowPlaying, inspector, toggleInspector, actions, lyrics } = useApp();
  const t = playback.currentTrack;
  const noLyrics = !!t && !lyrics.loading && !!lyrics.lyrics && lyrics.lyrics.status !== 'found';
  const repeatIcon: IconName = playback.repeatMode === 'one' ? 'repeatOne' : 'repeat';

  return (
    <div className="player glass" role="region" aria-label="Now playing">
      <div className="player-meta">
        <button
          type="button"
          className="player-art"
          onClick={openNowPlaying}
          aria-label="Open Now Playing"
          disabled={!t}
        >
          <Artwork src={t?.cover_art_data_url} seed={t?.album} radius={12} />
          {t && (
            <span className="player-art-hover">
              <Icon name="expand" size={18} strokeWidth={2} />
            </span>
          )}
        </button>
        <div className="player-text">
          {t ? (
            <>
              <span className="player-title truncate" title={t.title}>
                {t.title}
              </span>
              <button type="button" className="player-artist truncate" onClick={() => actions.showArtist(t.artist_id)}>
                {t.artist}
              </button>
            </>
          ) : (
            <>
              <span className="player-title">Not Playing</span>
              <span className="player-artist">Pick something to listen to</span>
            </>
          )}
        </div>
      </div>

      <div className="player-center">
        <div className="transport">
          <IconButton
            icon="shuffle"
            label={playback.shuffleEnabled ? 'Shuffle On' : 'Shuffle'}
            size="sm"
            iconSize={17}
            tipPos="top"
            active={playback.shuffleEnabled}
            onClick={playback.handleToggleShuffle}
          />
          <IconButton icon="backward" label="Previous" iconSize={20} tipPos="top" onClick={() => void playback.handleSkip(-1)} disabled={!t} />
          <button
            type="button"
            className="play-btn"
            aria-label={playback.isPlaying ? 'Pause' : 'Play'}
            onClick={() => void playback.handleTogglePlayback()}
          >
            <Icon name={playback.isPlaying ? 'pause' : 'play'} size={18} />
          </button>
          <IconButton icon="forward" label="Next" iconSize={20} tipPos="top" onClick={() => void playback.handleSkip(1)} disabled={!t} />
          <IconButton
            icon={repeatIcon}
            label={playback.repeatMode === 'off' ? 'Repeat' : playback.repeatMode === 'all' ? 'Repeat All' : 'Repeat One'}
            size="sm"
            iconSize={17}
            tipPos="top"
            active={playback.repeatMode !== 'off'}
            onClick={playback.handleCycleRepeatMode}
          />
        </div>
        <Scrubber />
      </div>

      <div className="player-right">
        <IconButton
          icon="lyrics"
          label={noLyrics ? (lyrics.lyrics?.status === 'instrumental' ? 'Lyrics · Instrumental' : 'Lyrics · None found') : 'Lyrics'}
          tipPos="top"
          className={noLyrics && inspector !== 'lyrics' ? 'is-dimmed' : ''}
          toggled={inspector === 'lyrics'}
          onClick={() => toggleInspector('lyrics')}
        />
        <IconButton
          icon="queue"
          label="Up Next"
          tipPos="top"
          toggled={inspector === 'queue'}
          onClick={() => toggleInspector('queue')}
        />
        <div className="volume">
          <IconButton
            icon={volumeIcon(playback.volume)}
            label={playback.volume === 0 ? 'Unmute' : 'Mute'}
            size="sm"
            iconSize={18}
            tipPos="top"
            onClick={playback.toggleMute}
          />
          <Slider
            value={playback.volume}
            max={1}
            step={0.01}
            ariaLabel="Volume"
            ariaValueText={`${Math.round(playback.volume * 100)}%`}
            onChange={(v) => void setEngineVolume(v).catch(() => {})}
            onCommit={playback.setVolume}
          />
        </div>
        <IconButton icon="fullscreen" label="Full Screen Player" size="sm" iconSize={17} tipPos="top" onClick={openNowPlaying} disabled={!t} />
      </div>
    </div>
  );
}
