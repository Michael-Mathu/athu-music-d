import { useCallback, useEffect, useState } from 'react';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { cleanTitle, primaryArtist, searchLyrics, type LyricsCandidate } from '../lib/lyrics';
import { parseLrc } from '../lib/lrc';
import { formatSeconds } from '../lib/format';
import type { Track } from '../types/library';

function matchLabel(score: number): { label: string; tone: 'great' | 'good' | 'weak' } {
  if (score >= 85) return { label: 'Best match', tone: 'great' };
  if (score >= 55) return { label: 'Good match', tone: 'good' };
  return { label: 'Weak match', tone: 'weak' };
}

export function LyricsSearchDialog({
  open,
  onClose,
  track,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  track: Track | null;
  onPick: (c: LyricsCandidate) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LyricsCandidate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const run = useCallback(
    async (q: string) => {
      if (!q.trim()) return;
      setLoading(true);
      setError(null);
      setExpanded(null);
      try {
        const r = await searchLyrics(q, track ?? undefined);
        setResults(r);
        if (r.length) setExpanded(r[0].id);
      } catch {
        setError("Couldn't reach the lyrics service. Check your internet connection and try again.");
        setResults(null);
      } finally {
        setLoading(false);
      }
    },
    [track],
  );

  useEffect(() => {
    if (!open) return;
    const q = track ? `${cleanTitle(track.title)} ${primaryArtist(track.artist)}`.trim() : '';
    setQuery(q);
    setResults(null);
    if (q) void run(q);
  }, [open, track, run]);

  const choose = (c: LyricsCandidate) => {
    if (!c.raw) return;
    onPick(c);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} label="Search Lyrics" width={640}>
      <div className="lsearch-head">
        <div className="dialog-icon" style={{ marginBottom: 0 }}>
          <Icon name="lyrics" size={24} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="dialog-title" style={{ marginBottom: 2 }}>
            Find Lyrics
          </div>
          <p className="dialog-desc truncate" style={{ margin: 0 }}>
            {track ? `For “${track.title}” · ${track.artist} · ${formatSeconds(track.duration)}` : 'Search the LRCLIB community database'}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <label className="field lg" style={{ flex: 1 }}>
          <Icon name="search" size={16} />
          <input
            data-autofocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void run(query);
            }}
            placeholder="Song title and artist"
            spellCheck={false}
          />
        </label>
        <button type="button" className="btn btn-filled btn-lg" onClick={() => void run(query)} disabled={loading || !query.trim()}>
          Search
        </button>
      </div>

      <div className="lsearch-results">
        {loading && (
          <div className="lsearch-state">
            <span className="spinner" />
            Searching…
          </div>
        )}
        {!loading && error && <div className="lsearch-state">{error}</div>}
        {!loading && results && results.length === 0 && (
          <div className="lsearch-state">No lyrics found. Try a shorter search — just the song title often works best.</div>
        )}
        {!loading &&
          results?.slice(0, 12).map((c) => {
            const m = matchLabel(c.score);
            const delta = track && c.duration ? Math.round(c.duration - track.duration) : null;
            const isOpen = expanded === c.id;
            const preview = isOpen ? parseLrc(c.raw).plain.filter((l) => l.trim()).slice(0, 6) : [];
            return (
              <div key={c.id} className={`lsearch-item ${isOpen ? 'is-open' : ''}`}>
                <button type="button" className="lsearch-row" onClick={() => setExpanded(isOpen ? null : c.id)} onDoubleClick={() => choose(c)}>
                  <span className={`lsearch-match is-${m.tone}`} title={`Match score ${c.score}`}>
                    {m.label}
                  </span>
                  <span className="tl-main" style={{ flex: 1 }}>
                    <span className="tl-title truncate">{c.title}</span>
                    <span className="tl-sub truncate">
                      {c.artist}
                      {c.album ? ` · ${c.album}` : ''}
                    </span>
                  </span>
                  <span className="lsearch-meta">
                    <span className="tnum">{c.duration ? formatSeconds(c.duration) : '—'}</span>
                    {delta !== null && Math.abs(delta) >= 1 && (
                      <span className={`lsearch-delta ${Math.abs(delta) <= 2 ? 'is-close' : ''}`}>
                        {delta > 0 ? '+' : '−'}
                        {Math.abs(delta)}s
                      </span>
                    )}
                  </span>
                  <span className={`result-badge ${c.synced ? '' : 'is-plain'}`}>{c.instrumental && !c.raw ? 'INSTRUMENTAL' : c.synced ? 'SYNCED' : 'PLAIN'}</span>
                </button>
                {isOpen && (
                  <div className="lsearch-preview">
                    {preview.length ? (
                      <div className="lsearch-lines">
                        {preview.map((l, i) => (
                          <div key={i}>{l}</div>
                        ))}
                      </div>
                    ) : (
                      <div className="muted">{c.instrumental ? 'This version is marked as instrumental.' : 'No preview available.'}</div>
                    )}
                    <button type="button" className="btn btn-filled btn-sm" disabled={!c.raw} onClick={() => choose(c)}>
                      <Icon name="check" size={14} strokeWidth={2.2} /> Use These Lyrics
                    </button>
                  </div>
                )}
              </div>
            );
          })}
      </div>

      <div className="dialog-actions" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="t-footnote faint">Lyrics from LRCLIB · community maintained</span>
        <button type="button" className="btn btn-gray" onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  );
}
