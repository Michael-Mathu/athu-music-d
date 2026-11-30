<p align="center">
  <img src="app-icon.png" alt="Athu Music logo" width="140" />
</p>

<h1 align="center">Athu Music D</h1>

<p align="center">
  <strong>An ultra-fast, offline-first desktop music player</strong><br />
  Built with Tauri v2 • Rust • React 19
</p>

<p align="center">
  <a href="https://github.com/Michael-Mathu/athu-music-d/releases"><img src="https://img.shields.io/github/v/release/Michael-Mathu/athu-music-d?include_prereleases&style=flat-square&color=%233584E4" alt="Latest Release" /></a>
  <a href="https://github.com/Michael-Mathu/athu-music-d/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square" alt="License" /></a>
  <a href="https://github.com/Michael-Mathu/athu-music-d/releases"><img src="https://img.shields.io/github/downloads/Michael-Mathu/athu-music-d/total?style=flat-square&color=%233584E4" alt="Downloads" /></a>
  <a href="https://github.com/Michael-Mathu/athu-music-d/actions"><img src="https://img.shields.io/github/actions/workflow/status/Michael-Mathu/athu-music-d/release.yml?style=flat-square" alt="Build Status" /></a>
  <br />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-blue?style=flat-square" alt="Platform Support" />
  <img src="https://img.shields.io/badge/tauri-v2-FFA131?style=flat-square" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/react-19-61DAFB?style=flat-square&logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/rust-1.77%2B-DEA584?style=flat-square&logo=rust" alt="Rust" />
</p>

---

## ✦ About

Athu Music D is a fast, offline-first music player for the music you own. Version 2 is a complete redesign around a **"liquid glass" design language** inspired by the latest Apple, Google (Material 3 Expressive) and ColorOS interfaces: floating translucent panels, concentric rounded corners, springy motion, and an interface that **takes on the colors of whatever is playing**.

It runs natively on **Windows, macOS and Linux**. Under the hood, a Rust audio engine (Rodio) and an SQLite-backed library keep startup instant and memory use low.

---

## ✦ Download

<p align="center">
  <a href="https://github.com/Michael-Mathu/athu-music-d/releases/latest"><img src="https://img.shields.io/badge/Download-Latest%20Release-30D158?style=for-the-badge" alt="Download the latest release" /></a>
</p>

| System | Installer |
|:--|:--|
| **Windows 10 / 11** | `…_x64-setup.exe` (recommended) or `.msi` |
| **macOS 11+ (Apple Silicon & Intel)** | `…_universal.dmg` |
| **Linux** | `.AppImage` (any distro) · `.deb` (Ubuntu/Debian) · `.rpm` (Fedora/openSUSE) |

Builds are not code-signed yet: on Windows choose **More info → Run anyway** if SmartScreen appears; on macOS open it once, then click **Open Anyway** in *System Settings → Privacy & Security* (or run `xattr -cr "/Applications/Athu Music D.app"` if it reports the app as damaged).

---

## ✦ Preview

<p align="center">
  <img src="assets/screenshots/home.jpg" alt="Home — the glass interface tinted by the playing artwork, with synced lyrics in the side panel" width="900" />
  <br /><sub><b>Home</b> — the whole window takes on the colours of what's playing; synced lyrics live in the side panel.</sub>
</p>

<p align="center">
  <img src="assets/screenshots/now-playing.jpg" alt="Full-screen Now Playing with word-by-word lyrics" width="900" />
  <br /><sub><b>Now Playing</b> — immersive full-screen view with word-by-word lyrics and depth blur.</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="assets/screenshots/album.jpg" alt="Album page" /><br /><sub><b>Albums</b> — heroes tinted from the cover art.</sub></td>
    <td width="50%"><img src="assets/screenshots/light-songs.jpg" alt="Songs in light appearance" /><br /><sub><b>Light appearance</b> — every screen works in light, dark or auto.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/search.jpg" alt="Spotlight-style search" /><br /><sub><b>Search</b> — <kbd>Ctrl/⌘ K</kbd> from anywhere, fully keyboard driven.</sub></td>
    <td width="50%"><img src="assets/screenshots/find-lyrics.jpg" alt="Find Lyrics sheet" /><br /><sub><b>Find Lyrics</b> — compare matches by length and sync before you pick.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="assets/screenshots/settings.jpg" alt="Settings" /><br /><sub><b>Settings</b> — appearance, adaptive colour, transparency, lyrics and library options.</sub></td>
  </tr>
</table>

<sub>Screenshots use the built-in demo library (procedurally generated artwork and sample lyrics) shown when the UI runs in a regular browser with <code>npm run dev</code>.</sub>

---

## ✦ Key Features

### 🎵 Playback & Lyrics
- **Floating glass player** — Transport, scrubber, volume and panel toggles in one capsule; smooth 60 fps progress.
- **Immersive Now Playing** — Full-screen view with an animated, artwork-coloured backdrop, large artwork that breathes with play/pause, and big synced lyrics. Optional true window full screen.
- **Synced lyrics panel** — Auto-scrolling, depth-blurred lyrics; click any line to seek. Browsing pauses auto-scroll for a moment.
- **Up Next** — See what's coming, jump to any song, remove or clear, plus history.
- **Context-aware playback** — Playing a song from an album, playlist or the Songs list queues the rest of that list.
- **Lyrics that respect your files** — Your `.lrc` files and embedded lyrics come first; online lookups (LRCLIB, fuzzy-matched) are cached offline in IndexedDB and never modify your music unless you choose *Save as .lrc* or *Embed in Song File*.
- **Word-by-word lyrics**, animated instrumental breaks, per-song timing offset, text size, and a *Find Lyrics* sheet with match quality and previews to fix wrong matches.
- **Lyrics Editor** — Loads existing lyrics, tap-to-sync with <kbd>Enter</kbd>, nudge/shift timings, paste LRC/plain text, search LRCLIB, and save a tagged `.lrc` file beside the song.

### 📚 Library
- **Home** — Now-playing hero, library stats, *Jump Back In*, *Recently Added*, your playlists, artists and a daily *Rediscover* shelf.
- **Songs, Albums, Artists, Playlists** — Large-title pages with instant filtering and persistent sorting; virtualised for libraries of any size.
- **Album & artist pages** — Heroes tinted from the artwork, top songs, discography and biographies.
- **Playlists** — Mosaic covers, drag songs onto any playlist in the sidebar, right-click to add, and **Smart Playlists** built from rules (artist, title, album, length, date added; match all/any; limit).
- **Spotlight-style search** — <kbd>Ctrl/⌘ K</kbd>, ranked results with a Top Result, full keyboard navigation and recent searches.
- **Right-click everywhere** — Play, Play Next, Add to Queue, Add to Playlist ▸, Go to Album/Artist, Find Lyrics. Multi-select with <kbd>Shift</kbd>/<kbd>Ctrl</kbd>.
- **First-run onboarding** — A welcome screen walks new users through choosing their music folder.

### 🖥️ Desktop Integration
- **Native window chrome per platform** — macOS traffic lights inside the sidebar, Fluent caption buttons on Windows, GNOME-style buttons on Linux.
- **Native media controls** — MPRIS (Linux) and SMTC (Windows) support.
- **Keyboard first** — Shortcuts for playback, seeking, volume, navigation, panels and back/forward (also mouse back/forward buttons). Full list in *Settings → Keyboard Shortcuts*.
- **Responsive** — Collapses to an icon sidebar and overlay panels on small windows.

### 🎨 Design & Theming
- **Adaptive color** — Palette extraction from the artwork drives the accent color, ambient window glow, heroes and the full-screen backdrop, with smooth color transitions.
- **Light, Dark and Auto** appearances, plus 9 fallback accent colors.
- **Liquid glass materials** — Backdrop blur, saturation and a specular rim highlight; *Reduce transparency* swaps to solid surfaces.
- **Custom SF Symbols-style icon set**, SF Pro (macOS) / Inter typography, accessible contrast for text on accent colors, and full `prefers-reduced-motion` support.

---

## ✦ Technology Stack

| Layer          | Technology                                                       |
|:---------------|:-----------------------------------------------------------------|
| **Framework**  | [Tauri v2](https://tauri.app/) — Rust backend, webview frontend  |
| **Frontend**   | [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vitejs.dev/) |
| **UI**         | Custom design system (plain CSS tokens + React components, no UI framework) |
| **Lists**      | [react-virtuoso](https://virtuoso.dev/) — virtualised songs, albums and artists |
| **Audio**      | [Rodio](https://github.com/RustAudio/rodio) — pure Rust playback |
| **Metadata**   | [Lofty](https://github.com/Serial-ATA/lofty-rs) — read/write audio tags |
| **Desktop**    | [souvlaki](https://github.com/Sinono3/souvlaki) — MPRIS & SMTC  |
| **Shortcuts**  | `tauri-plugin-global-shortcut`                                   |
| **Images**     | `image` crate — thumbnail generation                            |
| **Database**   | SQLite (via `rusqlite`)                                         |

---

## ✦ Getting Started

### Prerequisites

| OS       | Requirements                                                                 |
|:---------|:-----------------------------------------------------------------------------|
| **Any**  | Node.js **v20+** · Rust toolchain (**1.77+**) · Git                        |
| **Windows** | [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/downloads/) (MSVC) |
| **Linux**   | `libwebkit2gtk-4.1-dev` · `libgtk-3-dev` · `libayatana-appindicator3-dev` · `librsvg2-dev` · `libasound2-dev` · `libdbus-1-dev` |

### Development

```bash
# Clone the repository
git clone https://github.com/Michael-Mathu/athu-music-d.git
cd athu-music-d

# Install frontend dependencies
npm install

# Launch in development mode (hot‑reload enabled)
npm run tauri dev
```

### UI-only preview (no Rust needed)

```bash
npm run dev
# open http://localhost:1420
```

Outside Tauri the app automatically switches to a **demo library** (`src/lib/mock.ts`) with generated artwork, simulated playback and sample lyrics, so the interface can be designed and tested in any browser. The demo code is lazy-loaded and never runs in the desktop app.

### Production Build

```bash
# Build distributable binaries
npm run tauri build

# Build specific platform bundles
npm run tauri build -- --bundles msi,nsis   # Windows
npm run tauri build -- --bundles app,dmg    # macOS
```

Outputs will appear in `src-tauri/target/release/bundle/`.

---

## ✦ Project Architecture

```text
athu-music-d/
├── src/                              # React frontend
│   ├── App.tsx                       # App shell: layout, navigation history, actions, dialogs
│   ├── main.tsx                      # Entry point (fonts + styles)
│   ├── app/AppContext.tsx            # Shared app context (library, playback, navigation, actions)
│   ├── styles/
│   │   ├── tokens.css                # Design tokens: color, glass, type, radii, motion (light/dark)
│   │   ├── base.css                  # Reset, typography helpers, glass material, keyframes
│   │   ├── components.css            # Buttons, fields, segmented, switch, slider, menu, dialog, toast…
│   │   ├── layout.css                # Sidebar, toolbar, player bar, inspector, window controls
│   │   ├── views.css                 # Pages: home, lists, cards, heroes, settings, search, lyrics
│   │   └── nowplaying.css            # Immersive full-screen player
│   ├── components/
│   │   ├── layout/                   # Sidebar, Toolbar, PlayerBar, Inspector, WindowControls, AmbientBackground
│   │   ├── Icon.tsx                  # SF Symbols-style icon set + brand mark
│   │   ├── TrackList.tsx             # Virtualised track table (selection, drag, context menus)
│   │   ├── NowPlayingPanels.tsx      # Up Next panel
│   │   ├── LyricsView.tsx            # Synced lyrics (panel + immersive), word fill, gap dots, offset
│   │   ├── LyricsSearch.tsx          # "Find Lyrics" sheet (LRCLIB candidates with match scoring)
│   │   ├── Skeletons.tsx             # Loading placeholders
│   │   ├── SearchPalette.tsx         # Spotlight-style search
│   │   ├── Menu.tsx · Dialog.tsx · Toast.tsx · Slider.tsx · Controls.tsx · Collections.tsx
│   │   └── Artwork.tsx · ArtistAvatar.tsx · ErrorBoundary.tsx
│   ├── hooks/                        # useLibrary, useLyrics, useKeyboardShortcuts, useArtworkPalette, useSort
│   ├── lib/
│   │   ├── usePlayback.ts            # Queue, transport, recently played
│   │   ├── lyrics.ts                 # Lyrics engine: local files → cache → LRCLIB fuzzy matching
│   │   ├── lyricsStore.ts            # IndexedDB lyrics store + per-song timing offsets
│   │   ├── lrc.ts                    # LRC parser/serialiser (word timing, offsets, metadata)
│   │   ├── clock.tsx                 # Interpolated playback clock (smooth progress without re-renders)
│   │   ├── color.ts                  # Artwork palette extraction + accent/contrast helpers
│   │   ├── preferences.tsx           # Theme, accent, adaptive color, transparency, music folder
│   │   ├── tauri.ts · window.ts      # Backend + window bridges (with browser fallbacks)
│   │   ├── metadata.ts · metadataWaterfall.ts
│   │   └── mock.ts                   # Demo library for browser previews
│   ├── types/library.ts
│   └── views/                        # Home, Songs, Albums, Artists, Playlists, Settings,
│                                     # LyricsEditor, NowPlayingFullscreen, SmartPlaylistDialog
│
└── src-tauri/                        # Rust backend
    ├── tauri.conf.json               # Windows/Linux: frameless window with custom controls
    ├── tauri.macos.conf.json         # macOS: overlay title bar with native traffic lights
    ├── capabilities/default.json     # Window + dialog permissions
    ├── icons/                        # Generated from app-icon.png (`npx tauri icon app-icon.png`)
    └── src/                          # Audio, database, scanner, lyrics, metadata, media controls
```

---

## ✦ Design System

All visual decisions live in `src/styles/tokens.css` as CSS custom properties, switched by `data-theme` on `<html>`.

| Token group   | Highlights |
|:--------------|:-----------|
| **Accent**    | Adaptive from artwork by default; fallback *Athu Green* `#30D158` + 8 presets. Text-on-accent color is picked for contrast automatically. |
| **Surfaces**  | Dark base `#09090C`, light base `#F2F2F6`; glass tints with 40 px blur + 1.8× saturation and a masked specular rim. |
| **Labels**    | Four-level label hierarchy (primary → quaternary) modelled on Apple's semantic colors. |
| **Radii**     | Concentric scale 6 · 8 · 12 · 16 · 22 · 28 px; capsules for buttons. |
| **Type**      | SF Pro on macOS, Inter elsewhere; large title 32/700 with tight tracking, body 14. |
| **Motion**    | Spring and ease-out curves, 120–900 ms durations; disabled under `prefers-reduced-motion`. |

For detailed version history, see [CHANGELOG.md](CHANGELOG.md).

---

## ✦ Publishing to the Microsoft Store & Mac App Store

The UI and bundle metadata are store-ready (category *Music*, descriptions, full icon set including Windows Store tiles and `.icns`). The remaining steps need your developer accounts:

- **Microsoft Store** — Build the installer (`npm run tauri build -- --bundles nsis`) and submit it as a Win32 app in Partner Center (or package as MSIX). Code-sign with your certificate (`bundle.windows.certificateThumbprint`).
- **Mac App Store** — Requires an Apple Developer account, App Sandbox entitlements (user-selected folder read access for the music library, network client for lyrics/metadata), a provisioning profile, and signing with an *Apple Distribution* identity. See Tauri's App Store distribution guide.
- **CI** — `.github/workflows/ci.yml` type-checks the frontend and runs `cargo check` on Windows, macOS and Linux for every push. Pushing a `v*` tag runs `.github/workflows/release.yml`, which builds Windows (`.exe`/`.msi`), macOS (universal `.dmg`) and Linux (`.AppImage`/`.deb`/`.rpm`) installers and publishes them as a GitHub Release using `.github/RELEASE_NOTES.md`.

### Cutting a new release

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, and add a `CHANGELOG.md` entry.
2. Commit, then tag and push: `git tag v2.1.1 && git push origin main --tags`.
3. The release appears on the Releases page once all platforms finish building (about 15 minutes).

---

## ✦ Roadmap

What's next for Athu Music D?

- [ ] **Equaliser** — 10‑band parametric EQ with presets
- [ ] **Gapless / Crossfade Playback** — Seamless transitions
- [ ] **ReplayGain** — Automatic volume normalisation
- [x] **Smart Playlists** — rule-based playlists (v2.0)
- [ ] **Live Smart Playlists** — “Favourites”, “Most Played” that update automatically
- [ ] **Batch Tag Editor** — Multi‑track metadata editing
- [ ] **Audio Visualiser** — Waveform / frequency‑domain visualisation
- [ ] **i18n** — Multi‑language UI support
- [x] **macOS Support** — native overlay title bar (v2.0)
- [ ] **Mini Player** — compact always-on-top window
- [ ] **Plugin System** — Extensible architecture for community add‑ons

Have an idea? Open a feature request!

---

## ✦ Contributing

Contributions are warmly welcomed! Whether it's a bug report, feature suggestion, or pull request:

1.  **Fork** the repository
2.  **Create a branch** (`git checkout -b feat/my-feature`)
3.  **Commit your changes** (`git commit -m 'Add some feature'`)
4.  **Push to the branch** (`git push origin feat/my-feature`)
5.  **Open a Pull Request**

Please check existing issues before starting work, and ensure your code follows the project's TypeScript and Rust formatting conventions.

---

## ✦ License

Athu Music D is released under the **MIT License**. See [LICENSE](LICENSE) for full terms.

---

## ✦ Acknowledgements

- **Tauri** — The next‑gen app framework
- **Apple, Material 3 Expressive & ColorOS** — Design language inspiration
- **LRCLIB** — Community synced lyrics database
- **TheAudioDB** — Artist metadata API
- **Last.fm** — Artist biographies & images
- **Deezer** — Artist & album art

<p align="center">
  <sub>Made with ❤️ by <a href="https://github.com/Michael-Mathu">Michael Mathu</a> · <a href="https://github.com/Michael-Mathu/athu-music-d/releases">Download Latest</a></sub>
</p>
