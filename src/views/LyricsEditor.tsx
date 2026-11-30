import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../app/AppContext';
import { Artwork } from '../components/Artwork';
import { PageHeader } from '../components/Collections';
import { EmptyState, IconButton } from '../components/Controls';
import { Dialog } from '../components/Dialog';
import { Icon } from '../components/Icon';
import { useMenu } from '../components/Menu';
import { useToast } from '../components/Toast';
import { useActiveLyricIndex, useClockPosition, usePlaybackClock } from '../lib/clock';
import { parseLrc, toLrc } from '../lib/lrc';
import { sourceLabel } from '../lib/lyrics';

interface EditorLine {
  time: number | null;
  text: string;
}

const fmt = (ms: number) => {
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
};

const fromRaw = (raw: string): EditorLine[] => {
  const p = parseLrc(raw);
  if (p.synced) return p.lines.map((l) => ({ time: l.time, text: l.text }));
  return p.plain.map((text) => ({ time: null, text }));
};

function LiveClock() {
  const pos = useClockPosition();
  return (
    <span className="editor-clock" aria-label="Current position">
      <Icon name="clock" size={14} strokeWidth={2} />
      {fmt(pos)}
    </span>
  );
}

export function LyricsEditor() {
  const { playback, back, lyrics: api, openLyricsSearch } = useApp();
  const { toast } = useToast();
  const { openMenu } = useMenu();
  const clock = usePlaybackClock();
  const track = playback.currentTrack;
  const [lines, setLines] = useState<EditorLine[]>([]);
  const [target, setTarget] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Load lyrics for the current song unless there are unsaved edits for it.
  const loadedFor = useRef<number | null>(null);
  useEffect(() => {
    if (!track) return;
    if (loadedFor.current === track.id && dirty) return;
    const l = api.lyrics;
    const next = l && l.status === 'found' ? fromRaw(l.raw) : [];
    setLines(next);
    setTarget(Math.max(0, next.findIndex((x) => x.time === null)));
    setDirty(false);
    loadedFor.current = track.id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id, api.lyrics]);

  const edit = (fn: (prev: EditorLine[]) => EditorLine[]) => {
    setLines(fn);
    setDirty(true);
  };

  const stamp = useCallback(
    (index: number) => {
      const t = Math.max(0, Math.round(clock.now()));
      setLines((prev) => prev.map((l, i) => (i === index ? { ...l, time: t } : l)));
      setDirty(true);
      setTarget((cur) => (index === cur ? Math.min(index + 1, lines.length - 1) : cur));
    },
    [clock, lines.length],
  );

  // Tap-to-sync: Enter stamps the highlighted line when focus isn't in a text field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.closest('[role="dialog"], .menu'))) return;
      if (e.key === 'Enter' && lines.length > 0 && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        stamp(target);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stamp, target, lines.length]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-line="${target}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [target]);

  const timed = useMemo(
    () =>
      lines
        .map((l, i) => ({ t: l.time, i }))
        .filter((x): x is { t: number; i: number } => x.t !== null)
        .sort((a, b) => a.t - b.t),
    [lines],
  );
  const timedLines = useMemo(() => timed.map((x) => ({ time: x.t })), [timed]);
  const activeTimed = useActiveLyricIndex(timedLines, 0);
  const currentIdx = activeTimed >= 0 ? timed[activeTimed]?.i ?? -1 : -1;
  const outOfOrder = useMemo(() => {
    let last = -1;
    for (const l of lines) {
      if (l.time === null) continue;
      if (l.time < last) return true;
      last = l.time;
    }
    return false;
  }, [lines]);

  const serialize = () =>
    toLrc(
      lines.filter((l) => l.text.trim() || l.time !== null),
      { title: track?.title, artist: track?.artist, album: track?.album, lengthSec: track?.duration },
    );

  const save = async () => {
    if (!track) return;
    setSaving(true);
    try {
      const { fileWritten } = await api.saveEdited(serialize(), track);
      setDirty(false);
      toast(fileWritten ? 'Lyrics saved — also written as a .lrc file next to the song' : 'Lyrics saved in Athu', { icon: 'save' });
    } catch (err) {
      console.error(err);
      toast("Couldn't save lyrics", { icon: 'info' });
    } finally {
      setSaving(false);
    }
  };

  const shiftAll = (delta: number) => edit((prev) => prev.map((l) => (l.time === null ? l : { ...l, time: Math.max(0, l.time + delta) })));

  const applyRaw = (raw: string, message: string) => {
    const parsed = fromRaw(raw);
    edit(() => parsed);
    setTarget(Math.max(0, parsed.findIndex((l) => l.time === null)));
    toast(message);
  };

  const moreMenu = (el: HTMLElement) =>
    openMenu(
      [
        { heading: 'Timing' },
        { label: 'Shift All 0.5 s Earlier', icon: 'chevronLeft', onSelect: () => shiftAll(-500) },
        { label: 'Shift All 0.1 s Earlier', icon: 'chevronLeft', onSelect: () => shiftAll(-100) },
        { label: 'Shift All 0.1 s Later', icon: 'chevronRight', onSelect: () => shiftAll(100) },
        { label: 'Shift All 0.5 s Later', icon: 'chevronRight', onSelect: () => shiftAll(500) },
        {
          label: 'Sort Lines by Time',
          icon: 'sort',
          disabled: !outOfOrder,
          onSelect: () =>
            edit((prev) => {
              const t = prev.filter((l) => l.time !== null).sort((a, b) => a.time! - b.time!);
              return [...t, ...prev.filter((l) => l.time === null)];
            }),
        },
        { label: 'Clear All Timings', icon: 'close', onSelect: () => edit((prev) => prev.map((l) => ({ ...l, time: null }))) },
        { separator: true },
        {
          label: 'Copy as LRC',
          icon: 'import',
          onSelect: () =>
            void navigator.clipboard
              ?.writeText(serialize())
              .then(() => toast('LRC copied to clipboard'))
              .catch(() => toast("Couldn't access the clipboard", { icon: 'info' })),
        },
        {
          label: 'Discard Changes',
          icon: 'refresh',
          disabled: !dirty,
          onSelect: () => (api.lyrics && api.lyrics.status === 'found' ? applyRaw(api.lyrics.raw, 'Changes discarded') : edit(() => [])),
        },
      ],
      el,
    );

  if (!track) {
    return (
      <div className="page view-enter">
        <PageHeader title="Lyrics Editor" />
        <EmptyState icon="pencil" title="Nothing Playing" description="Start a song, then come back here to write or sync its lyrics line by line." />
      </div>
    );
  }

  const timedCount = lines.filter((l) => l.time !== null).length;
  const src = api.lyrics && api.lyrics.status === 'found' ? sourceLabel(api.lyrics) : null;
  const searchOnline = () => openLyricsSearch({ track, onPick: (c) => applyRaw(c.raw, 'Lyrics loaded — review and Save') });

  return (
    <div className="page view-enter" style={{ maxWidth: 1000 }}>
      <PageHeader
        title="Lyrics Editor"
        subtitle={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, maxWidth: '100%' }}>
            <Artwork src={track.cover_art_data_url} seed={track.album} size={22} radius={5} />
            <span className="truncate">
              {track.title} — {track.artist}
              {src ? ` · from ${src}` : ''}
            </span>
          </span>
        }
      >
        <button type="button" className="btn btn-gray" onClick={back}>
          Done
        </button>
        <button type="button" className="btn btn-filled" onClick={() => void save()} disabled={saving || lines.length === 0 || (!dirty && api.lyrics?.source === 'edited')}>
          <Icon name="save" size={16} /> {saving ? 'Saving…' : dirty || api.lyrics?.source !== 'edited' ? 'Save' : 'Saved'}
        </button>
      </PageHeader>

      <div className="editor-toolbar">
        <LiveClock />
        <IconButton icon={playback.isPlaying ? 'pause' : 'play'} label={playback.isPlaying ? 'Pause' : 'Play'} onClick={() => void playback.handleTogglePlayback()} />
        <IconButton icon="rewind" label="Back 5 seconds" onClick={() => void playback.handleSeek(Math.max(0, clock.now() - 5000))} />
        <span className="spacer" />
        <span className={`chip ${timedCount === lines.length && lines.length ? 'is-accent' : ''}`}>
          {timedCount}/{lines.length} synced
        </span>
        {outOfOrder && (
          <span className="chip" style={{ color: 'var(--danger)' }}>
            Out of order
          </span>
        )}
        <button type="button" className="btn btn-gray btn-sm" onClick={() => setPasteOpen(true)}>
          <Icon name="import" size={15} /> Paste
        </button>
        <button type="button" className="btn btn-gray btn-sm" onClick={searchOnline}>
          <Icon name="globe" size={15} /> Search Online
        </button>
        <button type="button" className="btn btn-tinted btn-sm" onClick={() => stamp(target)} disabled={!lines.length} title="Stamp the highlighted line (Enter)">
          <Icon name="timer" size={15} /> Stamp Line
          <kbd style={{ height: 18, minWidth: 18, background: 'transparent', boxShadow: 'none', color: 'inherit' }}>↵</kbd>
        </button>
        <IconButton icon="more" label="More" onClick={(e) => moreMenu(e.currentTarget)} />
      </div>

      {lines.length === 0 ? (
        <EmptyState icon="lyrics" title="Start Writing" description="Add lines by hand, paste lyrics you already have, or search the online database.">
          <button type="button" className="btn btn-filled" onClick={() => edit(() => [{ time: null, text: '' }])}>
            <Icon name="plus" size={15} /> Add First Line
          </button>
          <button type="button" className="btn btn-gray" onClick={searchOnline}>
            <Icon name="globe" size={15} /> Search Online
          </button>
        </EmptyState>
      ) : (
        <>
          <p className="t-footnote faint" style={{ margin: '0 0 10px 4px' }}>
            Play the song and press <kbd>↵</kbd> as each highlighted line begins. Click a timestamp to jump there.
          </p>
          <div ref={listRef}>
            {lines.map((line, idx) => (
              <div
                key={idx}
                data-line={idx}
                className={`editor-line ${idx === currentIdx ? 'is-current' : ''} ${idx === target ? 'is-target' : ''}`}
                onClick={() => setTarget(idx)}
              >
                <button
                  type="button"
                  className={`editor-time ${line.time !== null ? 'is-set' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (line.time !== null) void playback.handleSeek(line.time);
                    else stamp(idx);
                  }}
                  title={line.time !== null ? 'Jump here' : 'Stamp current time'}
                >
                  {line.time !== null ? fmt(line.time) : '--:--.--'}
                </button>
                <input
                  className="editor-input"
                  value={line.text}
                  placeholder={line.time !== null ? '(instrumental break)' : 'Lyric line…'}
                  onFocus={() => setTarget(idx)}
                  onChange={(e) => edit((prev) => prev.map((l, i) => (i === idx ? { ...l, text: e.target.value } : l)))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      edit((prev) => [...prev.slice(0, idx + 1), { time: null, text: '' }, ...prev.slice(idx + 1)]);
                      window.setTimeout(() => listRef.current?.querySelector<HTMLInputElement>(`[data-line="${idx + 1}"] input`)?.focus(), 0);
                    } else if (e.key === 'Backspace' && !line.text && lines.length > 1) {
                      e.preventDefault();
                      edit((prev) => prev.filter((_, i) => i !== idx));
                      window.setTimeout(() => listRef.current?.querySelector<HTMLInputElement>(`[data-line="${Math.max(0, idx - 1)}"] input`)?.focus(), 0);
                    }
                  }}
                />
                <div className="editor-actions">
                  <IconButton
                    icon="timer"
                    label="Stamp current time"
                    size="sm"
                    iconSize={15}
                    noTip
                    onClick={(e) => {
                      e.stopPropagation();
                      stamp(idx);
                    }}
                  />
                  <IconButton
                    icon="chevronLeft"
                    label="0.1 s earlier"
                    size="sm"
                    iconSize={14}
                    noTip
                    disabled={line.time === null}
                    onClick={(e) => {
                      e.stopPropagation();
                      edit((prev) => prev.map((l, i) => (i === idx && l.time !== null ? { ...l, time: Math.max(0, l.time - 100) } : l)));
                    }}
                  />
                  <IconButton
                    icon="chevronRight"
                    label="0.1 s later"
                    size="sm"
                    iconSize={14}
                    noTip
                    disabled={line.time === null}
                    onClick={(e) => {
                      e.stopPropagation();
                      edit((prev) => prev.map((l, i) => (i === idx && l.time !== null ? { ...l, time: l.time + 100 } : l)));
                    }}
                  />
                  <IconButton
                    icon="trash"
                    label="Delete line"
                    size="sm"
                    iconSize={15}
                    noTip
                    onClick={(e) => {
                      e.stopPropagation();
                      edit((prev) => prev.filter((_, i) => i !== idx));
                    }}
                  />
                </div>
              </div>
            ))}
            <button type="button" className="editor-add" onClick={() => edit((prev) => [...prev, { time: null, text: '' }])}>
              <Icon name="plus" size={16} /> Add Line
            </button>
          </div>
        </>
      )}

      <PasteDialog open={pasteOpen} onClose={() => setPasteOpen(false)} onApply={(text) => applyRaw(text, 'Lyrics imported — review and Save')} />
    </div>
  );
}

function PasteDialog({ open, onClose, onApply }: { open: boolean; onClose: () => void; onApply: (text: string) => void }) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (open) setText('');
  }, [open]);
  return (
    <Dialog open={open} onClose={onClose} label="Paste Lyrics" width={560}>
      <div className="dialog-icon">
        <Icon name="import" size={24} />
      </div>
      <div className="dialog-title">Paste Lyrics</div>
      <p className="dialog-desc">Paste plain lyrics (one line per row) or a full LRC file with timestamps.</p>
      <textarea className="textarea" data-autofocus value={text} onChange={(e) => setText(e.target.value)} placeholder={'[00:12.30] First line\n[00:16.10] Second line'} rows={10} />
      <div className="dialog-actions">
        <button type="button" className="btn btn-gray" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-filled"
          disabled={!text.trim()}
          onClick={() => {
            onApply(text);
            onClose();
          }}
        >
          Import
        </button>
      </div>
    </Dialog>
  );
}
