# Athu Music D: Project Handover Document

## Project Overview
**Athu Music D** is an offline-first desktop music player built with **Tauri v2**, **Rust** and **React 19**. Version 2.0 replaces the previous MUI/Libadwaita interface with a custom **"liquid glass"** design system inspired by current Apple, Material 3 Expressive and ColorOS design: translucent floating panels, concentric radii, springy motion and colors that adapt to the playing artwork. It targets **Windows, macOS and Linux**.

## What changed in 2.0 (UI revamp, November 2026)
- **No UI framework**: MUI and Emotion were removed. Styling is plain CSS with design tokens in `src/styles/tokens.css`; components are small React primitives in `src/components/`.
- **App shell** (`src/App.tsx`): floating sidebar, collapsing toolbar with navigation history (back/forward + scroll restoration), floating player bar, slide-in inspector (Lyrics / Up Next), full-screen Now Playing, search palette, dialogs and toasts.
- **Shared state** flows through `AppContext` (`src/app/AppContext.tsx`): `library`, `playback`, `route`/`navigate`, inspector state and `actions` (play list, play next, add to playlist, track context menus, scanning…).
- **Playback clock** (`src/lib/clock.tsx`): the backend position is stored in a subscribable store and interpolated each frame. Use `useClockPosition()` for progress UI and `useActiveLyricIndex()` for lyrics — never put position into React state at the app level.
- **Adaptive color** (`src/lib/color.ts`, `src/hooks/useArtworkPalette.ts`): palette extraction from artwork; App sets `--accent` / `--on-accent` on `<html>`; `AmbientBackground` sets `--art-1..3`.
- **Preferences** (`src/lib/preferences.tsx`, localStorage key `athu-prefs-v2`): theme, accent, adaptive color, ambient background, reduce transparency, music folder. Migrates the 1.x `adw-theme`/`adw-accent` keys.
- **Browser demo mode** (`src/lib/mock.ts`): `lib/tauri.ts#call()` routes to the mock when `window.__TAURI_INTERNALS__` is absent. Lazy-loaded; never bundled into the Tauri runtime path.

## Lyrics system (2.1)
- `src/lib/lrc.ts` — LRC parser/serialiser (offset tag, word timing, metadata).
- `src/lib/lyricsStore.ts` — IndexedDB store (`athu-lyrics` DB), negative-result TTL, per-song timing offsets (localStorage `athu-lyric-offsets`).
- `src/lib/lyrics.ts` — resolution order: pinned (user chose/edited) → local `.lrc`/embedded (`read_local_lyrics`) → cache → LRCLIB fuzzy lookup → backend `fetch_track_lyrics` fallback. Matching/scoring lives here.
- `src/hooks/useLyrics.ts` — runs the engine for the current song, prefetches the next one, exposes `lyrics` API on `AppContext` (refresh, applyCandidate, saveEdited, saveToFile, embedInFile, reset, setOffset, search).
- `src/components/LyricsView.tsx` (panel + immersive), `src/components/LyricsSearch.tsx` (Find Lyrics sheet), `src/views/LyricsEditor.tsx`.
- Automatic lookups never write to music files. Writing happens only via `write_lrc_file` (editor save, "Save as .lrc", or the *Save lyrics as .lrc files* setting) and `embed_track_lyrics` ("Embed in Song File").

## Platform window chrome
- `src-tauri/tauri.conf.json` (Windows/Linux): frameless window (`decorations: false`, `shadow: true`); `WindowControls.tsx` renders Fluent (Windows) or GNOME-style (Linux) caption buttons.
- `src-tauri/tauri.macos.conf.json`: native decorations with `titleBarStyle: Overlay`, hidden title and `trafficLightPosition`; the sidebar reserves space for the traffic lights.
- `dragDropEnabled: false` is required so HTML5 drag-and-drop (songs → playlists) works on Windows.
- `capabilities/default.json` grants window minimize / toggle-maximize / close / start-dragging / set-fullscreen.

## Backend additions
- 2.0: `delete_playlist(playlist_id)` and `write_lrc_file(path, content)` in `src-tauri/src/lib.rs` (+ `database::delete_playlist`). `write_lrc_file` only accepts `.lrc` paths.
- 2.1: `read_local_lyrics(file_path)` in `lib.rs`, `embed_track_lyrics(file_path, content)` in `lyrics.rs`, and `metadata::fetch_track_lyrics` no longer writes sidecars or replaces ID3 tags.
- **None of the Rust changes have been compiled in this environment** (no Rust toolchain on the machine) — run `npm run tauri dev` once to confirm.

## Running
- Desktop: `npm install` then `npm run tauri dev`.
- UI only (no Rust): `npm run dev` and open http://localhost:1420 (demo library).
- Type-check: `npm run typecheck`. Production web build: `npm run build`.

## File map
- `src/styles/` — tokens, base, components, layout, views, nowplaying.
- `src/components/layout/` — Sidebar, Toolbar, PlayerBar (+ `Scrubber`), Inspector, WindowControls, AmbientBackground.
- `src/components/` — Icon (icons + BrandMark), TrackList, NowPlayingPanels, SearchPalette, Menu, Dialog, Toast, Slider, Controls, Collections, Artwork, ArtistAvatar, ErrorBoundary.
- `src/views/` — Home, Songs, Albums, Artists, Playlists, Settings, LyricsEditor, NowPlayingFullscreen, SmartPlaylistDialog.
- `app-icon.svg` / `app-icon.png` — icon source; regenerate platform icons with `npx tauri icon app-icon.png`.
- `ui-backup-original.zip` — snapshot of the 1.x UI files, configs, icons and Rust sources taken before the revamp (safe to delete once you're happy).

## Store publishing checklist
See the README section "Publishing to the Microsoft Store & Mac App Store" (signing, sandbox entitlements, CI job for macOS).

---
*Updated November 29, 2026*
