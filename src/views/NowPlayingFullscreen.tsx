import { useEffect, useState } from 'react';
import { useApp } from '../app/AppContext';
import { Artwork } from '../components/Artwork';
import { IconButton } from '../components/Controls';
import { Icon, type IconName } from '../components/Icon';
import { useMenu } from '../components/Menu';
import { LyricsView, QueueView } from '../components/NowPlayingPanels';
import { Scrubber, volumeIcon } from '../components/layout/PlayerBar';
import { Slider } from '../components/Slider';
import { immersiveFromPalette } from '../lib/color';
import { appWindow } from '../lib/window';
import { setVolume as setEngineVolume } from '../lib/tauri';

type Panel = 'lyrics' | 'queue' | null;

export function NowPlayingFullscreen({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { playback, palette, actions, lyrics } = useApp();
  const { openMenu } = useMenu();
  const [leaving, setLeaving] = useState(false);
  const [panel, setPanel] = useState<Panel>('lyrics');
  const [windowFullscreen, setWindowFullscreen] = useState(false);
  const t = playback.currentTrack;

  const close = () => {
    setLeaving(true);
    window.setTimeout(() => {
      setLeaving(false);
      onClose();
      if (windowFullscreen) {
        void appWindow.setFullscreen(false);
        setWindowFullscreen(false);
      }
    }, 240);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, windowFullscreen]);

  if (!open) return null;

  // Songs without lyrics get the centred artwork layout instead of an empty panel
  const noLyrics = !lyrics.loading && !!lyrics.lyrics && lyrics.lyrics.status !== 'found';
  const shownPanel: Panel = panel === 'lyrics' && noLyrics ? null : panel;

  const colors = palette ? immersiveFromPalette(palette) : null;
  const style = colors ? ({ '--np-1': colors[0], '--np-2': colors[1], '--np-3': colors[2] } as React.CSSProperties) : undefined;
  const repeatIcon: IconName = playback.repeatMode === 'one' ? 'repeatOne' : 'repeat';

  const toggleWindowFullscreen = async () => {
    const next = !windowFullscreen;
    await appWindow.setFullscreen(next);
    setWindowFullscreen(next);
  };

  return (
    <div className={`np ${playback.isPlaying ? '' : 'is-paused'} ${shownPanel ? '' : 'no-panel'} ${leaving ? 'is-leaving' : ''}`} style={style} role="dialog" aria-label="Now Playing">
      <div className="np-backdrop" aria-hidden>
        {t?.cover_art_data_url && <div className="np-backdrop-art" style={{ backgroundImage: `url("${t.cover_art_data_url}")` }} />}
        <div className="np-blob b1" />
        <div className="np-blob b2" />
        <div className="np-blob b3" />
      </div>

      <div className="np-top" data-tauri-drag-region>
        <IconButton icon="chevronDown" label="Close (Esc)" onClick={close} iconSize={22} />
        <div className="np-drag" data-tauri-drag-region />
        <div className="np-pill">
          <IconButton icon="lyrics" label={noLyrics ? 'No lyrics for this song' : 'Lyrics'} size="sm" iconSize={17} className={noLyrics ? 'is-dimmed' : ''} toggled={shownPanel === 'lyrics'} onClick={() => setPanel((p) => (p === 'lyrics' ? null : 'lyrics'))} />
          <IconButton icon="queue" label="Up Next" size="sm" iconSize={17} toggled={panel === 'queue'} onClick={() => setPanel((p) => (p === 'queue' ? null : 'queue'))} />
          <IconButton icon={windowFullscreen ? 'collapse' : 'fullscreen'} label={windowFullscreen ? 'Exit Full Screen' : 'Enter Full Screen'} size="sm" iconSize={16} onClick={() => void toggleWindowFullscreen()} />
        </div>
      </div>

      <div className="np-body">
        <div className="np-left">
          <div className="np-art">
            <Artwork src={t?.cover_art_data_url} seed={t?.album} radius={18} />
          </div>
          <div className="np-meta">
            <div className="np-meta-text">
              <div className="np-title truncate">{t?.title ?? 'Not Playing'}</div>
              {t ? (
                <button
                  type="button"
                  className="np-artist truncate"
                  onClick={() => {
                    close();
                    actions.showArtist(t.artist_id);
                  }}
                >
                  {t.artist} — {t.album}
                </button>
              ) : (
                <span className="np-artist">Choose something to play</span>
              )}
            </div>
            {t && (
              <IconButton
                icon="more"
                label="More"
                onClick={(e) => openMenu(actions.trackMenu([t]), e.currentTarget)}
                style={{ background: 'rgba(255,255,255,0.12)' }}
              />
            )}
          </div>
          <Scrubber variant="immersive" />
          <div className="np-transport">
            <IconButton icon="shuffle" label="Shuffle" active={playback.shuffleEnabled} onClick={playback.handleToggleShuffle} iconSize={20} />
            <button type="button" className="np-main-btn" aria-label="Previous" onClick={() => void playback.handleSkip(-1)}>
              <Icon name="backward" size={34} />
            </button>
            <button type="button" className="np-main-btn np-play" aria-label={playback.isPlaying ? 'Pause' : 'Play'} onClick={() => void playback.handleTogglePlayback()}>
              <Icon name={playback.isPlaying ? 'pause' : 'play'} size={46} />
            </button>
            <button type="button" className="np-main-btn" aria-label="Next" onClick={() => void playback.handleSkip(1)}>
              <Icon name="forward" size={34} />
            </button>
            <IconButton icon={repeatIcon} label="Repeat" active={playback.repeatMode !== 'off'} onClick={playback.handleCycleRepeatMode} iconSize={20} />
          </div>
          <div className="np-volume">
            <IconButton icon={volumeIcon(playback.volume)} label="Mute" size="sm" iconSize={17} noTip onClick={playback.toggleMute} />
            <Slider className="on-dark" value={playback.volume} max={1} step={0.01} ariaLabel="Volume" onChange={(v) => void setEngineVolume(v).catch(() => {})} onCommit={playback.setVolume} />
            <Icon name="volume2" size={17} />
          </div>
        </div>

        {shownPanel && (
          <div className="np-right" key={shownPanel}>
            {shownPanel === 'lyrics' ? <LyricsView variant="immersive" onLeave={close} /> : <QueueView />}
          </div>
        )}
      </div>
    </div>
  );
}
