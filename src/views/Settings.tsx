import { useEffect, useState, type ReactNode } from 'react';
import { useApp } from '../app/AppContext';
import { PageHeader } from '../components/Collections';
import { Segmented, Switch } from '../components/Controls';
import { useToast } from '../components/Toast';
import { clearAutomatic, storageStats } from '../lib/lyricsStore';
import { BrandMark, Icon, type IconName } from '../components/Icon';
import { ACCENT_PRESETS, usePreferences, type LyricsSize, type ThemePreference } from '../lib/preferences';
import { appVersion, altKey, isTauri, modKey, platform, shiftKey } from '../lib/platform';
import { formatTotalDuration, plural } from '../lib/format';

function Row({
  icon,
  tint,
  label,
  description,
  children,
  block,
}: {
  icon?: IconName;
  tint?: string;
  label: string;
  description?: ReactNode;
  children?: ReactNode;
  block?: boolean;
}) {
  return (
    <div className={`settings-row ${block ? 'is-block' : ''}`}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, minWidth: 0 }}>
        {icon && (
          <span className="settings-icon" style={{ background: tint }}>
            <Icon name={icon} size={17} strokeWidth={2} />
          </span>
        )}
        <div className="settings-text">
          <div className="settings-label">{label}</div>
          {description && <div className="settings-desc">{description}</div>}
        </div>
        {!block && children && <div className="settings-control">{children}</div>}
      </div>
      {block && children}
    </div>
  );
}

function ThemeThumb({ mode }: { mode: 'light' | 'dark' | 'system' }) {
  const panel = (dark: boolean, clip?: string) => (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        clipPath: clip,
        background: dark ? 'linear-gradient(145deg, #2a2440, #0d0d12)' : 'linear-gradient(145deg, #e9e6ff, #f6f6f9)',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 7,
          top: 7,
          bottom: 7,
          width: 30,
          borderRadius: 6,
          background: dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.85)',
          boxShadow: dark ? 'inset 0 0 0 0.5px rgba(255,255,255,0.15)' : '0 1px 3px rgba(0,0,0,0.08)',
        }}
      />
      <div style={{ position: 'absolute', left: 44, top: 11, width: 40, height: 6, borderRadius: 3, background: dark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.7)' }} />
      <div style={{ position: 'absolute', left: 44, top: 23, width: 20, height: 20, borderRadius: 4, background: 'var(--accent)' }} />
      <div style={{ position: 'absolute', left: 68, top: 23, width: 20, height: 20, borderRadius: 4, background: dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.1)' }} />
      <div style={{ position: 'absolute', left: 44, right: 8, bottom: 8, height: 12, borderRadius: 6, background: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.95)' }} />
    </div>
  );
  return (
    <div className="appearance-thumb">
      {mode === 'system' ? (
        <>
          {panel(false)}
          {panel(true, 'polygon(55% 0, 100% 0, 100% 100%, 45% 100%)')}
        </>
      ) : (
        panel(mode === 'dark')
      )}
    </div>
  );
}

const SHORTCUTS: [string, string[]][] = [
  ['Play / Pause', ['Space']],
  ['Next song', [modKey, '→']],
  ['Previous song', [modKey, '←']],
  ['Volume up / down', [modKey, '↑ ↓']],
  ['Search', [modKey, 'K']],
  ['Lyrics panel', [modKey, 'L']],
  ['Up Next panel', [modKey, 'U']],
  ['Full Screen player', [modKey, shiftKey, 'F']],
  ['Lyrics editor', [modKey, shiftKey, 'L']],
  ['Go to Home … Settings', [modKey, '1–6']],
  ['Back / Forward', [altKey, '← →']],
  ['Settings', [modKey, ',']],
];

export function Settings() {
  const { prefs, setPref } = usePreferences();
  const { library, actions, lyrics } = useApp();
  const { toast } = useToast();
  const totalSeconds = library.tracks.reduce((s, t) => s + t.duration, 0);
  const [lyricStats, setLyricStats] = useState<{ found: number; pinned: number } | null>(null);
  useEffect(() => {
    let alive = true;
    void storageStats().then((s) => alive && setLyricStats(s));
    return () => {
      alive = false;
    };
  }, [lyrics.lyrics]);

  return (
    <div className="page view-enter">
      <div className="settings">
        <PageHeader title="Settings" />

        <div className="settings-group-title">Appearance</div>
        <div className="settings-group">
          <Row label="Appearance" description="Choose light, dark, or follow your system." block>
            <div className="appearance-picker" role="radiogroup" aria-label="Appearance">
              {(['light', 'dark', 'system'] as ThemePreference[]).map((m) => (
                <button key={m} type="button" role="radio" aria-checked={prefs.theme === m} className="appearance-option" onClick={() => setPref('theme', m)}>
                  <ThemeThumb mode={m} />
                  {m === 'system' ? 'Auto' : m === 'light' ? 'Light' : 'Dark'}
                </button>
              ))}
            </div>
          </Row>
          <Row icon="sparkles" tint="linear-gradient(135deg, #ff6b9a, #8b5cf6)" label="Adaptive color" description="Tint the interface with colors from the artwork that's playing.">
            <Switch checked={prefs.adaptiveAccent} onChange={(v) => setPref('adaptiveAccent', v)} ariaLabel="Adaptive color" />
          </Row>
          <Row
            icon="palette"
            tint="linear-gradient(135deg, #ffb340, #ff6a3d)"
            label="Accent color"
            description={prefs.adaptiveAccent ? 'Used when the artwork has no strong color.' : 'Used for buttons, highlights and selections.'}
            block
          >
            <div className="swatches" role="radiogroup" aria-label="Accent color" style={{ padding: '4px 0 2px 44px' }}>
              {ACCENT_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={prefs.accent.toLowerCase() === p.hex.toLowerCase()}
                  aria-label={p.label}
                  title={p.label}
                  className="swatch"
                  style={{ background: p.hex }}
                  onClick={() => setPref('accent', p.hex)}
                />
              ))}
            </div>
          </Row>
          <Row icon="drop" tint="linear-gradient(135deg, #3ac7ff, #2f6bff)" label="Ambient background" description="A soft glow behind the window drawn from the current artwork.">
            <Switch checked={prefs.ambient} onChange={(v) => setPref('ambient', v)} ariaLabel="Ambient background" />
          </Row>
          <Row icon="contrast" tint="linear-gradient(135deg, #8e8e93, #48484a)" label="Reduce transparency" description="Use solid surfaces instead of glass. Can improve performance on older hardware.">
            <Switch checked={prefs.reduceTransparency} onChange={(v) => setPref('reduceTransparency', v)} ariaLabel="Reduce transparency" />
          </Row>
        </div>

        <div className="settings-group-title">Lyrics</div>
        <div className="settings-group">
          <Row
            icon="globe"
            tint="linear-gradient(135deg, #64d2ff, #0a84ff)"
            label="Find lyrics online"
            description="When a song has no lyrics file or embedded lyrics, look up synced lyrics on LRCLIB."
          >
            <Switch checked={prefs.lyricsOnline} onChange={(v) => setPref('lyricsOnline', v)} ariaLabel="Find lyrics online" />
          </Row>
          <Row
            icon="save"
            tint="linear-gradient(135deg, #30d158, #0f9d58)"
            label="Save lyrics as .lrc files"
            description="Also write lyrics found online next to your songs, so other players and devices can use them."
          >
            <Switch checked={prefs.lyricsSaveFiles} onChange={(v) => setPref('lyricsSaveFiles', v)} ariaLabel="Save lyrics as .lrc files" />
          </Row>
          <Row icon="lyrics" tint="linear-gradient(135deg, #ff6b9a, #ff375f)" label="Lyrics text size">
            <Segmented<LyricsSize>
              ariaLabel="Lyrics text size"
              value={prefs.lyricsSize}
              onChange={(v) => setPref('lyricsSize', v)}
              options={[
                { value: 'small', label: 'S' },
                { value: 'medium', label: 'M' },
                { value: 'large', label: 'L' },
              ]}
            />
          </Row>
          <Row
            icon="stack"
            tint="linear-gradient(135deg, #8e8e93, #48484a)"
            label="Saved lyrics"
            description={
              lyricStats
                ? `${lyricStats.found.toLocaleString()} songs available offline · ${lyricStats.pinned.toLocaleString()} chosen or edited by you`
                : 'Calculating…'
            }
          >
            <button
              type="button"
              className="btn btn-gray btn-sm"
              onClick={() =>
                void clearAutomatic().then((n) => {
                  toast(n ? `Cleared ${n.toLocaleString()} downloaded lyrics` : 'Nothing to clear', { icon: 'trash' });
                  void storageStats().then(setLyricStats);
                })
              }
            >
              Clear Downloaded
            </button>
          </Row>
        </div>

        <div className="settings-group-title">Library</div>
        <div className="settings-group">
          <Row
            icon="folder"
            tint="linear-gradient(135deg, #5ac8fa, #007aff)"
            label="Music folder"
            description={prefs.musicFolder ? <span className="settings-path truncate" style={{ display: 'block' }} title={prefs.musicFolder}>{prefs.musicFolder}</span> : 'No folder chosen yet'}
          >
            <button type="button" className="btn btn-gray btn-sm" onClick={actions.chooseFolderAndScan} disabled={library.scanning}>
              {prefs.musicFolder ? 'Change…' : 'Choose…'}
            </button>
          </Row>
          <Row icon="refresh" tint="linear-gradient(135deg, #34c759, #0f9d58)" label="Rescan library" description="Pick up new, changed or removed files.">
            <button type="button" className="btn btn-gray btn-sm" onClick={actions.rescan} disabled={library.scanning}>
              {library.scanning ? (
                <>
                  <span className="spinner" style={{ width: 13, height: 13 }} /> Scanning…
                </>
              ) : (
                'Rescan'
              )}
            </button>
          </Row>
          <Row icon="stack" tint="linear-gradient(135deg, #bf5af2, #7d3cff)" label="Your library">
            <span className="muted t-callout">
              {plural(library.tracks.length, 'song')} · {plural(library.albums.length, 'album')} · {formatTotalDuration(totalSeconds)}
            </span>
          </Row>
        </div>

        <div className="settings-group-title">Keyboard Shortcuts</div>
        <div className="settings-group">
          <div className="settings-row is-block">
            <div className="shortcut-grid">
              {SHORTCUTS.map(([label, keys]) => (
                <div className="shortcut" key={label}>
                  <span>{label}</span>
                  <span className="keys">
                    {keys.map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="settings-group-title">About</div>
        <div className="settings-group">
          <div className="about">
            <BrandMark size={60} />
            <div>
              <div className="about-name">Athu Music</div>
              <div className="about-meta">
                Version {appVersion} · {platform === 'mac' ? 'macOS' : platform === 'windows' ? 'Windows' : 'Linux'}
                {isTauri ? '' : ' · Browser preview'}
              </div>
              <div className="about-meta">Built with Tauri, Rust and React. Lyrics by LRCLIB.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
