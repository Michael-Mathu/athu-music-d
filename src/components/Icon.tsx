import type { CSSProperties, ReactNode } from 'react';

/* A small, consistent icon family in the spirit of SF Symbols: 24px grid,
   rounded caps and joins, optical weight tuned for 16–22px rendering.
   Transport glyphs are filled; everything else is stroked. */

function gearPath(): string {
  const cx = 12;
  const cy = 12;
  const teeth = 8;
  const rO = 9.6;
  const rI = 7.4;
  const step = (Math.PI * 2) / teeth;
  const pts: string[] = [];
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step - Math.PI / 2;
    const seq: [number, number][] = [
      [rI, a - step * 0.36],
      [rO, a - step * 0.17],
      [rO, a + step * 0.17],
      [rI, a + step * 0.36],
    ];
    for (const [r, ang] of seq) pts.push(`${(cx + r * Math.cos(ang)).toFixed(2)} ${(cy + r * Math.sin(ang)).toFixed(2)}`);
  }
  return `M${pts.join(' L')} Z`;
}
const GEAR = gearPath();

const FORWARD =
  'M2.6 6.7v10.6c0 .8.9 1.3 1.6.8l6.9-4.8v4c0 .8.9 1.3 1.6.8l8.2-5.3c.6-.4.6-1.3 0-1.7l-8.2-5.3c-.7-.5-1.6 0-1.6.8v4L4.2 5.9c-.7-.5-1.6 0-1.6.8z';

type Glyph = { fill?: boolean; body: ReactNode };

const G: Record<string, Glyph> = {
  play: { fill: true, body: <path d="M7.5 4.9v14.2c0 .9 1 1.5 1.8 1l11.3-7.1c.7-.4.7-1.5 0-1.9L9.3 3.9c-.8-.5-1.8.1-1.8 1z" /> },
  pause: {
    fill: true,
    body: (
      <>
        <rect x="5.5" y="4" width="4.6" height="16" rx="1.5" />
        <rect x="13.9" y="4" width="4.6" height="16" rx="1.5" />
      </>
    ),
  },
  forward: { fill: true, body: <path d={FORWARD} /> },
  backward: { fill: true, body: <path d={FORWARD} transform="matrix(-1 0 0 1 24 0)" /> },
  shuffle: {
    body: (
      <>
        <path d="M3 7h2.8c2.2 0 3.6 1 4.8 2.8l2.8 4.4c1.2 1.8 2.6 2.8 4.8 2.8H21" />
        <path d="M3 17h2.8c1.5 0 2.6-.5 3.5-1.4" />
        <path d="M14.7 8.4c.9-.9 2-1.4 3.5-1.4H21" />
        <path d="M18.2 4.2 21 7l-2.8 2.8" />
        <path d="M18.2 14.2 21 17l-2.8 2.8" />
      </>
    ),
  },
  repeat: {
    body: (
      <>
        <path d="M17.2 2.8 20.4 6l-3.2 3.2" />
        <path d="M3.6 11.2V10a4 4 0 0 1 4-4h12.8" />
        <path d="M6.8 21.2 3.6 18l3.2-3.2" />
        <path d="M20.4 12.8V14a4 4 0 0 1-4 4H3.6" />
      </>
    ),
  },
  repeatOne: {
    body: (
      <>
        <path d="M17.2 2.8 20.4 6l-3.2 3.2" />
        <path d="M3.6 11.2V10a4 4 0 0 1 4-4h12.8" />
        <path d="M6.8 21.2 3.6 18l3.2-3.2" />
        <path d="M20.4 12.8V14a4 4 0 0 1-4 4H3.6" />
        <path d="M11 10.6l1.4-.9v4.6" strokeWidth="1.6" />
      </>
    ),
  },
  volume0: {
    body: (
      <>
        <path d="M11 5.2 6.6 8.8H4.2a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h2.4l4.4 3.6z" />
        <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
      </>
    ),
  },
  volume1: {
    body: (
      <>
        <path d="M11 5.2 6.6 8.8H4.2a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h2.4l4.4 3.6z" />
        <path d="M15.2 9.4a3.8 3.8 0 0 1 0 5.2" />
      </>
    ),
  },
  volume2: {
    body: (
      <>
        <path d="M11 5.2 6.6 8.8H4.2a1 1 0 0 0-1 1v4.4a1 1 0 0 0 1 1h2.4l4.4 3.6z" />
        <path d="M15.2 9.4a3.8 3.8 0 0 1 0 5.2" />
        <path d="M18.1 6.6a7.8 7.8 0 0 1 0 10.8" />
      </>
    ),
  },
  search: {
    body: (
      <>
        <circle cx="10.6" cy="10.6" r="6.4" />
        <path d="M15.4 15.4 20.6 20.6" />
      </>
    ),
  },
  home: {
    body: (
      <path d="M4 10.4 12 4l8 6.4v8.4a1.7 1.7 0 0 1-1.7 1.7h-3.6v-5.4a1.2 1.2 0 0 0-1.2-1.2h-3a1.2 1.2 0 0 0-1.2 1.2v5.4H5.7A1.7 1.7 0 0 1 4 18.8z" />
    ),
  },
  note: {
    body: (
      <>
        <path d="M9 17.6V6.3l10-2.1v11.4" />
        <circle cx="6.6" cy="17.6" r="2.4" />
        <circle cx="16.6" cy="15.6" r="2.4" />
      </>
    ),
  },
  albums: {
    body: (
      <>
        <rect x="3.8" y="7.6" width="16.4" height="13" rx="2.6" />
        <path d="M6.4 4.8h11.2" />
        <circle cx="12" cy="14.1" r="2.6" />
      </>
    ),
  },
  mic: {
    body: (
      <>
        <circle cx="15.3" cy="8.7" r="4.6" />
        <path d="M12 12 4.6 19.1a1.4 1.4 0 0 0 0 2l.3.3a1.4 1.4 0 0 0 2 0L14 14" />
        <path d="M12.1 5.6l6.3 6.3" />
      </>
    ),
  },
  playlist: {
    body: (
      <>
        <path d="M3.6 6.4h10.4M3.6 11h10.4M3.6 15.6H10" />
        <path d="M19 16.2V5.4l2.4-.6" />
        <circle cx="16.8" cy="16.4" r="2.3" />
      </>
    ),
  },
  queue: {
    body: (
      <>
        <path d="M8.6 6.5h11.8M8.6 12h11.8M8.6 17.5h11.8" />
        <circle cx="4.4" cy="6.5" r="0.6" strokeWidth="2.2" />
        <circle cx="4.4" cy="12" r="0.6" strokeWidth="2.2" />
        <circle cx="4.4" cy="17.5" r="0.6" strokeWidth="2.2" />
      </>
    ),
  },
  lyrics: {
    body: (
      <>
        <path d="M5.2 4.8h13.6a2.2 2.2 0 0 1 2.2 2.2v8.2a2.2 2.2 0 0 1-2.2 2.2h-6.6L7.6 21v-3.6H5.2A2.2 2.2 0 0 1 3 15.2V7a2.2 2.2 0 0 1 2.2-2.2z" />
        <path d="M8.4 9.4h2.2v2c0 1-.5 1.8-1.5 2.2M13.4 9.4h2.2v2c0 1-.5 1.8-1.5 2.2" />
      </>
    ),
  },
  gear: {
    body: (
      <>
        <path d={GEAR} />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
  },
  more: {
    fill: true,
    body: (
      <>
        <circle cx="5.6" cy="12" r="1.7" />
        <circle cx="12" cy="12" r="1.7" />
        <circle cx="18.4" cy="12" r="1.7" />
      </>
    ),
  },
  chevronLeft: { body: <path d="M14.6 5.4 8 12l6.6 6.6" /> },
  chevronRight: { body: <path d="M9.4 5.4 16 12l-6.6 6.6" /> },
  chevronDown: { body: <path d="M5.4 9.2 12 15.8l6.6-6.6" /> },
  chevronUp: { body: <path d="M5.4 14.8 12 8.2l6.6 6.6" /> },
  plus: { body: <path d="M12 5v14M5 12h14" /> },
  close: { body: <path d="M6.4 6.4l11.2 11.2M17.6 6.4 6.4 17.6" /> },
  check: { body: <path d="M5 12.6l4.4 4.4L19 7.4" /> },
  trash: {
    body: (
      <>
        <path d="M4.4 6.6h15.2" />
        <path d="M9.4 6.6V5a1.6 1.6 0 0 1 1.6-1.6h2A1.6 1.6 0 0 1 14.6 5v1.6" />
        <path d="M6.4 6.6l.9 12.2a1.9 1.9 0 0 0 1.9 1.8h5.6a1.9 1.9 0 0 0 1.9-1.8l.9-12.2" />
        <path d="M10 10.6v6M14 10.6v6" />
      </>
    ),
  },
  folder: {
    body: <path d="M3.4 7.4a2 2 0 0 1 2-2h3.8l2 2.2h7.4a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2z" />,
  },
  folderPlus: {
    body: (
      <>
        <path d="M3.4 7.4a2 2 0 0 1 2-2h3.8l2 2.2h7.4a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2z" />
        <path d="M12 10.8v5M9.5 13.3h5" />
      </>
    ),
  },
  download: {
    body: (
      <>
        <circle cx="12" cy="12" r="8.6" />
        <path d="M12 7.8v7.6M8.8 12.4 12 15.6l3.2-3.2" />
      </>
    ),
  },
  pencil: {
    body: (
      <>
        <path d="M15.4 4.6a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19l-4.6 1 1-4.6z" />
        <path d="M13.6 6.4l4 4" />
      </>
    ),
  },
  clock: {
    body: (
      <>
        <circle cx="12" cy="12" r="8.6" />
        <path d="M12 7.4V12l3 2.2" />
      </>
    ),
  },
  sparkles: {
    body: (
      <>
        <path d="M10.5 3.5l1.7 4.8 4.8 1.7-4.8 1.7-1.7 4.8-1.7-4.8L4 10l4.8-1.7z" />
        <path d="M18 14.5v5M15.5 17h5" />
      </>
    ),
  },
  expand: { body: <path d="M14 4h6v6M20 4l-6.6 6.6M10 20H4v-6M4 20l6.6-6.6" /> },
  collapse: { body: <path d="M20 10h-6V4M14 10l6.6-6.6M4 14h6v6M10 14l-6.6 6.6" /> },
  fullscreen: { body: <path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" /> },
  sun: {
    body: (
      <>
        <circle cx="12" cy="12" r="3.8" />
        <path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" />
      </>
    ),
  },
  moon: { body: <path d="M19.6 14.6A8 8 0 0 1 9.4 4.4a8 8 0 1 0 10.2 10.2z" /> },
  contrast: {
    body: (
      <>
        <circle cx="12" cy="12" r="8.6" />
        <path d="M12 3.4v17.2a8.6 8.6 0 0 0 0-17.2z" fill="currentColor" stroke="none" />
      </>
    ),
  },
  palette: {
    body: (
      <>
        <path d="M12 3.4a8.6 8.6 0 0 0 0 17.2c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.8 0-1 .8-1.7 1.8-1.7h2.2a3.8 3.8 0 0 0 3.8-3.8C20.6 6.8 16.8 3.4 12 3.4z" />
        <circle cx="7.6" cy="11.4" r="1" fill="currentColor" stroke="none" />
        <circle cx="10" cy="7.6" r="1" fill="currentColor" stroke="none" />
        <circle cx="14.6" cy="7.6" r="1" fill="currentColor" stroke="none" />
      </>
    ),
  },
  drop: { body: <path d="M12 3.6s6.4 6.6 6.4 11a6.4 6.4 0 0 1-12.8 0c0-4.4 6.4-11 6.4-11z" /> },
  refresh: {
    body: (
      <>
        <path d="M19.6 12a7.6 7.6 0 1 1-2.2-5.4" />
        <path d="M19.8 4.2v4h-4" />
      </>
    ),
  },
  rewind: {
    body: (
      <>
        <path d="M4.4 12a7.6 7.6 0 1 0 2.2-5.4" />
        <path d="M4.2 4.2v4h4" />
        <path d="M13.6 9.2h-2.8l-.4 2.6c.4-.2.8-.3 1.3-.3 1.1 0 1.9.8 1.9 1.8s-.9 1.9-2 1.9c-.7 0-1.3-.3-1.6-.8" strokeWidth="1.5" />
      </>
    ),
  },
  keyboard: {
    body: (
      <>
        <rect x="2.8" y="6" width="18.4" height="12" rx="2.4" />
        <path d="M6.6 9.8h.01M10 9.8h.01M13.4 9.8h.01M17 9.8h.01M6.6 13.2h.01M17 13.2h.01M9.6 14.4h4.8" strokeWidth="2" />
      </>
    ),
  },
  info: {
    body: (
      <>
        <circle cx="12" cy="12" r="8.6" />
        <path d="M12 11v5.4M12 7.8h.01" strokeWidth="2" />
      </>
    ),
  },
  globe: {
    body: (
      <>
        <circle cx="12" cy="12" r="8.6" />
        <path d="M3.4 12h17.2" />
        <path d="M12 3.4c2.3 2.3 3.4 5.2 3.4 8.6s-1.1 6.3-3.4 8.6c-2.3-2.3-3.4-5.2-3.4-8.6s1.1-6.3 3.4-8.6z" />
      </>
    ),
  },
  save: {
    body: (
      <>
        <path d="M12 3.6v10.6M8.2 10.4 12 14.2l3.8-3.8" />
        <path d="M4.6 13.6v4.6a2 2 0 0 0 2 2h10.8a2 2 0 0 0 2-2v-4.6" />
      </>
    ),
  },
  sort: { body: <path d="M4 7h16M7 12h10M10 17h4" /> },
  minimize: { body: <path d="M5.5 12h13" strokeWidth="1.3" /> },
  maximize: { body: <rect x="5.8" y="5.8" width="12.4" height="12.4" rx="1.6" strokeWidth="1.3" /> },
  closeThin: { body: <path d="M6.2 6.2l11.6 11.6M17.8 6.2 6.2 17.8" strokeWidth="1.3" /> },
  sidebar: {
    body: (
      <>
        <rect x="3.2" y="4.6" width="17.6" height="14.8" rx="2.8" />
        <path d="M9.4 4.6v14.8" />
      </>
    ),
  },
  waveform: {
    body: <path d="M3.5 12h1M7 8.5v7M10.5 5v14M14 8v8M17.5 10v4M21 11.5v1" />,
  },
  heart: {
    body: <path d="M12 20s-7.6-4.6-7.6-10.2A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 7.6 2.6C19.6 15.4 12 20 12 20z" />,
  },
  timer: {
    body: (
      <>
        <circle cx="12" cy="13.2" r="7.4" />
        <path d="M12 9.6v3.6l2.4 1.6M9.6 2.8h4.8M12 2.8v3" />
      </>
    ),
  },
  arrowRight: { body: <path d="M4.5 12h15M13.5 6l6 6-6 6" /> },
  import: {
    body: (
      <>
        <path d="M12 3.6v10.6M8.2 10.4 12 14.2l3.8-3.8" />
        <rect x="3.6" y="16" width="16.8" height="4.4" rx="1.6" />
      </>
    ),
  },
  person: {
    body: (
      <>
        <circle cx="12" cy="8.4" r="3.8" />
        <path d="M4.8 20.2c.8-3.8 3.7-6 7.2-6s6.4 2.2 7.2 6" />
      </>
    ),
  },
  stack: {
    body: (
      <>
        <path d="M12 3.6 3.6 8 12 12.4 20.4 8z" />
        <path d="M3.6 12 12 16.4 20.4 12M3.6 16 12 20.4 20.4 16" />
      </>
    ),
  },
};

export type IconName = keyof typeof G;

interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

export function Icon({ name, size = 20, strokeWidth = 1.75, className, style, title }: IconProps) {
  const glyph = G[name];
  if (!glyph) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={glyph.fill ? 'currentColor' : 'none'}
      stroke={glyph.fill ? 'none' : 'currentColor'}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {glyph.body}
    </svg>
  );
}

/** The Athu Music brand mark: a rounded tile with a stylised "A" whose bar is a progress track. */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  const id = `bm-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={`brand-mark ${className ?? ''}`} aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5BF08E" />
          <stop offset="0.55" stopColor="#1FC77A" />
          <stop offset="1" stopColor="#0A8F7A" />
        </linearGradient>
        <linearGradient id={`${id}-hl`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="100" rx="23" fill={`url(#${id}-bg)`} />
      <rect x="0" y="0" width="100" height="100" rx="23" fill={`url(#${id}-hl)`} />
      <path d="M29 76 50 24l21 52" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="31" y="56" width="38" height="8" rx="4" fill="#fff" fillOpacity="0.38" />
      <rect x="31" y="56" width="22" height="8" rx="4" fill="#fff" />
    </svg>
  );
}
