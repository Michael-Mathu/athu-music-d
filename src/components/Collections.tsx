import { memo, useRef, type MouseEvent, type ReactNode } from 'react';
import { Artwork } from './Artwork';
import { ArtistAvatar } from './ArtistAvatar';
import { IconButton } from './Controls';
import { Icon } from './Icon';
import { useMenu, type MenuItem } from './Menu';
import { seededGradient } from '../lib/color';
import type { SortOption } from '../hooks/useSort';

/* Playlist mosaic cover ---------------------------------------------------- */
export const PlaylistMosaic = memo(function PlaylistMosaic({
  covers,
  name,
  size,
  radius = 12,
  className,
}: {
  covers: (string | null | undefined)[];
  name: string;
  size?: number | string;
  radius?: number;
  className?: string;
}) {
  const unique = [...new Set(covers.filter((c): c is string => !!c))].slice(0, 4);
  const style: React.CSSProperties = { borderRadius: radius, ['--art-r' as string]: `${radius}px` };
  if (size !== undefined) {
    style.width = size;
    style.height = size;
  }
  if (unique.length < 4) {
    if (unique.length >= 1) return <Artwork src={unique[0]} size={size} radius={radius} className={className} />;
    const [a, b] = seededGradient(name);
    return (
      <div className={`art ${className ?? ''}`} style={{ ...style, background: `linear-gradient(145deg, ${a}, ${b})` }}>
        <div className="art-placeholder" style={{ color: 'rgba(255,255,255,0.85)' }}>
          <Icon name="playlist" size={typeof size === 'number' ? Math.max(12, size * 0.4) : 44} strokeWidth={1.6} />
        </div>
      </div>
    );
  }
  return (
    <div
      className={`art is-loaded ${className ?? ''}`}
      style={{ ...style, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr' }}
    >
      {unique.map((src, i) => (
        <img key={i} src={src} alt="" draggable={false} style={{ position: 'static', width: '100%', height: '100%', objectFit: 'cover', opacity: 1 }} />
      ))}
    </div>
  );
});

/* Page header -------------------------------------------------------------- */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  eyebrow?: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {eyebrow && <div className="home-greeting">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <div className="page-subtitle">{subtitle}</div>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

/* Section with a horizontally scrolling shelf ------------------------------ */
export function Shelf({
  title,
  onSeeAll,
  children,
  itemWidth,
}: {
  title: string;
  onSeeAll?: () => void;
  children: ReactNode;
  itemWidth?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
  };
  return (
    <section className="section">
      <div className="section-head">
        <h2>{title}</h2>
        <div className="shelf-arrows">
          <IconButton icon="chevronLeft" label="Scroll left" size="sm" iconSize={15} noTip onClick={() => scroll(-1)} />
          <IconButton icon="chevronRight" label="Scroll right" size="sm" iconSize={15} noTip onClick={() => scroll(1)} />
        </div>
        {onSeeAll && (
          <button type="button" className="section-link" onClick={onSeeAll} style={{ marginLeft: 4 }}>
            See All <Icon name="chevronRight" size={13} strokeWidth={2.2} />
          </button>
        )}
      </div>
      <div className="shelf" ref={ref} style={itemWidth ? ({ ['--shelf-item' as string]: `${itemWidth}px` } as React.CSSProperties) : undefined}>
        {children}
      </div>
    </section>
  );
}

/* Media card (albums, playlists) ------------------------------------------ */
export const MediaCard = memo(function MediaCard({
  title,
  subtitle,
  art,
  onOpen,
  onPlay,
  menu,
  delay = 0,
}: {
  title: string;
  subtitle?: string;
  art: ReactNode;
  onOpen: () => void;
  onPlay?: () => void;
  menu?: () => MenuItem[];
  delay?: number;
}) {
  const { openMenu } = useMenu();
  const onContextMenu = (e: MouseEvent) => {
    if (!menu) return;
    e.preventDefault();
    openMenu(menu(), { clientX: e.clientX, clientY: e.clientY });
  };
  return (
    <div
      className="card"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
      }}
      onContextMenu={onContextMenu}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div className="card-art">
        {art}
        {onPlay && (
          <button
            type="button"
            className="card-play"
            aria-label={`Play ${title}`}
            onClick={(e) => {
              e.stopPropagation();
              onPlay();
            }}
          >
            <Icon name="play" size={18} />
          </button>
        )}
        {menu && (
          <IconButton
            icon="more"
            label="More"
            size="sm"
            noTip
            className="card-more"
            onClick={(e) => {
              e.stopPropagation();
              openMenu(menu(), e.currentTarget);
            }}
          />
        )}
      </div>
      <div className="card-title truncate">{title}</div>
      {subtitle && <div className="card-sub truncate">{subtitle}</div>}
    </div>
  );
});

/* Artist card -------------------------------------------------------------- */
export const ArtistCard = memo(function ArtistCard({
  name,
  subtitle,
  onOpen,
  menu,
}: {
  name: string;
  subtitle?: string;
  onOpen: () => void;
  menu?: () => MenuItem[];
}) {
  const { openMenu } = useMenu();
  return (
    <div
      className="card is-round"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
      }}
      onContextMenu={(e) => {
        if (!menu) return;
        e.preventDefault();
        openMenu(menu(), { clientX: e.clientX, clientY: e.clientY });
      }}
    >
      <div className="card-art">
        <ArtistAvatar name={name} />
      </div>
      <div className="card-title truncate" style={{ maxWidth: '100%' }}>
        {name}
      </div>
      {subtitle && (
        <div className="card-sub truncate" style={{ maxWidth: '100%' }}>
          {subtitle}
        </div>
      )}
    </div>
  );
});

/* Sort menu ----------------------------------------------------------------- */
const SORT_LABELS: Record<SortOption, string> = {
  name_asc: 'Title (A–Z)',
  name_desc: 'Title (Z–A)',
  date_desc: 'Recently Added',
  date_asc: 'Oldest First',
};

export function SortButton({ value, onChange }: { value: SortOption; onChange: (v: SortOption) => void }) {
  const { openMenu } = useMenu();
  return (
    <button
      type="button"
      className="btn btn-gray btn-sm"
      aria-haspopup="menu"
      onClick={(e) =>
        openMenu(
          [
            { heading: 'Sort By' },
            ...(Object.keys(SORT_LABELS) as SortOption[]).map((k) => ({
              label: SORT_LABELS[k],
              checked: k === value,
              onSelect: () => onChange(k),
            })),
          ],
          e.currentTarget,
        )
      }
    >
      <Icon name="sort" size={15} />
      {SORT_LABELS[value]}
      <Icon name="chevronDown" size={12} strokeWidth={2.2} />
    </button>
  );
}

/* Inline filter field -------------------------------------------------------- */
export function FilterField({
  value,
  onChange,
  placeholder = 'Filter',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="field page-filter">
      <Icon name="search" size={15} />
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onChange('');
        }}
        spellCheck={false}
      />
      {value && (
        <button type="button" aria-label="Clear filter" onClick={() => onChange('')} style={{ display: 'grid', color: 'var(--label-3)' }}>
          <Icon name="close" size={13} strokeWidth={2.2} />
        </button>
      )}
    </label>
  );
}
