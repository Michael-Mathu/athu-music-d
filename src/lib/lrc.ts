/* ==========================================================================
   LRC parsing & serialisation
   Supports: [mm:ss], [mm:ss.x], [mm:ss.xx], [mm:ss.xxx], [mm:ss:xx],
   multiple timestamps per line, metadata tags ([ar:], [ti:], [al:], [by:],
   [length:], [offset:]) and enhanced/word-level timing (<mm:ss.xx>word).
   ========================================================================== */

export interface LyricWord {
  time: number;
  text: string;
}

export interface LyricLine {
  /** Start time in ms (offset tag already applied). */
  time: number;
  text: string;
  /** Present when the source has word-level timing. */
  words?: LyricWord[];
}

export interface ParsedLrc {
  lines: LyricLine[];
  plain: string[];
  synced: boolean;
  wordSynced: boolean;
  meta: Record<string, string>;
}

const LEAD_STAMP = /^\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/;
const WORD_STAMP = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g;
const META_TAG = /^\[([a-zA-Z#]+)\s*:(.*)\]$/;

const toMs = (m: string, s: string, frac?: string): number => {
  let ms = 0;
  if (frac) ms = frac.length === 1 ? Number(frac) * 100 : frac.length === 2 ? Number(frac) * 10 : Number(frac.slice(0, 3));
  return (Number(m) * 60 + Number(s)) * 1000 + ms;
};

function parseWords(rest: string, lineTime: number): { text: string; words?: LyricWord[] } {
  WORD_STAMP.lastIndex = 0;
  if (!WORD_STAMP.test(rest)) return { text: rest.trim() };
  WORD_STAMP.lastIndex = 0;
  const words: LyricWord[] = [];
  let cursor = 0;
  let currentTime = lineTime;
  let m: RegExpExecArray | null;
  while ((m = WORD_STAMP.exec(rest))) {
    const chunk = rest.slice(cursor, m.index);
    if (chunk) words.push({ time: currentTime, text: chunk });
    currentTime = toMs(m[1], m[2], m[3]);
    cursor = m.index + m[0].length;
  }
  const tail = rest.slice(cursor);
  if (tail) words.push({ time: currentTime, text: tail });
  const cleaned = words.filter((w) => w.text.length > 0);
  const text = cleaned.map((w) => w.text).join('').replace(/\s+/g, ' ').trim();
  return { text, words: cleaned.length > 1 ? cleaned : undefined };
}

export function parseLrc(raw: string): ParsedLrc {
  const meta: Record<string, string> = {};
  const timed: LyricLine[] = [];
  const untimed: string[] = [];

  for (const rawLine of raw.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      untimed.push('');
      continue;
    }

    const metaMatch = META_TAG.exec(line);
    if (metaMatch && !LEAD_STAMP.test(line)) {
      meta[metaMatch[1].toLowerCase()] = metaMatch[2].trim();
      continue;
    }

    const stamps: number[] = [];
    let rest = line;
    let m: RegExpExecArray | null;
    while ((m = LEAD_STAMP.exec(rest))) {
      stamps.push(toMs(m[1], m[2], m[3]));
      rest = rest.slice(m[0].length);
    }

    if (stamps.length === 0) {
      untimed.push(line.replace(WORD_STAMP, ''));
      continue;
    }

    // Word stamps are absolute relative to the first line stamp; a line repeated under
    // several timestamps (choruses) gets its words shifted to each occurrence.
    const { text, words } = parseWords(rest, stamps[0]);
    for (const t of stamps) {
      const shift = t - stamps[0];
      timed.push({ time: t, text, words: words?.map((w) => ({ time: w.time + shift, text: w.text })) });
    }
  }

  // [offset:+n] — positive values make lyrics appear sooner (LRC convention)
  const offset = parseInt(meta.offset ?? '0', 10) || 0;
  if (offset) {
    for (const l of timed) {
      l.time = Math.max(0, l.time - offset);
      l.words?.forEach((w) => (w.time = Math.max(0, w.time - offset)));
    }
  }

  timed.sort((a, b) => a.time - b.time);

  // Collapse consecutive empty lines and drop trailing empties
  const lines: LyricLine[] = [];
  for (const l of timed) {
    const prev = lines[lines.length - 1];
    if (!l.text && prev && !prev.text) continue;
    lines.push(l);
  }
  while (lines.length && !lines[lines.length - 1].text) lines.pop();

  // "Synced" files where every stamp is zero are really plain lyrics
  const allZero = lines.length > 0 && lines.every((l) => l.time === 0);
  const synced = lines.filter((l) => l.text).length > 0 && !allZero;

  const plainSource = synced ? lines.map((l) => l.text) : lines.length ? lines.map((l) => l.text) : untimed;
  const plain = trimBlankEdges(collapseBlanks(plainSource));

  return {
    lines: synced ? lines : [],
    plain,
    synced,
    wordSynced: synced && lines.some((l) => l.words && l.words.length > 1),
    meta,
  };
}

function collapseBlanks(list: string[]): string[] {
  const out: string[] = [];
  for (const l of list) {
    if (!l.trim() && out.length && !out[out.length - 1].trim()) continue;
    out.push(l);
  }
  return out;
}

function trimBlankEdges(list: string[]): string[] {
  let a = 0;
  let b = list.length;
  while (a < b && !list[a].trim()) a += 1;
  while (b > a && !list[b - 1].trim()) b -= 1;
  return list.slice(a, b);
}

/** [mm:ss.xx] */
export function formatStamp(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return `[${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}]`;
}

export interface LrcMeta {
  title?: string;
  artist?: string;
  album?: string;
  lengthSec?: number;
  by?: string;
}

/** Serialise editor lines (time may be null for unsynced lines) to an LRC document. */
export function toLrc(lines: { time: number | null; text: string }[], meta: LrcMeta = {}): string {
  const head: string[] = [];
  if (meta.title) head.push(`[ti:${meta.title}]`);
  if (meta.artist) head.push(`[ar:${meta.artist}]`);
  if (meta.album) head.push(`[al:${meta.album}]`);
  if (meta.lengthSec && meta.lengthSec > 0) {
    const m = Math.floor(meta.lengthSec / 60);
    const s = Math.round(meta.lengthSec % 60);
    head.push(`[length:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}]`);
  }
  head.push(`[by:${meta.by ?? 'Athu Music'}]`);
  const body = lines.map((l) => (l.time === null ? l.text : `${formatStamp(l.time)}${l.text}`));
  return [...head, '', ...body].join('\n').trim() + '\n';
}

/** Plain text for embedding/sharing — strips all timing. */
export function lrcToPlain(raw: string): string {
  return parseLrc(raw).plain.join('\n');
}
