# Changelog

All notable changes to the Athu Music D project will be documented in this file.

## [2.1.1] - 2026-11-30

### macOS
- **One universal `.dmg`** that runs natively on both Apple Silicon and Intel Macs, replacing the two separate downloads.
- The app is now **ad-hoc code-signed**, so Apple Silicon Macs show the standard "Open Anyway" prompt instead of reporting the unsigned app as damaged.
- Clearer macOS install steps in the release notes and README.

## [2.1.0] - 2026-11-30

A rebuild of the lyrics system, end to end, plus a UI polish pass.

### Lyrics — fixed
- **Your own lyrics now win.** Sidecar `.lrc` files and embedded lyrics are read first (new `read_local_lyrics` command). Before, the app asked LRCLIB first and the backend never read `.lrc` files, so lyrics saved in the editor were never shown.
- **Automatic lookups no longer touch your music files.** The backend fallback used to write `.lrc` files and an ID3 tag built from scratch, which replaced an MP3's existing title, artist and artwork tags. Saving to disk is now an explicit choice.
- **Storage moved from localStorage (≈5 MB cap) to IndexedDB.** Found lyrics are kept for offline use indefinitely; misses are retried after 3 days instead of on every play. The old cache is cleaned up automatically.

### Lyrics — matching & fetching
- Smarter LRCLIB matching: exact lookup, then search with cleaned titles (strips "Remastered", "feat.", "Live", "Radio Edit", track numbers…) and the primary artist, then free-text search. Candidates are scored on duration, title, artist and synced-ness.
- 8-second timeouts and cancellation when you skip; "offline" is reported separately from "not found".
- The next song in the queue is prefetched so its lyrics appear instantly.
- New LRC parser: multiple timestamps per line, `[offset:]`, metadata tags, `[mm:ss:xx]`, word-level (enhanced LRC) timing, all-zero "fake synced" files.

### Lyrics — display
- Word-by-word fill for word-timed lyrics; animated "• • •" during intros and instrumental breaks.
- **Back to Current Line** button after you scroll away.
- Per-song timing offset (earlier/later in 0.1 s / 0.5 s steps, with a reset chip).
- Lyrics options menu: Find Different Lyrics, Edit, Timing, Text Size, Save as .lrc, Embed in Song File, Look Up Again, Reset to Automatic.
- Clear states for instrumental songs, unsynced lyrics (with a "Sync Them" shortcut), no match and offline.
- The full-screen player centres the artwork when a song has no lyrics; the Lyrics button dims when nothing was found.
- New **Find Lyrics** sheet: match-quality badges, length difference against your file, synced/plain/instrumental tags, and a preview before applying. Picked lyrics are remembered ("Chosen by you").

### Lyrics — editor & settings
- The editor saves to the app *and* writes a `.lrc` file with title/artist/album/length tags; shift all timings, nudge single lines ±0.1 s, sort by time, detect lines out of order, copy as LRC, discard changes, Backspace to delete empty lines.
- Settings → Lyrics: find lyrics online, save lyrics as `.lrc` files, text size, and offline storage stats with "Clear Downloaded".
- New backend command `embed_track_lyrics` (keeps existing tags; MP3 and FLAC).

### UI polish
- Responsive rules now follow the real page width (container queries), so stat cards and track columns adapt when the side panel opens.
- Window/taskbar title shows the playing song (`core:window:allow-set-title`).
- Manual sidebar collapse button in the toolbar (remembered).
- Loading skeletons on Home, Songs, Albums and Artists instead of empty flashes.
- Keyboard selection in track lists is highlighted on the row instead of outlining the whole list.
- Search now starts empty every time it opens (previously kept the last query, so typing appended to it).
- "Jump Back In" keeps an even number of tiles; long player subtitles truncate; lyrics scrollbars hidden.

### Build & release
- Release workflow now builds **macOS** (Apple Silicon and Intel `.dmg`) alongside Windows (`.exe`, `.msi`) and Linux (`.AppImage`, `.deb`, `.rpm`), publishing only after every platform succeeds.
- New CI workflow: frontend type-check/build and `cargo check` on Windows, macOS and Linux for every push.
- README refreshed with new screenshots and a download guide; MIT `LICENSE` file added; old 1.x binaries removed from the repository (installers now live on the Releases page).

## [2.0.0] - 2026-11-29

A complete redesign of the interface around a "liquid glass" design language, plus the UX work needed to ship it.

### Design
- **New design system** (`src/styles/`): tokens for color, glass materials, typography, radii and motion in light and dark; replaces MUI/Emotion entirely (main bundle now ~125 KB gzipped).
- **Adaptive color**: artwork palette extraction drives the accent color, an ambient window glow, page heroes and the full-screen backdrop, with animated transitions. Text on accent colors picks black or white for contrast.
- **New layout**: floating glass sidebar, collapsing large-title toolbar with back/forward, floating glass player bar, and a slide-in Lyrics / Up Next inspector. Responsive down to 760 px (icon sidebar, overlay panels).
- **Immersive Now Playing**: animated artwork-colored backdrop, breathing artwork, big blurred-depth synced lyrics, Up Next, and real window full screen.
- **Custom SF Symbols-style icon set** and a new brand mark / app icon (all platform sizes regenerated, including Windows Store tiles and `.icns`).
- **Platform-native chrome**: macOS overlay title bar with traffic lights in the sidebar; Fluent caption buttons on Windows; GNOME-style buttons on Linux.

### Added
- **Home** view: now-playing hero, stats, Jump Back In (recently played), Recently Added, playlists, artists and a daily Rediscover shelf.
- **First-run onboarding** with a "Choose Music Folder" flow; the chosen folder is remembered for one-click rescans.
- **Spotlight-style search** (Ctrl/⌘ K) with Top Result, ranking, keyboard navigation and recent searches.
- **Context menus everywhere** (right-click and ⋯): Play, Play Next, Add to Queue, Add to Playlist ▸, Go to Album/Artist, Find Lyrics, Edit Lyrics; multi-select with Shift/Ctrl and Ctrl+A.
- **Drag songs onto sidebar playlists** or into an open playlist.
- **Up Next panel**: jump to, remove and clear queued songs; history.
- **Smart Playlists now work**: rules (match all/any, limit) are evaluated and matching songs are added.
- **Album, artist and playlist pages** with artwork-tinted heroes, filters on every library page, toasts for every action, confirm dialog before deleting a playlist.
- **Lyrics Editor rebuilt**: loads existing lyrics, tap-to-sync with Enter, paste LRC/plain text, LRCLIB search dialog, live clock.
- **Settings**: appearance picker, adaptive color, ambient background, reduce transparency, accent presets, library folder, keyboard shortcut reference.
- **Keyboard shortcuts**: ←/→ seek, Ctrl/⌘ ←/→ previous/next, Ctrl/⌘ ↑/↓ volume, Ctrl/⌘ L lyrics, Ctrl/⌘ U up next, Ctrl/⌘ Shift F full screen, Ctrl/⌘ 1–6 navigation, Alt ←/→ back/forward, mouse back/forward buttons.
- **Browser demo mode**: running `npm run dev` outside Tauri loads a generated demo library so the UI can be previewed anywhere.
- Backend commands `delete_playlist` and `write_lrc_file` (only `.lrc` paths), which the UI already called but were never registered.

### Changed
- Playing from a list (album, playlist, songs, search) queues the rest of that list instead of only the tapped song.
- "Previous" restarts the current song after 3 seconds; volume and recently played persist across launches.
- Playback position now lives outside React state and is interpolated per frame, so the progress bar and lyrics are smooth without re-rendering the app.
- Window defaults to 1280×820 (min 760×560) with a dark background color to avoid a white flash; bundle targets set to `all`, category *Music*, refreshed store descriptions.

### Fixed
- HTML5 drag-and-drop on Windows (Tauri's native drop handler is disabled for the main window).
- Window minimize/maximize/close and drag regions now have the required capability permissions.
- Missing album art is fetched once per album instead of retrying in a loop.
- Skipping no longer loops when the same song appears in the queue twice.

## [0.5.0] - 2026-06-07

### Added
- **Functional Shuffle**: Shuffle now actually reorders the queue using Fisher-Yates algorithm, keeping the current track at the head.
- **Search Overlay**: Full-featured search across tracks, albums, and artists with keyboard navigation (Escape to close).
- **Minimize/Maximize Controls**: Window minimize and maximize/restore buttons added to the HeaderBar.
- **Delete Playlist**: Playlists can now be deleted via the trash icon.
- **Add to Playlist**: Tracks context menu now shows all playlists for quick addition.
- **Lyrics Editor: Save to File**: Saving now writes the LRC file alongside the audio file (e.g., `Track.mp3` → `Track.lrc`).
- **Lyrics Editor: Delete Line**: Individual lines can now be removed in the editor.
- **Settings: Change Folder & Rescan**: Both buttons are now wired up and functional.
- **NavRail Tooltips**: Each navigation icon now shows a tooltip with the view name.
- **Empty Queue State**: Queue view shows a helpful message when empty.
- **Artists Virtualization**: Artists list now uses `react-virtuoso` for smooth performance at library scale.

### Fixed
- **Light Mode**: Fixed broken light mode in Playlists, NavRail, and Settings — all hard-coded dark colors replaced with theme-aware values.
- **`CoverArtImage` Import Order**: Moved `Box` import to top of file (was at line 77 — after usage).
- **`formatDuration` in Queue**: Fixed float seconds bug — `Math.floor` now applied correctly.
- **`dangerouslySetInnerHTML` XSS Risk**: Artist bio now strips HTML tags safely instead of rendering raw HTML.
- **Cover Art Fallback Path**: Now uses a bundled import (`import logoSrc from '…'`) instead of `/src/assets/logo.png` which breaks in production builds.
- **ErrorBoundary**: Now adapts to the system color scheme instead of always showing a dark background.
- **Version Display**: Settings now correctly shows v0.5.0.

### Changed
- **App.tsx Refactor**: Extracted library state into `useLibrary` hook and playback state into `usePlayback` hook. `App.tsx` reduced from 582 to ~230 lines.
- **Caching Consolidation**: Merged the two separate `getCached`/`setCached` implementations (from `metadata.ts` and `metadataWaterfall.ts`) into one shared module.

### Removed
- **Dead Code**: Removed unused `BottomBar.tsx` (271 lines), `useArtistImage`, `fetchArtistMetadata`, `fetchArtistImage` from `metadata.ts`.
- **Dead Dependencies**: Removed `animejs`, `react-router-dom`, and `@types/animejs` from `package.json`.
- **Roboto Serif**: Removed the Google Fonts link from `index.html` (font was removed in v0.3.0 but the link remained).

---

## [0.3.0] - 2026-04-24


### Added
- **Adwaita Light Mode**: Fully implemented native-feeling light theme with automatic system-wide switching.
- **Interactive Lyrics**: Added click-to-seek functionality in the Now Playing view.
- **Synced Lyrics Editor**: New interactive editor for creating and syncing LRC files with real-time stamping.
- **Library Sorting System**: Support for sorting Tracks, Albums, and Artists by Name and Date Modified (Newest/Oldest First).
- **MPRIS & SMTC Integration**: Native media controls and metadata support for Windows and Linux.
- **High-DPI Cover Art Caching**: Rust-based thumbnail generation (300x300) for optimized library performance.
- **Global Hotkeys**: Background support for media keys (Play/Pause, Next, Previous).

### Changed
- **Typography**: Transitioned global font from Roboto Serif to **Inter / SF Pro** for a more modern OS aesthetic.
- **Performance**: Reduced memory overhead by serving cached thumbnails instead of raw high-res images in library views.
- **UI/UX**: Refined the Tracks, Albums, and Artists views with better toolbars and persistent sorting preferences.

### Technical
- Updated to **React 19** and **MUI v6**.
- Integrated `souvlaki` for cross-platform media transport.
- Extended SQLite database schema to support file modification timestamps.

## [0.2.0] - 2026-04-21

### Added
- **Vinyl UI**: Implemented the two-panel layout inspired by the Vinyl music player.
- **Libadwaita Design System**: Introduced the initial GTK4/Libadwaita aesthetic for the dark theme.
- **Library Views**: Initial implementation of Tracks, Albums, Artists, and Playlists.

### Changed
- **Architecture**: Migrated to a modular view-based routing system within the main application.

---

[0.3.0]: https://github.com/micha/athu-music-d/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/micha/athu-music-d/releases/tag/v0.2.0
