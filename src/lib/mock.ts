/* ==========================================================================
   Demo library — used only when the UI runs outside Tauri (browser preview).
   All artists, albums, titles and lyrics here are invented placeholders and
   cover art is generated procedurally on a canvas.
   ========================================================================== */
import type { Album, Artist, LyricsPayload, Playlist, PlaylistTrack, Track } from '../types/library';
import { hashString } from './format';
import { MATCH_THRESHOLD, scoreCandidate, type LyricsCandidate } from './lyrics';

type Style = 'orb' | 'waves' | 'grid' | 'stripes' | 'rings' | 'mesh' | 'sun' | 'arch';

interface AlbumSeed {
  title: string;
  artist: string;
  year: number;
  hues: [number, number, number];
  style: Style;
  tracks: string[];
}

const SEEDS: AlbumSeed[] = [
  { title: 'Neon Tides', artist: 'Luma Vale', year: 2025, hues: [318, 262, 200], style: 'waves',
    tracks: ['Glow Theory', 'Neon Tides', 'Afterimage', 'Soft Machines', 'Cobalt Hour', 'Signal Fire', 'Undertow', 'Lights Out, Eyes Open'] },
  { title: 'Paper Satellites', artist: 'The Quiet Hours', year: 2024, hues: [28, 42, 12], style: 'orb',
    tracks: ['Paper Satellites', 'Kitchen Radio', 'Long Way Round', 'Static & Sunlight', 'Small Victories', 'Postcards', 'Gravity Well'] },
  { title: 'Midnight Cartography', artist: 'Ezra Bloom', year: 2023, hues: [222, 44, 250], style: 'grid',
    tracks: ['North by Nightfall', 'Midnight Cartography', 'Compass Rose', 'Unmapped', 'Lantern Season', 'The Long Coast', 'Meridian', 'Home Is a Direction', 'Last Ferry'] },
  { title: 'Golden Static', artist: 'Sora & The Atlas', year: 2025, hues: [44, 16, 330], style: 'sun',
    tracks: ['Golden Static', 'Overexposed', 'Fever Dream Machine', 'Polaroid Summer', 'Heatwave Heart', 'Slow Burn', 'Ultraviolet'] },
  { title: 'Velvet Weather', artist: 'Mara Ono', year: 2022, hues: [280, 330, 240], style: 'mesh',
    tracks: ['Velvet Weather', 'Rain Check', 'Low Clouds', 'Petrichor', 'Thunder in June', 'Small Hours', 'Fog Lights', 'Clear Skies Tomorrow'] },
  { title: 'Low Orbit', artist: 'Kites of Kyoto', year: 2024, hues: [190, 160, 210], style: 'rings',
    tracks: ['Liftoff', 'Low Orbit', 'Zero-G Waltz', 'Moonlit Freight', 'Ground Control Lullaby', 'Re-entry', 'Weightless'] },
  { title: 'Glasshouse Summer', artist: 'Juniper Coast', year: 2023, hues: [140, 96, 52], style: 'arch',
    tracks: ['Glasshouse', 'Green Light', 'Citrus', 'Sundress Season', 'Garden Party', 'Hummingbird', 'Evergreen', 'Late Bloom'] },
  { title: 'Analog Hearts', artist: 'Nova Reyes', year: 2021, hues: [356, 12, 300], style: 'stripes',
    tracks: ['Analog Hearts', 'Tape Hiss', 'Rewind', 'Side B', 'Cassette Love', 'VHS Sunset', 'Play It Again'] },
  { title: 'Sundial', artist: 'Bloomfield', year: 2025, hues: [36, 200, 24], style: 'orb',
    tracks: ['First Light', 'Sundial', 'Noon Shadows', 'Golden Hour', 'Dusk Patrol', 'Afterglow', 'Night Shift'] },
  { title: 'After Hours Bloom', artist: 'Luma Vale', year: 2022, hues: [300, 340, 268], style: 'rings',
    tracks: ['After Hours', 'Bloom', 'Velvet Rope', 'Taxi Lights', 'Sleepless City', 'Rooftop Air'] },
  { title: 'Wild Frequencies', artist: 'The Quiet Hours', year: 2025, hues: [170, 28, 200], style: 'waves',
    tracks: ['Wild Frequencies', 'Shortwave', 'Pirate Radio', 'Tuning In', 'Interference', 'Clear Channel', 'Sign Off'] },
  { title: 'Salt & Silver', artist: 'Odessa Lane', year: 2021, hues: [205, 220, 190], style: 'arch',
    tracks: ['Salt & Silver', 'Tidewater', 'Lighthouse Keeper', 'Driftwood', 'Harbor Song', 'Undersea Cathedral', 'Shoreline'] },
];

const LYRIC_BANK = [
  'Streetlights hum a quiet tune',
  'We trace the edges of the moon',
  'Every echo finds its way back home',
  'Hold the moment, let it glow',
  'Turn the dial to the static sky',
  'Paper planes and the reasons why',
  'I keep a little light for you',
  'Colors bleeding into blue',
  'Run with me through the open night',
  'Waves are breaking into light',
  'Say it softly, say it slow',
  'There is nowhere else to go',
  'Oh, we were golden in the afterglow',
  'Dancing where the rivers flow',
  'Count the stars until they fade',
  'Every promise that we made',
  'Hearts in analog, minds in flight',
  'Holding on until the morning light',
  'Let the city fall asleep',
  'Secrets that the shadows keep',
  'We are satellites in slow motion',
  'Drifting over silver oceans',
  'Call my name across the wire',
  'Little sparks become a fire',
];

/* ----------------------------------------------------------------------------
   Procedural cover art
   ---------------------------------------------------------------------------- */

const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function drawCover(seed: AlbumSeed): string {
  const S = 480;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (!g) return '';
  const [h1, h2, h3] = seed.hues;
  const rand = rng(hashString(seed.title));

  const bg = g.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, hsl(h1, 70, 46));
  bg.addColorStop(1, hsl(h2, 72, 22));
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);

  switch (seed.style) {
    case 'orb': {
      const r = S * 0.3;
      const og = g.createRadialGradient(S * 0.42, S * 0.4, r * 0.1, S / 2, S / 2, r * 1.3);
      og.addColorStop(0, hsl(h3, 95, 78));
      og.addColorStop(0.55, hsl(h3, 85, 55));
      og.addColorStop(1, hsl(h3, 80, 40, 0));
      g.fillStyle = og;
      g.beginPath();
      g.arc(S / 2, S / 2, r * 1.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = hsl(h2, 60, 12, 0.35);
      g.fillRect(0, S * 0.78, S, S * 0.22);
      break;
    }
    case 'waves': {
      for (let i = 0; i < 7; i += 1) {
        g.beginPath();
        const y0 = S * (0.35 + i * 0.09);
        g.moveTo(0, y0);
        for (let x = 0; x <= S; x += 8) {
          g.lineTo(x, y0 + Math.sin(x / (40 + i * 6) + i) * (16 + i * 3));
        }
        g.lineTo(S, S);
        g.lineTo(0, S);
        g.closePath();
        g.fillStyle = hsl(i % 2 ? h3 : h1, 80, 30 + i * 6, 0.45);
        g.fill();
      }
      break;
    }
    case 'grid': {
      const sky = g.createLinearGradient(0, 0, 0, S * 0.55);
      sky.addColorStop(0, hsl(h1, 70, 14));
      sky.addColorStop(1, hsl(h3, 80, 30));
      g.fillStyle = sky;
      g.fillRect(0, 0, S, S * 0.55);
      g.fillStyle = hsl(h2, 95, 62);
      g.beginPath();
      g.arc(S / 2, S * 0.55, S * 0.2, Math.PI, 0);
      g.fill();
      g.fillStyle = hsl(h1, 70, 10);
      g.fillRect(0, S * 0.55, S, S * 0.45);
      g.strokeStyle = hsl(h3, 90, 60, 0.7);
      g.lineWidth = 1.5;
      for (let i = 0; i < 12; i += 1) {
        const y = S * 0.55 + Math.pow(i / 12, 2) * S * 0.45;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(S, y);
        g.stroke();
      }
      for (let i = -10; i <= 10; i += 1) {
        g.beginPath();
        g.moveTo(S / 2 + i * 8, S * 0.55);
        g.lineTo(S / 2 + i * 60, S);
        g.stroke();
      }
      break;
    }
    case 'stripes': {
      g.save();
      g.translate(S / 2, S / 2);
      g.rotate(-Math.PI / 5);
      for (let i = -8; i < 8; i += 1) {
        g.fillStyle = hsl([h1, h2, h3][(i + 8) % 3], 80, 40 + ((i + 8) % 4) * 8, 0.85);
        g.fillRect(-S, i * 46, S * 2, 30);
      }
      g.restore();
      break;
    }
    case 'rings': {
      for (let i = 9; i > 0; i -= 1) {
        g.beginPath();
        g.arc(S * 0.62, S * 0.42, i * 26, 0, Math.PI * 2);
        g.strokeStyle = hsl(i % 2 ? h3 : h1, 85, 50 + i * 3, 0.55);
        g.lineWidth = 9;
        g.stroke();
      }
      break;
    }
    case 'mesh': {
      for (let i = 0; i < 6; i += 1) {
        const x = rand() * S;
        const y = rand() * S;
        const r = S * (0.25 + rand() * 0.35);
        const mg = g.createRadialGradient(x, y, 0, x, y, r);
        mg.addColorStop(0, hsl([h1, h2, h3][i % 3], 85, 62, 0.85));
        mg.addColorStop(1, hsl([h1, h2, h3][i % 3], 85, 50, 0));
        g.fillStyle = mg;
        g.fillRect(0, 0, S, S);
      }
      break;
    }
    case 'sun': {
      const sg = g.createLinearGradient(0, 0, 0, S);
      sg.addColorStop(0, hsl(h1, 95, 60));
      sg.addColorStop(1, hsl(h3, 75, 30));
      g.fillStyle = sg;
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 14; i += 1) {
        g.fillStyle = hsl(h2, 95, 55 + i * 2, 0.9);
        g.fillRect(S * 0.2, S * 0.28 + i * 15, S * 0.6, 8 - i * 0.4);
      }
      break;
    }
    case 'arch': {
      g.fillStyle = hsl(h3, 55, 82, 0.9);
      g.beginPath();
      g.moveTo(S * 0.25, S);
      g.lineTo(S * 0.25, S * 0.45);
      g.arc(S / 2, S * 0.45, S * 0.25, Math.PI, 0);
      g.lineTo(S * 0.75, S);
      g.closePath();
      g.fill();
      g.fillStyle = hsl(h1, 65, 38);
      g.beginPath();
      g.arc(S / 2, S * 0.52, S * 0.1, 0, Math.PI * 2);
      g.fill();
      break;
    }
  }

  // Film grain + vignette for a printed-sleeve feel
  const vg = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = vg;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i += 1) {
    g.fillStyle = `rgba(255,255,255,${rand() * 0.06})`;
    g.fillRect(rand() * S, rand() * S, 1.4, 1.4);
  }
  return c.toDataURL('image/jpeg', 0.86);
}

function drawPortrait(name: string): string {
  const S = 360;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  if (!g) return '';
  const h = hashString(name) % 360;
  const bg = g.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, hsl(h, 55, 42));
  bg.addColorStop(1, hsl((h + 40) % 360, 60, 18));
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  // abstract silhouette
  g.fillStyle = hsl((h + 180) % 360, 40, 85, 0.85);
  g.beginPath();
  g.arc(S / 2, S * 0.4, S * 0.17, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(S / 2, S * 0.98, S * 0.34, S * 0.3, 0, Math.PI, 0);
  g.fill();
  const lg = g.createRadialGradient(S * 0.3, S * 0.2, 0, S * 0.3, S * 0.2, S * 0.7);
  lg.addColorStop(0, 'rgba(255,255,255,0.25)');
  lg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = lg;
  g.fillRect(0, 0, S, S);
  return c.toDataURL('image/jpeg', 0.85);
}

/* ----------------------------------------------------------------------------
   Library state
   ---------------------------------------------------------------------------- */

interface DB {
  tracks: Track[];
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
  playlistTracks: Map<number, number[]>;
  portraits: Map<string, string>;
}

let db: DB | null = null;
let nextPlaylistId = 100;

function build(): DB {
  const tracks: Track[] = [];
  const albums: Album[] = [];
  const artistMap = new Map<string, Artist>();
  const now = Math.floor(Date.now() / 1000);
  let trackId = 1;

  SEEDS.forEach((seed, ai) => {
    const albumId = ai + 1;
    const cover = drawCover(seed);
    let artist = artistMap.get(seed.artist);
    if (!artist) {
      artist = { id: artistMap.size + 1, name: seed.artist, track_count: 0, album_count: 0, date_modified: 0 };
      artistMap.set(seed.artist, artist);
    }
    const modified = now - (SEEDS.length - ai) * 86400 * 9 - (hashString(seed.title) % 86400);
    albums.push({
      id: albumId,
      title: seed.title,
      artist: seed.artist,
      track_count: seed.tracks.length,
      date_modified: modified,
      year: seed.year,
      artist_id: artist.id,
      cover_art_data_url: cover,
    });
    artist.album_count += 1;
    artist.track_count += seed.tracks.length;
    artist.date_modified = Math.max(artist.date_modified, modified);
    seed.tracks.forEach((title, ti) => {
      const r = rng(hashString(`${seed.title}:${title}`));
      tracks.push({
        id: trackId,
        title,
        artist: seed.artist,
        album: seed.title,
        duration: Math.round(168 + r() * 130),
        file_path: `/Music/${seed.artist}/${seed.title}/${String(ti + 1).padStart(2, '0')} ${title}.flac`,
        date_modified: modified + ti,
        album_id: albumId,
        artist_id: artist.id,
        cover_art_data_url: cover,
      });
      trackId += 1;
    });
  });

  const byTitle = (t: string) => tracks.find((x) => x.title === t)?.id;
  const pick = (titles: string[]) => titles.map(byTitle).filter((x): x is number => typeof x === 'number');
  const playlistTracks = new Map<number, number[]>([
    [1, pick(['Midnight Cartography', 'Taxi Lights', 'Neon Tides', 'Moonlit Freight', 'Sleepless City', 'Night Shift', 'Last Ferry', 'Low Orbit'])],
    [2, pick(['Zero-G Waltz', 'Petrichor', 'Compass Rose', 'Weightless', 'Low Clouds', 'Tidewater'])],
    [3, pick(['Kitchen Radio', 'Citrus', 'First Light', 'Polaroid Summer', 'Garden Party', 'Small Victories', 'Hummingbird'])],
  ]);
  const playlists: Playlist[] = [
    { id: 1, name: 'Late Night Drive', track_count: playlistTracks.get(1)!.length },
    { id: 2, name: 'Deep Focus', track_count: playlistTracks.get(2)!.length },
    { id: 3, name: 'Sunday Morning', track_count: playlistTracks.get(3)!.length },
  ];

  return { tracks, albums, artists: [...artistMap.values()], playlists, playlistTracks, portraits: new Map() };
}

const getDb = () => (db ??= build());

function refreshCounts(d: DB) {
  d.playlists = d.playlists.map((p) => ({ ...p, track_count: d.playlistTracks.get(p.id)?.length ?? 0 }));
}

/* ----------------------------------------------------------------------------
   Simulated playback clock
   ---------------------------------------------------------------------------- */
const player = { playing: false, offset: 0, startedAt: 0 };
const now = () => performance.now();
const position = () => (player.playing ? player.offset + (now() - player.startedAt) : player.offset);

/* ----------------------------------------------------------------------------
   Lyrics (demo) — realistic structure: intro, verses ~3.5 s apart, an
   instrumental break, word-level timing for some songs, plain/instrumental/
   missing cases, and local "files" for others.
   ---------------------------------------------------------------------------- */
type DemoKind = 'synced' | 'words' | 'plain';

const stamp = (ms: number) => {
  const m = Math.floor(ms / 60000);
  const s = ((ms % 60000) / 1000).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
};

function demoLrc(track: Track, kind: DemoKind, shiftMs = 0): string {
  const r = rng(track.id * 7919);
  let bank = Math.floor(r() * LYRIC_BANK.length);
  const end = track.duration * 1000 - 9000;
  let t = 7000 + Math.floor(r() * 3000) + shiftMs;
  const out: string[] = [`[ti:${track.title}]`, `[ar:${track.artist}]`, `[al:${track.album}]`, ''];
  const plain: string[] = [];
  let n = 0;
  while (t < end) {
    const text = LYRIC_BANK[bank % LYRIC_BANK.length];
    bank += 3;
    const dur = 3200 + Math.floor(r() * 1400);
    if (kind === 'words') {
      const words = text.split(' ');
      const step = (dur * 0.82) / words.length;
      const body = words.map((w, i) => `<${stamp(t + Math.round(i * step))}>${w}${i < words.length - 1 ? ' ' : ''}`).join('');
      out.push(`[${stamp(t)}]${body}`);
    } else {
      out.push(`[${stamp(t)}]${text}`);
    }
    plain.push(text);
    t += dur;
    n += 1;
    if (n % 8 === 0 && t + 16000 < end) {
      out.push(`[${stamp(t)}]`);
      plain.push('');
      t += 11000 + Math.floor(r() * 3000);
    }
  }
  return kind === 'plain' ? plain.join('\n') : out.join('\n');
}

const demoKindFor = (track: Track): DemoKind | 'none' | 'instrumental' => {
  if (track.id % 11 === 0) return 'instrumental';
  if (track.id % 9 === 0) return 'none';
  if (track.id % 13 === 0) return 'plain';
  if (track.id % 4 === 1) return 'words';
  return 'synced';
};

function lyricsFor(track: Track): LyricsPayload | null {
  const kind = demoKindFor(track);
  if (kind === 'none' || kind === 'instrumental') return null;
  const raw = demoLrc(track, kind);
  return {
    track_id: track.id,
    provider: 'demo',
    raw_lrc: raw,
    plain_text: raw,
    synced: kind !== 'plain',
    embedded: false,
    stored_path: null,
    lines: [],
  };
}

/** Local lyrics: every 5th song "has" a .lrc file, every 7th embedded lyrics. */
function localLyricsFor(track: Track) {
  if (track.id % 5 === 0 && demoKindFor(track) !== 'instrumental') {
    return { source: 'file', content: demoLrc(track, 'synced'), path: track.file_path.replace(/\.[^.]+$/, '.lrc') };
  }
  if (track.id % 7 === 0 && demoKindFor(track) !== 'instrumental') {
    return { source: 'embedded', content: demoLrc(track, 'synced'), path: null };
  }
  return null;
}

function candidatesFor(track: Track, ref: Pick<Track, 'title' | 'artist' | 'duration'>): LyricsCandidate[] {
  const kind = demoKindFor(track);
  if (kind === 'none') return [];
  const base = { title: track.title, artist: track.artist, album: track.album, provider: 'Demo' };
  const list: Omit<LyricsCandidate, 'score'>[] = [];
  if (kind === 'instrumental') {
    list.push({ ...base, id: `${track.id}-i`, duration: track.duration, synced: false, instrumental: true, raw: '' });
  } else {
    list.push({ ...base, id: `${track.id}-a`, duration: track.duration, synced: kind !== 'plain', instrumental: false, raw: demoLrc(track, kind) });
    list.push({ ...base, id: `${track.id}-b`, duration: track.duration + 1, synced: false, instrumental: false, raw: demoLrc(track, 'plain') });
    list.push({
      ...base,
      id: `${track.id}-c`,
      title: `${track.title} (Live)`,
      album: `${track.album} — Live Sessions`,
      duration: track.duration + 23,
      synced: true,
      instrumental: false,
      raw: demoLrc(track, 'synced', 4000),
    });
  }
  return list.map((c) => ({ ...c, score: scoreCandidate(c, ref) }));
}

export async function mockLyricsLookup(track: Track): Promise<{ best: LyricsCandidate | null; candidates: LyricsCandidate[] }> {
  await delay(350);
  const candidates = candidatesFor(track, track).sort((a, b) => b.score - a.score);
  const best = candidates.find((c) => c.score >= MATCH_THRESHOLD) ?? null;
  return { best, candidates };
}

export async function mockLyricsSearch(query: string, ref?: Pick<Track, 'title' | 'artist' | 'duration'>): Promise<LyricsCandidate[]> {
  await delay(450);
  const d = getDb();
  const q = query.toLowerCase();
  const reference = ref ?? { title: query, artist: '', duration: 0 };
  return d.tracks
    .filter((t) =>
      `${t.title} ${t.artist}`
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length > 2 && q.includes(w)),
    )
    .slice(0, 4)
    .flatMap((t) => candidatesFor(t, reference))
    .sort((a, b) => b.score - a.score);
}

/* ----------------------------------------------------------------------------
   Command router
   ---------------------------------------------------------------------------- */
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mockPickFolder(): Promise<string> {
  await delay(250);
  return '~/Music';
}

export async function mockInvoke<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  const d = getDb();
  const ok = <V>(v: V) => v as unknown as T;

  switch (cmd) {
    case 'list_tracks':
      return ok(d.tracks.slice());
    case 'list_albums':
      return ok(d.albums.slice());
    case 'list_artists':
      return ok(d.artists.slice());
    case 'list_playlists':
      return ok(d.playlists.slice());
    case 'list_playlist_tracks': {
      const pid = Number(args.playlistId);
      const ids = d.playlistTracks.get(pid) ?? [];
      const rows: PlaylistTrack[] = ids
        .map((tid, i) => {
          const t = d.tracks.find((x) => x.id === tid);
          return t
            ? { playlist_id: pid, track_id: tid, position: i + 1, title: t.title, artist: t.artist, album: t.album, duration: t.duration }
            : null;
        })
        .filter((x): x is PlaylistTrack => x !== null);
      return ok(rows);
    }
    case 'create_playlist': {
      const pl: Playlist = { id: nextPlaylistId++, name: String(args.name ?? 'Untitled'), track_count: 0 };
      d.playlists = [pl, ...d.playlists];
      d.playlistTracks.set(pl.id, []);
      return ok(pl);
    }
    case 'delete_playlist': {
      const pid = Number(args.playlistId);
      d.playlists = d.playlists.filter((p) => p.id !== pid);
      d.playlistTracks.delete(pid);
      return ok(undefined);
    }
    case 'add_track_to_playlist': {
      const pid = Number(args.playlistId);
      const tid = Number(args.trackId);
      const list = d.playlistTracks.get(pid) ?? [];
      d.playlistTracks.set(pid, [...list.filter((x) => x !== tid), tid]);
      refreshCounts(d);
      return ok(undefined);
    }
    case 'remove_track_from_playlist': {
      const pid = Number(args.playlistId);
      const tid = Number(args.trackId);
      d.playlistTracks.set(pid, (d.playlistTracks.get(pid) ?? []).filter((x) => x !== tid));
      refreshCounts(d);
      return ok(undefined);
    }
    case 'scan_local_files':
      await delay(1600);
      return ok('Scanning complete');
    case 'play_audio':
      player.playing = true;
      player.offset = 0;
      player.startedAt = now();
      return ok(undefined);
    case 'pause_audio':
      if (player.playing) {
        player.offset = position();
        player.playing = false;
      }
      return ok(undefined);
    case 'resume_audio':
      if (!player.playing) {
        player.startedAt = now();
        player.playing = true;
      }
      return ok(undefined);
    case 'seek_playback_ms':
      player.offset = Number(args.posMs) || 0;
      player.startedAt = now();
      return ok(undefined);
    case 'get_playback_pos_ms':
      return ok(Math.round(position()));
    case 'set_volume':
    case 'update_os_metadata':
      return ok(undefined);
    case 'fetch_track_lyrics': {
      await delay(120);
      const t = d.tracks.find((x) => x.id === Number(args.trackId));
      const l = t ? lyricsFor(t) : null;
      if (!l) throw new Error('No lyrics found');
      return ok(l);
    }
    case 'download_and_embed_lyrics':
      await delay(700);
      return ok('ok');
    case 'write_lrc_file':
    case 'embed_track_lyrics':
      await delay(200);
      return ok(undefined);
    case 'read_local_lyrics': {
      await delay(40);
      const t = d.tracks.find((x) => x.file_path === args.filePath || x.id === Number(args.trackId));
      return ok(t ? localLyricsFor(t) : null);
    }
    case 'fetch_artist_info': {
      await delay(180 + (hashString(String(args.artistName)) % 300));
      const name = String(args.artistName ?? '');
      let img = d.portraits.get(name);
      if (!img) {
        img = drawPortrait(name);
        d.portraits.set(name, img);
      }
      const artist = d.artists.find((a) => a.name === name);
      return ok({
        image_url: img,
        bio: `${name} is an independent act known for warm, cinematic arrangements and late-night melodies. Since their debut they have released ${artist?.album_count ?? 1} record${(artist?.album_count ?? 1) > 1 ? 's' : ''}, blending analog synths, live strings and close-mic vocals into songs that feel like home recordings from the future.\n\nThis is demo content shown in the browser preview — in the desktop app, biographies are fetched from your configured metadata providers.`,
        details: { formed: String(2008 + (hashString(name) % 12)) },
        source: 'Demo',
      });
    }
    case 'fetch_album_art':
      throw new Error('No artwork available');
    case 'get_cover_thumbnail':
      return ok(String(args.coverPath ?? ''));
    default:
      throw new Error(`Unknown command in demo mode: ${cmd}`);
  }
}
