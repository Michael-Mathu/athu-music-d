import { hashString } from './format';

export type RGB = [number, number, number];

export interface ArtPalette {
  /** Three distinct, visually dominant colors (most prominent first). */
  colors: [RGB, RGB, RGB];
  /** The most "accent-worthy" color (saturated, mid-lightness). */
  vivid: RGB;
  /** Average relative luminance of the image, 0..1. */
  luminance: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

export const rgbCss = ([r, g, b]: RGB, alpha = 1): string =>
  alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;

const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const relLum = ([r, g, b]: RGB) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/* --------------------------------------------------------------------------
   Palette extraction
   -------------------------------------------------------------------------- */

const cache = new Map<string, ArtPalette | null>();
const inflight = new Map<string, Promise<ArtPalette | null>>();

export const paletteKey = (src: string): string =>
  `${src.length}:${hashString(src.slice(0, 300))}:${hashString(src.slice(-300))}`;

function computePalette(img: HTMLImageElement): ArtPalette | null {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  let lumSum = 0;
  let px = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    lumSum += relLum([r, g, b]);
    px += 1;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      bucket.n += 1;
    } else {
      buckets.set(key, { r, g, b, n: 1 });
    }
  }
  if (px === 0) return null;

  const scored = [...buckets.values()]
    .map((bk) => {
      const rgb: RGB = [Math.round(bk.r / bk.n), Math.round(bk.g / bk.n), Math.round(bk.b / bk.n)];
      const [, s, l] = rgbToHsl(rgb);
      const lumWeight = l < 0.07 || l > 0.94 ? 0.15 : l < 0.15 || l > 0.86 ? 0.55 : 1;
      return { rgb, s, l, n: bk.n, score: bk.n * (0.3 + s * 1.6) * lumWeight };
    })
    .sort((a, b) => b.score - a.score);

  const picked: RGB[] = [];
  for (const c of scored) {
    if (picked.every((p) => dist(p, c.rgb) > 64)) picked.push(c.rgb);
    if (picked.length === 3) break;
  }
  if (picked.length === 0) picked.push(scored[0].rgb);
  while (picked.length < 3) {
    const [h, s, l] = rgbToHsl(picked[0]);
    const shift = picked.length === 1 ? 0.08 : -0.08;
    picked.push(hslToRgb((h + shift + 1) % 1, clamp(s * 1.1, 0, 1), clamp(l * (picked.length === 1 ? 0.7 : 1.25), 0.05, 0.9)));
  }

  const vivid = [...scored]
    .filter((c) => c.n >= 3)
    .sort((a, b) => b.s * (1 - Math.abs(b.l - 0.5) * 1.4) * Math.sqrt(b.n) - a.s * (1 - Math.abs(a.l - 0.5) * 1.4) * Math.sqrt(a.n))[0]
    ?.rgb ?? picked[0];

  return { colors: [picked[0], picked[1], picked[2]], vivid, luminance: lumSum / px };
}

export function extractPalette(src: string | null | undefined): Promise<ArtPalette | null> {
  if (!src) return Promise.resolve(null);
  const key = paletteKey(src);
  if (cache.has(key)) return Promise.resolve(cache.get(key) ?? null);
  const existing = inflight.get(key);
  if (existing) return existing;

  const p = new Promise<ArtPalette | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => {
      let result: ArtPalette | null = null;
      try {
        result = computePalette(img);
      } catch {
        result = null;
      }
      if (cache.size > 120) cache.delete(cache.keys().next().value as string);
      cache.set(key, result);
      inflight.delete(key);
      resolve(result);
    };
    img.onerror = () => {
      cache.set(key, null);
      inflight.delete(key);
      resolve(null);
    };
    img.src = src;
  });
  inflight.set(key, p);
  return p;
}

/* --------------------------------------------------------------------------
   Derivations for UI usage
   -------------------------------------------------------------------------- */

export type Mode = 'light' | 'dark';

/** An accent color with guaranteed legibility; null if the art is too gray. */
export function accentFromPalette(p: ArtPalette, mode: Mode): string | null {
  const candidates = [p.vivid, ...p.colors];
  for (const c of candidates) {
    const [h, s, l] = rgbToHsl(c);
    if (s < 0.16 || (l < 0.08 && s < 0.4)) continue;
    const s2 = clamp(s, 0.55, 0.92);
    const l2 = mode === 'dark' ? clamp(l, 0.56, 0.66) : clamp(l, 0.4, 0.5);
    return rgbCss(hslToRgb(h, s2, l2));
  }
  return null;
}

/** Soft mesh-gradient colors for ambient window backgrounds. */
export function ambientFromPalette(p: ArtPalette, mode: Mode): [string, string, string] {
  return p.colors.map((c) => {
    const [h, s, l] = rgbToHsl(c);
    if (mode === 'dark') return rgbCss(hslToRgb(h, clamp(s * 1.15, 0.2, 0.85), clamp(l, 0.2, 0.4)));
    return rgbCss(hslToRgb(h, clamp(s * 1.1, 0.3, 0.9), clamp(l, 0.7, 0.84)));
  }) as [string, string, string];
}

/** Deep, saturated colors for immersive full-screen backdrops. */
export function immersiveFromPalette(p: ArtPalette): [string, string, string] {
  return p.colors.map((c) => {
    const [h, s, l] = rgbToHsl(c);
    return rgbCss(hslToRgb(h, clamp(s * 1.25, 0.35, 0.95), clamp(l, 0.3, 0.52)));
  }) as [string, string, string];
}

/** Deterministic gradient pair for artwork-less items. */
export function seededGradient(seed: string): [string, string] {
  const h = (hashString(seed) % 360) / 360;
  const a = hslToRgb(h, 0.55, 0.52);
  const b = hslToRgb((h + 0.11) % 1, 0.6, 0.36);
  return [rgbCss(a), rgbCss(b)];
}

/** Parse #rgb, #rrggbb or rgb()/rgba() strings. */
export function parseCssColor(input: string): RGB | null {
  const s = input.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) return [0, 1, 2].map((i) => parseInt(m![1][i] + m![1][i], 16)) as RGB;
  m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as RGB;
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(s);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

const linear = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

/** WCAG relative luminance. */
export const luminance = ([r, g, b]: RGB) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/** Text color for content placed on a filled accent: white unless contrast would be poor. */
export function onAccentFor(color: string): string {
  const rgb = parseCssColor(color);
  if (!rgb) return '#ffffff';
  const L = luminance(rgb);
  const whiteContrast = 1.05 / (L + 0.05);
  return whiteContrast < 2.6 ? '#0b0b0f' : '#ffffff';
}
