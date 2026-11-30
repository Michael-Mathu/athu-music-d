import { memo, useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent } from 'react';
import { Virtuoso } from 'react-virtuoso';
import { Artwork } from './Artwork';
import { Eq, IconButton } from './Controls';
import { Icon } from './Icon';
import { useMenu, type MenuItem } from './Menu';
import { useApp } from '../app/AppContext';
import { formatSeconds } from '../lib/format';
import type { Track } from '../types/library';

export type TrackListVariant = 'songs' | 'album' | 'playlist' | 'compact';

interface TrackListProps {
  tracks: Track[];
  variant?: TrackListVariant;
  /** Render with react-virtuoso against the main scroll container (large lists). */
  virtualized?: boolean;
  showHeader?: boolean;
  showAlbum?: boolean;
  /** Extra context-menu entries for a given track (e.g. "Remove from Playlist"). */
  extraMenu?: (track: Track) => MenuItem[];
  emptyText?: string;
  className?: string;
}

export const DRAG_MIME = 'application/x-athu-tracks';

export function setTrackDragData(e: DragEvent, ids: number[], label: string) {
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(ids));
  e.dataTransfer.setData('application/json', JSON.stringify({ type: 'track', id: ids[0], ids }));
  e.dataTransfer.setData('text/plain', label);
  const ghost = document.createElement('div');
  ghost.textContent = ids.length > 1 ? `${ids.length} songs` : label;
  Object.assign(ghost.style, {
    position: 'fixed',
    top: '-100px',
    left: '-100px',
    padding: '6px 12px',
    borderRadius: '999px',
    background: 'var(--accent)',
    color: 'var(--on-accent)',
    font: '600 12px/1.2 var(--font-sans)',
    whiteSpace: 'nowrap',
    maxWidth: '260px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  });
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 12, 14);
  window.setTimeout(() => ghost.remove(), 0);
}

export function readTrackDragData(e: DragEvent): number[] | null {
  try {
    const raw = e.dataTransfer.getData(DRAG_MIME);
    if (raw) return JSON.parse(raw) as number[];
    const legacy = JSON.parse(e.dataTransfer.getData('application/json'));
    if (legacy?.type === 'track') return legacy.ids ?? [legacy.id];
  } catch {
    /* not a track drag */
  }
  return null;
}

export function TrackList({
  tracks,
  variant = 'songs',
  virtualized = false,
  showHeader = variant === 'songs' || variant === 'playlist',
  showAlbum = true,
  extraMenu,
  emptyText = 'No songs',
  className,
}: TrackListProps) {
  const { playback, scrollEl, actions } = useApp();
  const { openMenu } = useMenu();
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const anchorRef = useRef<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const ids = useMemo(() => tracks.map((t) => t.id), [tracks]);
  const currentId = playback.currentTrackId;
  const isPlaying = playback.isPlaying;

  // Drop selections that no longer exist
  useEffect(() => {
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const valid = new Set(ids);
      const next = new Set([...prev].filter((id) => valid.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [ids]);

  const play = useCallback((index: number) => actions.playList(ids, index), [actions, ids]);

  const select = useCallback(
    (index: number, e: MouseEvent) => {
      const id = ids[index];
      setSelected((prev) => {
        if (e.shiftKey && anchorRef.current !== null) {
          const a = Math.min(anchorRef.current, index);
          const b = Math.max(anchorRef.current, index);
          return new Set(ids.slice(a, b + 1));
        }
        if (e.metaKey || e.ctrlKey) {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          anchorRef.current = index;
          return next;
        }
        anchorRef.current = index;
        return new Set([id]);
      });
    },
    [ids],
  );

  const menuFor = useCallback(
    (index: number): MenuItem[] => {
      const track = tracks[index];
      const multi = selected.has(track.id) && selected.size > 1;
      const targets = multi ? tracks.filter((t) => selected.has(t.id)) : [track];
      return actions.trackMenu(targets, {
        list: multi ? undefined : { ids, index },
        extra: !multi && extraMenu ? extraMenu(track) : undefined,
      });
    },
    [tracks, selected, actions, ids, extraMenu],
  );

  const onContext = useCallback(
    (index: number, e: MouseEvent) => {
      e.preventDefault();
      const id = ids[index];
      if (!selected.has(id)) {
        anchorRef.current = index;
        setSelected(new Set([id]));
      }
      openMenu(menuFor(index), { clientX: e.clientX, clientY: e.clientY });
    },
    [ids, selected, openMenu, menuFor],
  );

  const onMore = useCallback(
    (index: number, el: HTMLElement) => {
      openMenu(menuFor(index), el);
    },
    [openMenu, menuFor],
  );

  const onDragStart = useCallback(
    (index: number, e: DragEvent) => {
      const track = tracks[index];
      const dragIds = selected.has(track.id) && selected.size > 1 ? ids.filter((id) => selected.has(id)) : [track.id];
      setTrackDragData(e, dragIds, `${track.title} — ${track.artist}`);
    },
    [tracks, selected, ids],
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (tracks.length === 0) return;
    const current = anchorRef.current ?? -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.max(0, Math.min(tracks.length - 1, current + (e.key === 'ArrowDown' ? 1 : -1)));
      anchorRef.current = next;
      setSelected(new Set([ids[next]]));
      listRef.current
        ?.querySelector<HTMLElement>(`[data-row="${next}"]`)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && current >= 0) {
      e.preventDefault();
      play(current);
    } else if ((e.key === 'a' || e.key === 'A') && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      setSelected(new Set(ids));
    } else if (e.key === 'Escape') {
      setSelected(new Set());
    }
  };

  const toggleRef = useRef(playback.handleTogglePlayback);
  toggleRef.current = playback.handleTogglePlayback;
  const togglePlay = useCallback(() => void toggleRef.current(), []);
  const goArtist = useCallback((id: number | null) => actions.showArtist(id), [actions]);
  const goAlbum = useCallback((id: number | null) => actions.showAlbum(id), [actions]);

  const showArt = variant !== 'album';
  const listClass = [
    'tracklist',
    variant === 'album' ? 'is-album' : '',
    variant === 'compact' ? 'is-compact' : '',
    !showAlbum && variant !== 'album' ? 'no-album' : '',
    className ?? '',
  ].join(' ');

  const renderRow = (index: number, track: Track) => (
    <TrackRow
      key={track.id}
      index={index}
      track={track}
      variant={variant}
      showArt={showArt}
      showAlbum={showAlbum}
      zebra={variant === 'songs' && index % 2 === 1}
      isCurrent={track.id === currentId}
      isPlaying={isPlaying}
      selected={selected.has(track.id)}
      onSelect={select}
      onPlay={play}
      onTogglePlay={togglePlay}
      onContext={onContext}
      onMore={onMore}
      onDragStart={onDragStart}
      onArtist={goArtist}
      onAlbum={goAlbum}
    />
  );

  if (tracks.length === 0) return <div className="tl-empty">{emptyText}</div>;

  return (
    <div ref={listRef} className={listClass} role="grid" aria-rowcount={tracks.length} tabIndex={0} onKeyDown={onKeyDown}>
      {showHeader && variant !== 'compact' && (
        <div className="tl-head" role="row">
          <span>{variant === 'album' ? '#' : ''}</span>
          <span>Title</span>
          {variant !== 'album' && <span className="tl-col-artist">Artist</span>}
          {variant !== 'album' && showAlbum && <span className="tl-col-album">Album</span>}
          <span className="tl-dur">
            <Icon name="clock" size={14} />
          </span>
          <span />
        </div>
      )}
      {virtualized && scrollEl ? (
        <Virtuoso
          customScrollParent={scrollEl}
          data={tracks}
          fixedItemHeight={54}
          increaseViewportBy={400}
          computeItemKey={(_, t) => t.id}
          itemContent={(index, track) => renderRow(index, track)}
        />
      ) : (
        tracks.map((t, i) => renderRow(i, t))
      )}
    </div>
  );
}

interface RowProps {
  index: number;
  track: Track;
  variant: TrackListVariant;
  showArt: boolean;
  showAlbum: boolean;
  zebra: boolean;
  isCurrent: boolean;
  isPlaying: boolean;
  selected: boolean;
  onSelect: (index: number, e: MouseEvent) => void;
  onPlay: (index: number) => void;
  onTogglePlay: () => void;
  onContext: (index: number, e: MouseEvent) => void;
  onMore: (index: number, el: HTMLElement) => void;
  onDragStart: (index: number, e: DragEvent) => void;
  onArtist: (id: number | null) => void;
  onAlbum: (id: number | null) => void;
}

const TrackRow = memo(function TrackRow({
  index,
  track,
  variant,
  showArt,
  showAlbum,
  zebra,
  isCurrent,
  isPlaying,
  selected,
  onSelect,
  onPlay,
  onTogglePlay,
  onContext,
  onMore,
  onDragStart,
  onArtist,
  onAlbum,
}: RowProps) {
  const leadPlay = (e: MouseEvent) => {
    e.stopPropagation();
    if (isCurrent) onTogglePlay();
    else onPlay(index);
  };

  return (
    <div
      role="row"
      data-row={index}
      aria-selected={selected}
      className={['tl-row', zebra ? 'is-zebra' : '', selected ? 'is-selected' : '', isCurrent ? 'is-current' : ''].join(' ')}
      draggable
      onDragStart={(e) => onDragStart(index, e)}
      onClick={(e) => onSelect(index, e)}
      onDoubleClick={() => onPlay(index)}
      onContextMenu={(e) => onContext(index, e)}
    >
      {(
        <div className={`tl-lead ${showArt ? 'has-art' : ''}`}>
          {showArt ? (
            <Artwork src={track.cover_art_data_url} seed={track.album} size={40} radius={7} />
          ) : isCurrent ? (
            <Eq playing={isPlaying} />
          ) : (
            <span className="tl-num">{index + 1}</span>
          )}
          {showArt && isCurrent && (
            <span className="eq-overlay">
              <Eq playing={isPlaying} className="on-light" />
            </span>
          )}
          <button
            type="button"
            className={`tl-play ${isCurrent && !isPlaying ? 'is-paused-current' : ''}`}
            aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            onClick={leadPlay}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <Icon name={isCurrent && isPlaying ? 'pause' : 'play'} size={variant === 'album' ? 15 : 17} />
          </button>
        </div>
      )}
      <div className="tl-main">
        <span className="tl-title truncate">{track.title}</span>
        {(variant === 'compact' || variant === 'album') && (
          <span className="tl-sub truncate">{variant === 'compact' ? `${track.artist} · ${track.album}` : track.artist}</span>
        )}
      </div>
      {variant !== 'album' && variant !== 'compact' && (
        <div className="tl-cell tl-col-artist truncate">
          <button
            type="button"
            className="tl-link truncate"
            onClick={(e) => {
              e.stopPropagation();
              onArtist(track.artist_id);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            {track.artist}
          </button>
        </div>
      )}
      {variant !== 'album' && variant !== 'compact' && showAlbum && (
        <div className="tl-cell tl-col-album truncate">
          <button
            type="button"
            className="tl-link truncate"
            onClick={(e) => {
              e.stopPropagation();
              onAlbum(track.album_id);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            {track.album}
          </button>
        </div>
      )}
      <span className="tl-dur">{formatSeconds(track.duration)}</span>
      <IconButton
        icon="more"
        label="More"
        size="sm"
        noTip
        className="tl-more"
        onClick={(e) => {
          e.stopPropagation();
          onMore(index, e.currentTarget);
        }}
        onDoubleClick={(e) => e.stopPropagation()}
      />
    </div>
  );
});
